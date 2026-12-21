// Explicit opt-in. Creates one randomly named student fixture on first run.
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (!process.argv.includes("--live"))
  throw Error("Use --live to exercise production");
const base = "https://smartpark-ai-api.smartpark-backend.workers.dev";
const origin = "https://awt-sriram.github.io";
const file = "tests/smoke.local.json";
const first = !existsSync(file);
if (first)
  writeFileSync(
    file,
    JSON.stringify({
      name: "Deployment test",
      email: "qa-" + crypto.randomUUID() + "@example.invalid",
      role: "student",
      vehicle: "four",
      password: randomBytes(32).toString("hex"),
    }),
    { flag: "wx" },
  );
const user = JSON.parse(readFileSync(file, "utf8"));
let token = "";
async function request(path, status, body) {
  const r = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), origin);
  assert.equal(r.status, status, path + " " + JSON.stringify(data.error));
  console.log(path, r.status);
  return data;
}
assert.ok((await request("/health", 200)).ok);
await request("/api/parking", 401);
if (first) await request("/auth/register", 201, user);
token = (await request("/auth/login", 200, user)).token;
await request("/api/admin/overview", 403);
const r = await request("/api/parking", 200);
console.log(r.mode, r.summary);
assert.ok(r.summary.total > 0);
if (r.mode === "simulation") {
  assert.ok(r.summary.occupied + r.summary.available > 0);
  console.log(
    await request("/api/predict", 200, {
      zone: r.zones[0].id,
      event: false,
      target: Math.floor(Date.now() / 1000) + 3600,
    }),
  );
}
await request("/api/history", 200);
await request("/api/notifications", 200);
assert.equal(
  (
    await fetch(base + "/health", {
      headers: { Origin: "https://invalid.example" },
    })
  ).headers.get("Access-Control-Allow-Origin"),
  null,
);
console.log("Production smoke checks passed");
