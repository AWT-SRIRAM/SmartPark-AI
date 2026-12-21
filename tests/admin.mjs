import { sign } from "hono/jwt";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const secret = readFileSync("backend/.dev.vars", "utf8")
  .match(/^JWT_SECRET=(.+)$/m)[1]
  .trim();
const jwt = await sign(
  {
    sub: process.env.TEST_ADMIN_ID || "1",
    iss: "smartpark",
    exp: Math.floor(Date.now() / 1000) + 600,
  },
  secret,
  "HS256",
);
async function call(path, b, status = 200) {
  const r = await fetch("http://127.0.0.1:8787/api/" + path, {
    method: b ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + jwt,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(b),
  });
  const text = await r.text();
  assert.equal(r.status, status, path + " " + text.slice(0, 120));
  return path === "admin/reports" ? text : JSON.parse(text);
}
const original = await call("admin/overview");
const cfg = original.settings;
const cam = {
  zone: "TESTBUS",
  name: "Test source",
  source: "webcam",
  enabled: 1,
};
assert.ok(!(await call("zones")).some((z) => z.id === cam.zone));
const row = await call("predict", {
  target: Math.floor(Date.now() / 1000) + 3600,
  event: false,
  zone: "A",
});
console.log(row);
assert.ok(row.available >= 0);
try {
  await call("admin/settings", { ...cfg, demand: 100, mode: "simulation" });
  await call("admin/simulation", {});
  assert.equal((await call("parking")).recommendation, null);
  await call(
    "admin/slots",
    {
      id: "X9",
      zone: "A",
      vehicle: "two",
      restricted: 1,
      polygon: [
        [0, 0],
        [0, 0],
        [0, 0],
      ],
    },
    400,
  );
  await call("admin/settings", { ...cfg, mode: "webcam" });
  assert.equal((await call("parking")).summary.unknown, 69);
  await call("admin/zones", {
    id: cam.zone,
    name: "Local test bay",
    x: 10,
    y: 15,
  });
  await call("admin/slots", {
    id: "TESTBUS01",
    zone: cam.zone,
    vehicle: "four",
    restricted: 1,
    polygon: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  });
  await call("admin/cameras", cam);
  const path = "ai_engine/.venv/Lib/site-packages/ultralytics/assets/bus.jpg";
  const res = await call("admin/detect", {
    zone: cam.zone,
    mode: "webcam",
    frames: [readFileSync(path).toString("base64")],
  });
  console.log("Test bay", res.device, res.counts);
  assert.equal(res.slots.length, 1);
  assert.ok(res.slots.some((r) => r.vehicle === "bus"));
  assert.equal((await call("parking")).cameras, 1);
  await call("admin/cameras", { ...cam, source: "video" });
  await call("admin/settings", { ...cfg, mode: "video" });
  await call(
    "admin/detect",
    { zone: cam.zone, mode: "video", video: "invalid" },
    400,
  );
  assert.match(await call("admin/reports"), /^zone,unix_seconds/);
  console.log("Local admin integration passed");
} finally {
  const camera = (await call("admin/overview")).cameras.find(
    (c) => c.zone === cam.zone,
  );
  for (const item of [
    "slots/TESTBUS01",
    "cameras/" + camera?.id,
    "zones/TESTBUS",
  ]) {
    await fetch("http://127.0.0.1:8787/api/admin/" + item, {
      method: "DELETE",
      headers: { Authorization: "Bearer " + jwt },
    });
  }
  await call("admin/settings", cfg);
  await call("parking");
}
