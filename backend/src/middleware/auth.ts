import { createMiddleware } from "hono/factory";
import { sign, verify } from "hono/jwt";
import { HTTPException } from "hono/http-exception";
import { now } from "../services/parking";
export type User = {
  id: number;
  email: string;
  name: string;
  vehicle: string;
  role: "admin" | "student" | "faculty" | "guest" | "security";
  active: number;
};
export type Env = {
  Bindings: {
    DB: D1Database;
    JWT_SECRET: string;
    PROFILE_KEY: string;
    PASS_SECRET: string;
    HF_SPACE_URL: string;
    HF_TOKEN?: string;
    ALLOWED_ORIGINS: string;
  };
  Variables: { user: User };
};
export const fields =
  "id,email,name,coalesce(campus_role,role) role,vehicle,active";
export const fail = (
  status: 400 | 401 | 403 | 404 | 409 | 422 | 429 | 502 | 503,
  message: string,
): never => {
  throw new HTTPException(status, { message });
};
const bytes = new TextEncoder();
export async function password(
  value: string,
  salt = crypto.randomUUID() as string,
) {
  const key = await crypto.subtle.importKey(
    "raw",
    bytes.encode(value),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: 100000,
      salt: bytes.encode(salt),
    },
    key,
    256,
  );
  return salt + ":" + btoa(String.fromCharCode(...new Uint8Array(bits)));
}
export async function token(user: User, secret: string) {
  return sign(
    { sub: String(user.id), iat: now(), exp: now() + 28800, iss: "smartpark" },
    secret,
    "HS256",
  );
}
export const auth = createMiddleware<Env>(async (c, next) => {
  const bearer = c.req.header("Authorization");
  if (!bearer?.startsWith("Bearer ")) return fail(401, "Sign in to continue");
  const payload = await verify(
    bearer.slice(7),
    c.env.JWT_SECRET,
    "HS256",
  ).catch(() => null);
  if (!payload?.sub || payload.iss !== "smartpark" || !payload.exp)
    return fail(401, "Session expired");
  const user = await c.env.DB.prepare(
    "SELECT " + fields + " FROM users WHERE id=? AND active=1",
  )
    .bind(payload.sub)
    .first<User>();
  if (!user) return fail(401, "Account unavailable");
  c.set("user", user);
  await next();
});
export const admin = createMiddleware<Env>(async (c, next) => {
  if (c.get("user").role !== "admin")
    return fail(403, "Administrator access required");
  await next();
});
export const limit = createMiddleware<Env>(async (c, next) => {
  const t = now(),
    ip = c.req.header("cf-connecting-ip") || "local",
    key = ip + ":" + c.req.path + ":" + Math.floor(t / 60);
  const row = await c.env.DB.prepare(
    "INSERT INTO rate_limits VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits",
  )
    .bind(key, t + 60)
    .first<{ hits: number }>();
  if ((row?.hits || 0) > 15) return fail(429, "Try again in one minute");
  if (Math.random() < 0.05)
    await c.env.DB.prepare("DELETE FROM rate_limits WHERE expires<?")
      .bind(t)
      .run();
  await next();
});
