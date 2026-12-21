// Run from backend with Node 24. Only a signed-in D1 operator can use this.
import { randomBytes, randomUUID, pbkdf2Sync } from "node:crypto";
import { writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { z } from "zod";

const location = process.argv[2];
if (!["--local", "--remote"].includes(location))
  throw Error("Choose --local or --remote");
const email = z
  .string()
  .email()
  .max(150)
  .regex(/^[A-Za-z0-9_.+@-]+$/)
  .parse(
    process.argv[3] ||
      "admin-" + randomBytes(8).toString("hex") + "@smartpark.invalid",
  );
const password = randomBytes(24).toString("base64url");
const salt = randomUUID();
const hash =
  salt +
  ":" +
  pbkdf2Sync(password, salt, 100000, 32, "sha256").toString("base64");
const file = "admin-" + location.slice(2) + ".local.json";
writeFileSync(file, JSON.stringify({ email, password }, null, 2), {
  flag: "wx",
  mode: 0o600,
});
// Restricted email alphabet. The generated hash and salt cannot contain SQL quotes.
// A conflict fails closed and can never promote a public account.
const sql =
  "INSERT INTO users(email,name,password_hash,role) VALUES('" +
  email +
  "','Campus Administrator','" +
  hash +
  "','admin')";
const child = spawnSync(
  process.execPath,
  [
    "../node_modules/wrangler/bin/wrangler.js",
    "d1",
    "execute",
    "smartpark-campus",
    location,
    "--command",
    sql,
    "--json",
  ],
  { encoding: "utf8", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } },
);
if (child.status !== 0)
  throw Error(
    "Provisioning failed. Check Wrangler access and email uniqueness before retrying. The local file is unverified.",
  );
console.log(
  "Provisioned administrator. Move credentials from backend/" +
    file +
    " to a password manager.",
);
