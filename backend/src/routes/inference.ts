import { Hono } from "hono";
import { z } from "zod";
import { bodyLimit } from "hono/body-limit";
import { admin, limit, fail, type Env } from "../middleware/auth";
import { gradio, validate } from "../services/gradio";
import { now, simulate, type Settings, type Slot } from "../services/parking";
import forest from "../services/forest.json";
const app = new Hono<Env>();
const zone = z.string().regex(/^[A-Z0-9-]{1,12}$/);
function estimate(features: number[]) {
  let total = 0;
  for (const tree of forest) {
    let node = tree[0];
    while (node[0] >= 0)
      node = tree[features[node[0]] <= node[1] ? node[2] : node[3]];
    total += node[4];
  }
  return Math.round((total / forest.length) * 10) / 10;
}
app.post("/predict", limit, async (c) => {
  const b = z
    .object({
      zone,
      target: z
        .number()
        .int()
        .min(now() - 60)
        .max(now() + 604800),
      event: z.boolean(),
    })
    .parse(await c.req.json());
  const db = c.env.DB;
  const cfg = (await db
    .prepare("SELECT * FROM system_settings")
    .first<Settings>())!;
  await simulate(db, cfg);
  const stats = await db
    .prepare(
      "SELECT count(*) n,sum(status='occupied') used,sum(status!='unknown') known FROM parking_slots WHERE zone=? AND restricted=0 AND updated>=?",
    )
    .bind(b.zone, now() - Math.max(90, cfg.interval * 3))
    .first<{ n: number; known: number; used: number }>();
  if (!stats?.known) return fail(422, "No recent readings in this zone");
  const capacity = await db
    .prepare(
      "SELECT count(*) n FROM parking_slots WHERE zone=? AND restricted=0",
    )
    .bind(b.zone)
    .first<number>("n");
  const date = new Date((b.target + 19800) * 1000),
    weekday = (date.getUTCDay() + 6) % 7;
  const features = [
    date.getUTCHours(),
    weekday,
    (100 * stats.used) / stats.known,
    Math.max(0, ["A", "B", "C"].indexOf(b.zone)),
    Number(weekday < 5),
    Number(b.event),
  ];
  let occupancy: number,
    source = "Space";
  try {
    const r = await gradio(c.env, "predict_occupancy", { features }, 8000);
    occupancy = z
      .object({
        occupancy: z.number().min(0).max(100),
        synthetic: z.literal(true),
      })
      .parse(r).occupancy;
  } catch {
    occupancy = estimate(features);
    source = "Worker fallback";
  }
  const model = "Synthetic Random Forest - " + source;
  await db
    .prepare(
      "INSERT INTO prediction_history(zone,ts,target,occupancy,model) VALUES(?,?,?,?,?)",
    )
    .bind(b.zone, now(), b.target, occupancy, model)
    .run();
  return c.json({
    occupancy,
    available: Math.round(((capacity || 0) * (100 - occupancy)) / 100),
    model,
  });
});
app.post("/admin/detect", admin, bodyLimit({ maxSize: 8500000 }), async (c) => {
  const b = z
    .discriminatedUnion("mode", [
      z.object({
        zone,
        mode: z.literal("webcam"),
        frames: z
          .array(
            z
              .string()
              .max(1400000)
              .regex(/^\/9j\/[A-Za-z0-9+/=]+$/),
          )
          .min(1)
          .max(3),
      }),
      z.object({
        zone,
        mode: z.literal("video"),
        video: z
          .string()
          .min(24)
          .max(8388608)
          .refine((s) => {
            try {
              return atob(s.slice(0, 16)).slice(4, 8) === "ftyp";
            } catch {
              return false;
            }
          }, "Invalid MP4"),
      }),
    ])
    .parse(await c.req.json());
  const db = c.env.DB,
    t = now();
  const camera = await db
    .prepare("SELECT id FROM cameras WHERE zone=? AND source=? AND enabled=1")
    .bind(b.zone, b.mode)
    .first();
  if (!camera)
    return fail(409, "Enable a matching camera source for this zone");
  const slots = (
    await db
      .prepare("SELECT * FROM parking_slots WHERE zone=?")
      .bind(b.zone)
      .all<Slot>()
  ).results;
  if (!slots.length || slots.length > 90)
    return fail(422, "Use 1?90 slots per camera");
  const cfg = await db
    .prepare(
      "UPDATE system_settings SET lease=? WHERE lease<? AND mode=? RETURNING *",
    )
    .bind(t + 90, t, b.mode)
    .first<Settings>();
  if (!cfg)
    return fail(409, "Check operating mode or wait for active detection");
  try {
    const payload = {
      ...b,
      threshold: cfg.threshold,
      slots: slots.map((s) => ({ id: s.id, polygon: JSON.parse(s.polygon) })),
    };
    const result = validate(
      await gradio(
        c.env,
        b.mode === "video" ? "process_video" : "detect_parking",
        payload,
      ),
      slots.map((s) => s.id),
      now(),
    );
    const ts = now();
    const current = await db
      .prepare("SELECT id FROM system_settings WHERE lease=? AND mode=?")
      .bind(t + 90, b.mode)
      .first();
    if (ts > t + 89 || !current)
      return fail(409, "Configuration changed. Retry detection.");
    await db.batch([
      ...result.slots.map((r) =>
        db
          .prepare(
            "UPDATE parking_slots SET status=?,detected=?,confidence=?,updated=? WHERE id=? AND zone=?",
          )
          .bind(r.status, r.vehicle, r.confidence, ts, r.id, b.zone),
      ),
      db
        .prepare("UPDATE cameras SET last_seen=? WHERE zone=?")
        .bind(ts, b.zone),
      db
        .prepare(
          "INSERT INTO parking_history(zone,ts,available,occupied,unknown,mode) SELECT zone,?,available,occupied,unknown,? FROM zone_counts WHERE zone=?",
        )
        .bind(ts, b.mode, b.zone),
      db
        .prepare(
          "INSERT OR IGNORE INTO violations(slot,ts,mode) SELECT id,?,? FROM parking_slots WHERE restricted=1 AND status='occupied' AND zone=?",
        )
        .bind(ts, b.mode, b.zone),
      db
        .prepare(
          "INSERT INTO notifications(message) SELECT 'Restricted space occupied in zone '||? WHERE changes()>0",
        )
        .bind(b.zone),
    ]);
    return c.json(result);
  } catch (e) {
    return fail(
      502,
      "Inference unavailable or invalid. Check media, Space status and GPU quota. No new reading saved.",
    );
  } finally {
    await db
      .prepare("UPDATE system_settings SET lease=0 WHERE lease=?")
      .bind(t + 90)
      .run();
  }
});
export default app;
