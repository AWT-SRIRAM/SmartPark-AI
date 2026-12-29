import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const root = process.argv.includes("--preview")
  ? "http://127.0.0.1:8790"
  : "http://127.0.0.1:8787";
const login = await fetch(root + "/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: readFileSync(
    process.argv.includes("--preview")
      ? "backend/admin-preview.local.json"
      : "backend/admin-local.local.json",
    "utf8",
  ),
});
assert.equal(login.status, 200);
const { token: jwt } = await login.json();
async function call(path, b, status = 200) {
  const r = await fetch(root + "/api/" + path, {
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
  zone: "Z1",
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
      zone: "Z1",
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
  const path = "ai_engine/.venv/Lib/site-packages/ultralytics/assets/bus.jpg";
  const area = {
    zone: cam.zone,
    audience: "student",
    surveyed: 0,
    emergency: 0,
    capacity: 10,
    region: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  };
  await call("campus/zone", area);
  await call("admin/cameras", cam);
  const sample = await call("admin/detect", {
    zone: cam.zone,
    mode: "webcam",
    frames: [readFileSync(path).toString("base64")],
  });
  assert.equal(sample.zone_count, 0);
  const free = async () =>
    (await (await fetch(root + "/entrance")).json()).zones.find(
      (z) => z.id === cam.zone,
    ).free;
  assert.equal(await free(), 10);
  await call("campus/staff/correct", {
    zone: cam.zone,
    count: 0,
    reason: "Camera failure",
  });
  assert.equal(await free(), null);
  await call("campus/zone", { ...area, capacity: 0, audience: "all" });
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

  const res = await call("admin/detect", {
    zone: cam.zone,
    mode: "webcam",
    frames: [readFileSync(path).toString("base64")],
  });
  const key = await call("campus/key", { zone: cam.zone });
  const postFrame = (zone) =>
    fetch(root + "/agent", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key.token,
      },
      body: JSON.stringify({
        zone,
        mode: "webcam",
        frames: [readFileSync(path).toString("base64")],
      }),
    });
  assert.equal((await postFrame("Z1")).status, 403);
  assert.equal((await postFrame(cam.zone)).status, 200);
  await call("campus/key", { zone: cam.zone });
  assert.equal((await postFrame(cam.zone)).status, 403);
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
    await fetch(root + "/api/admin/" + item, {
      method: "DELETE",
      headers: { Authorization: "Bearer " + jwt },
    });
  }
  await call("admin/settings", cfg);
  await call("parking");
}
