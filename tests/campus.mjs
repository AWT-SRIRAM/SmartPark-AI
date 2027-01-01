// Isolated Wrangler preview only. No production credentials or URLs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sign } from "hono/jwt";
const base = "http://127.0.0.1:8790";
const stamp = () => Math.floor(Date.now() / 1000);
const uid = () => crypto.randomUUID().slice(0, 8).toUpperCase();
async function call(token, path, data, expected = 200) {
  const res = await fetch(
    base + (path.startsWith("/") ? path : "/api/campus/" + path),
    {
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      method: data ? "POST" : "GET",
      body: data ? JSON.stringify(data) : undefined,
    },
  );
  const b = await res.json();
  if (expected !== null)
    assert.equal(res.status, expected, path + " " + JSON.stringify(b?.error));
  return expected === null ? [res.status, b] : b;
}
async function staff(role) {
  const r = await call(
    "",
    "/auth/login",
    JSON.parse(readFileSync("backend/" + role + "-preview.local.json")),
  );
  assert.equal(r.user.role, role);
  return r.token;
}
const a = await staff("admin"),
  s = await staff("security");
const t = stamp();
const settings = (await call(a, "/api/admin/overview")).settings;
await call(a, "/api/admin/settings", {
  ...settings,
  mode: "simulation",
  demand: 0,
});
await call(a, "/api/parking");
const booking = {
  zone: "Z1",
  slot: "Z101",
  start: t - 1,
  finish: t + 1800,
  kind: "four",
};
async function account(role) {
  const credentials = {
    name: "Demo " + role,
    email: uid() + "@example.invalid",
    password: crypto.randomUUID(),
    vehicle: "four",
    role,
  };
  const { user, token } = await call("", "/auth/register", credentials, 201);
  assert.equal(user.role, role);
  const profile = {
    kind: "four",
    identity: "DEMO-" + uid(),
    plate: "DEMO-" + uid(),
    phone: "0009876543",
    department: "Demo computing",
    detail: "Demo year",
    document:
      role === "guest"
        ? "Demo guest ID"
        : role === "faculty"
          ? "Demo faculty card"
          : "Demo college card",
    licence: "DEMO-LIC123",
    cycle: false,
    arrival: t - 5,
    departure: t + 3600,
    consent: true,
  };
  await call(token, "profile", { ...profile, phone: "1234" }, 400);
  await call(token, "profile", profile);
  await call(token, "reserve", booking, 409);
  let p = await call(a, "reviews/" + user.id);
  assert.equal(p.phone, profile.phone);
  await call(a, "review", {
    id: user.id,
    revision: p.revision,
    status: "rejected",
  });
  await call(token, "profile", profile);
  p = await call(token, "profile");
  assert.equal(p.status, "resubmitted");
  await call(a, "review", {
    id: user.id,
    revision: p.revision,
    status: "approved",
  });
  return token;
}
const one = await account("student"),
  two = await account("faculty"),
  g = await account("guest");
await call(one, "reserve", { ...booking, zone: "Z3", slot: "Z301" }, 403);
await call(g, "reserve", { ...booking, zone: "Z3", slot: "Z301" }, 403);
await call(s, "reviews", null, 403);
await call(one, "reviews", null, 403);
await call(one, "staff/monitor", null, 403);
await call(s, "/api/admin/overview", null, 403);
await call("", "/agent", {}, 401);
const attempts = await Promise.all(
  [one, two].map((tok) => call(tok, "reserve", booking, null)),
);
assert.deepEqual(attempts.map((x) => x[0]).sort(), [201, 409]);
const index = attempts.findIndex(([code]) => code === 201),
  winner = [one, two][index],
  id = attempts[index][1].id;
await call(winner, "reserve", { ...booking, slot: "Z102" }, 409);
const pass = await call(winner, "pass/" + id);
const payload = JSON.parse(Buffer.from(pass.token.split(".")[1], "base64url"));
assert.deepEqual(Object.keys(payload).sort(), ["exp", "iss", "jti", "sub"]);
const secret = readFileSync("backend/.dev.vars", "utf8")
  .match(/^PASS_SECRET=(.+)$/m)[1]
  .trim();
await call(
  s,
  "staff/scan",
  {
    token: await sign({ ...payload, exp: stamp() - 1 }, secret, "HS256"),
    enter: true,
  },
  403,
);
const preview = await call(s, "staff/scan", { ...pass, enter: false });
assert.ok(
  preview.profile.identity &&
    !("phone" in preview.profile) &&
    !("licence" in preview.profile) &&
    !("document" in preview.profile),
);
await call(s, "staff/correct", {
  zone: "Z1",
  slot: "Z101",
  status: "occupied",
  reason: "Manual count",
});
await call(s, "staff/scan", { ...pass, enter: true }, 409);
await call(s, "staff/correct", {
  zone: "Z1",
  slot: "Z101",
  status: "available",
  reason: "Manual count",
});
const scans = await Promise.all(
  [1, 2].map(() => call(s, "staff/scan", { ...pass, enter: true }, null)),
);
assert.deepEqual(scans.map((r) => r[0]).sort(), [200, 409]);
const assignment = "staff/assignment/" + id;
assert.ok(!("phone" in (await call(s, assignment))));
assert.ok((await call(a, assignment)).phone);
await call(one, assignment, null, 403);
await call(s, "staff/action", { id, action: "confirm" });
await call(s, "staff/action", { id, action: "mismatch" });
assert.ok(
  (await call(s, "staff/monitor")).incidents.some(
    (i) => i.reason === "Vehicle mismatch",
  ),
);
await call(s, "staff/action", { id, action: "checkout" });
await call(winner, "reserve", booking, 409);
await call(s, "staff/correct", {
  zone: "Z1",
  slot: "Z101",
  status: "available",
  reason: "Manual count",
});
assert.equal((await call(winner, "bookings"))[0].status, "completed");
const guest = await call(g, "reserve", booking, 201);
assert.equal(guest.status, "pending");
await call(g, "pass/" + guest.id, null, 403);
await call(a, "decision", { id: guest.id, status: "approved" });
const gp = await call(g, "pass/" + guest.id);
await call(g, "decision", { id: guest.id, status: "cancelled" });
await call(s, "staff/scan", { ...gp, enter: true }, 409);
await call(a, "/api/admin/settings", settings);
console.log(
  "PASS profiles, review, private fields, roles, guest approval, concurrency, QR expiry/replay, mismatch, checkout, cancellation",
);
