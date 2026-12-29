import assert from "node:assert/strict";
const base = process.argv.includes("--preview")
  ? "http://127.0.0.1:8790"
  : "http://127.0.0.1:8787";
let token = "";
async function call(route, expected, data) {
  const res = await fetch(base + route, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
  const b = await res.json();
  assert.equal(res.status, expected, JSON.stringify(b.error));
  return b;
}
assert.ok((await call("/health", 200)).ok);
await call("/api/parking", 401);
const user = {
  name: "Local student",
  email: crypto.randomUUID() + "@example.org",
  role: "student",
  vehicle: "four",
  password: crypto.randomUUID(),
};
await call("/auth/register", 400, { ...user, role: "admin" });
await call("/auth/register", 201, user);
await call("/auth/register", 409, user);
await call("/auth/login", 401, { ...user, password: crypto.randomUUID() });
token = (await call("/auth/login", 200, user)).token;
await call("/api/admin/overview", 403);
assert.equal((await call("/api/me", 200)).email, user.email);
const data = await call("/api/parking", 200);
console.log(data.mode, data.summary);
assert.equal(data.mode, "simulation");
assert.equal(data.summary.total, 96);
assert.equal(data.summary.unknown, 0);
assert.equal(data.summary.occupied + data.summary.available, 92);
assert.equal((await call("/api/parking?zone=empty", 200)).recommendation, null);
assert.ok((await call("/api/history", 200)).length);
console.log("Auth, roles, D1, simulation and empty zones passed");
