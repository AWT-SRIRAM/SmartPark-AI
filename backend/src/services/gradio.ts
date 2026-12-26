import type { Env } from "../middleware/auth";
import { z } from "zod";
export async function gradio(
  env: Env["Bindings"],
  name: string,
  payload: unknown,
  ms = 70000,
) {
  const url = env.HF_SPACE_URL + "/gradio_api/call/" + name;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (env.HF_TOKEN) headers.Authorization = "Bearer " + env.HF_TOKEN;
  const signal = AbortSignal.timeout(ms);
  const queue = await fetch(url, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({ data: [JSON.stringify(payload)] }),
  });
  if (!queue.ok)
    throw Error(queue.status === 429 ? "Quota exhausted" : "Space unavailable");
  const { event_id } = z
    .object({ event_id: z.string().regex(/^[a-zA-Z0-9_-]+$/) })
    .parse(await queue.json());
  const stream = await fetch(url + "/" + event_id, { headers, signal });
  if (!stream.ok || !stream.body) throw Error("Queue unavailable");
  const reader = stream.body.getReader(),
    decoder = new TextDecoder();
  let text = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      text += decoder.decode(value, { stream: !done });
      if (text.length > 3000000) throw Error("Result too large");
      const parts = text.replaceAll("\r\n", "\n").split("\n\n");
      text = done ? "" : parts.pop()!;
      for (const part of parts) {
        if (/^event: error/m.test(part)) throw Error("Inference rejected");
        if (/^event: complete/m.test(part)) {
          const data = part.match(/^data: (.+)$/m);
          if (!data) throw Error("Missing result");
          return JSON.parse(data[1])[0] as unknown;
        }
      }
      if (done) throw Error("Incomplete inference");
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
export const result = z.object({
  zone_count: z.number().int().min(0).max(5000).optional(),
  timestamp: z.number().int(),
  device: z.enum(["CPU", "ZeroGPU"]),
  annotated: z
    .string()
    .max(2000000)
    .regex(/^\/9j\/[a-zA-Z0-9+/=]+$/),
  counts: z.object({
    available: z.number().int(),
    occupied: z.number().int(),
    unknown: z.number().int(),
  }),
  slots: z
    .array(
      z.object({
        id: z.string(),
        status: z.enum(["occupied", "available", "unknown"]),
        vehicle: z
          .enum(["car", "motorcycle", "bicycle", "bus", "truck"])
          .nullable(),
        confidence: z.number().min(0).max(1).nullable(),
      }),
    )
    .max(100),
});
export function validate(value: unknown, ids: string[], time: number) {
  const data = result.parse(value);
  const seen = new Set(ids);
  if (Math.abs(data.timestamp - time) > 120) throw Error("Stale inference");
  for (const row of data.slots) {
    if (
      !seen.delete(row.id) ||
      (row.status === "occupied"
        ? !row.vehicle || row.confidence === null
        : row.vehicle !== null || row.confidence !== null)
    )
      throw Error("Unexpected result");
  }
  if (
    seen.size ||
    Object.entries(data.counts).some(
      ([s, n]) => n !== data.slots.filter((r) => r.status === s).length,
    )
  )
    throw Error("Missing or inconsistent results");
  return data;
}
