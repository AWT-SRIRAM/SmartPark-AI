import test from "node:test";
import assert from "node:assert/strict";
import { fresh, recommend, summary } from "../backend/src/services/parking.ts";
import { gradio, validate } from "../backend/src/services/gradio.ts";
const z = [
  { id: "A", x: 30, y: 0 },
  { id: "B", x: 150, y: 0 },
];
const space = {
  id: "A01",
  zone: "A",
  status: "available",
  updated: 100,
  polygon: "[[0,0]]",
  vehicle: "four",
  restricted: 0,
};
const a = fresh(space, 110, 90),
  b = { ...a, id: "B01", zone: "B" };
test("recommend by gate and vehicle", () => {
  assert.equal(recommend([a, b], z, "four", "north").id, "B01");
  assert.equal(recommend([a, b], z, "four", "west").id, "A01");
  assert.equal(recommend([a, b], z, "two", "west"), null);
});
test("disconnected camera, restricted, full and empty zones", () => {
  const stale = fresh(space, 201, 90);
  assert.equal(stale.status, "unknown");
  for (const xs of [
    [stale],
    [{ ...a, restricted: 1 }],
    [{ ...a, status: "occupied" }],
    [],
  ])
    assert.equal(recommend(xs, z, "four", "north"), null);
  assert.equal(summary([]).utilization, null);
});
test("mocked quota error and queue events", async (t) => {
  const f = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 429 }),
  );
  await assert.rejects(
    gradio({ HF_SPACE_URL: "https://example.org" }, "health_status", {}),
    /Quota/,
  );
  f.mock.mockImplementation(async (url) =>
    url.endsWith("/123")
      ? new Response(
          'event: heartbeat\ndata: null\n\nevent: complete\ndata: [{"ok":true}]\n\n',
        )
      : Response.json({ event_id: "123" }),
  );
  assert.deepEqual(
    await gradio({ HF_SPACE_URL: "https://example.org" }, "health_status", {}),
    { ok: true },
  );
});
test("reject inconsistent AI data", () => {
  const row = {
    timestamp: 100,
    device: "CPU",
    annotated: "/9j/AA==",
    counts: { available: 1, occupied: 0, unknown: 0 },
    slots: [
      { id: "A01", status: "available", vehicle: null, confidence: null },
    ],
  };
  validate(row, ["A01"], 100);
  assert.throws(() => validate(row, ["B01"], 100));
  assert.throws(() => validate(row, ["A01"], 250));
  assert.throws(() => validate({ ...row, slots: [] }, ["A01"], 100));
});
