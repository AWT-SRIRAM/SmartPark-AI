import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import {
  auth,
  admin,
  limit,
  fields,
  fail,
  token,
  password,
  type User,
  type Env,
} from "./middleware/auth";
import {
  fresh,
  now,
  simulate,
  summary,
  recommend,
  type Settings,
  type Zone,
  type Slot,
} from "./services/parking";
import { housekeep } from "./services/identity";
import campus, { board, agent } from "./routes/campus";
import inference from "./routes/inference";
import management from "./routes/admin";

const app = new Hono<Env>();
app.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  return cors({
    origin: c.env.ALLOWED_ORIGINS.split(",").map((x) => x.trim()),
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  })(c, next);
});
app.onError((e, c) => {
  if (/campus:/.test(e.message))
    return c.json(
      {
        error: {
          code: 409,
          message: e.message.split("campus:")[1].split(":")[0].trim(),
        },
      },
      409,
    );
  const status =
    e instanceof HTTPException
      ? e.status
      : e instanceof z.ZodError || e instanceof SyntaxError
        ? 400
        : /constraint failed/i.test(e.message)
          ? 409
          : 500;
  const message =
    e instanceof z.ZodError
      ? e.issues[0].message
      : status === 500
        ? "Internal error"
        : status === 409
          ? "Conflict with existing record"
          : e.message;
  return c.json({ error: { code: status, message } }, status);
});
app.notFound((c) =>
  c.json({ error: { code: 404, message: "Route not found" } }, 404),
);
app.get("/health", async (c) =>
  c.json({
    ok:
      !!(await c.env.DB.prepare("SELECT id FROM system_settings").first()) &&
      !!c.env.JWT_SECRET,
  }),
);
const credentials = z.object({
  email: z.string().trim().email().max(150).toLowerCase(),
  password: z.string().min(10).max(128),
});
const profile = z.object({
  name: z.string().trim().min(2).max(60),
  vehicle: z.enum(["two", "four"]),
});
app.post("/auth/register", limit, async (c) => {
  const b = credentials
    .extend({ ...profile.shape, role: z.enum(["student", "faculty", "guest"]) })
    .strict()
    .parse(await c.req.json());
  const user = await c.env.DB.prepare(
    "INSERT INTO users(name,email,password_hash,role,vehicle,campus_role) VALUES(?,?,?,?,?,?) RETURNING " +
      fields,
  )
    .bind(
      b.name,
      b.email,
      await password(b.password),
      b.role === "guest" ? "student" : b.role,
      b.vehicle,
      b.role === "guest" ? "guest" : null,
    )
    .first<User>();
  return c.json({ user, token: await token(user!, c.env.JWT_SECRET) }, 201);
});
app.post("/auth/login", limit, async (c) => {
  const b = credentials.parse(await c.req.json());
  const row = await c.env.DB.prepare(
    "SELECT " + fields + ",password_hash FROM users WHERE email=? AND active=1",
  )
    .bind(b.email)
    .first<User & { password_hash: string }>();
  const hash = await password(b.password, row?.password_hash.split(":")[0]);
  if (
    !row ||
    hash.length !== row.password_hash.length ||
    !crypto.subtle.timingSafeEqual(
      new TextEncoder().encode(hash),
      new TextEncoder().encode(row.password_hash),
    )
  )
    return fail(401, "Invalid email or password");
  const { password_hash, ...user } = row;
  return c.json({ user, token: await token(user, c.env.JWT_SECRET) });
});
app.get("/entrance", board);
app.post("/agent", agent);
app.use("/api/*", auth);
app.route("/api/campus", campus);
app.get("/api/me", (c) => c.json(c.get("user")));
app.patch("/api/me", async (c) => {
  const b = profile.parse(await c.req.json());
  return c.json(
    await c.env.DB.prepare(
      "UPDATE users SET name=?,vehicle=? WHERE id=? RETURNING " + fields,
    )
      .bind(b.name, b.vehicle, c.get("user").id)
      .first(),
  );
});
app.get("/api/notifications", async (c) =>
  c.json(
    (
      await c.env.DB.prepare(
        "SELECT * FROM notifications WHERE user_id IS NULL OR user_id=? ORDER BY id DESC LIMIT 30",
      )
        .bind(c.get("user").id)
        .all()
    ).results,
  ),
);
app.get("/api/history", async (c) => {
  const zone = c.req.query("zone") || "";
  return c.json(
    (
      await c.env.DB.prepare(
        "SELECT * FROM parking_history WHERE (?='' OR zone=?) ORDER BY ts DESC LIMIT 300",
      )
        .bind(zone, zone)
        .all()
    ).results,
  );
});
app.route("/api", inference);
app.get("/api/:resource", async (c) => {
  const resource = z
    .enum(["parking", "zones", "slots", "summary", "recommendation"])
    .parse(c.req.param("resource"));
  const { zone, vehicle, entrance } = z
    .object({
      zone: z.string().max(12).default(""),
      vehicle: z.enum(["two", "four", ""]).default(""),
      entrance: z.string().max(18).default("north"),
    })
    .parse(c.req.query());
  const db = c.env.DB;
  const cfg = (await db
    .prepare("SELECT * FROM system_settings")
    .first<Settings>())!;
  await simulate(db, cfg);
  const t = now(),
    ttl = cfg.mode === "simulation" ? 90 : Math.max(90, cfg.interval * 3);
  const [zs, ss, cc, gates] = await db.batch([
    db.prepare("SELECT * FROM parking_zones ORDER BY id"),
    db.prepare(
      "SELECT s.*,exists(SELECT 1 FROM open_bookings b WHERE b.slot=s.id AND b.start<=unixepoch()) reserved FROM parking_slots s ORDER BY id",
    ),
    db
      .prepare(
        "SELECT count(*) n FROM cameras WHERE enabled=1 AND source=? AND last_seen>=?",
      )
      .bind(cfg.mode, t - ttl),
    db.prepare("SELECT * FROM entrances"),
  ]);
  const zones = zs.results as unknown as Zone[];
  const all = (ss.results as unknown as Slot[]).map((s) => fresh(s, t, ttl));
  const slots = all.filter(
    (s) => (!zone || zone === s.zone) && (!vehicle || vehicle === s.vehicle),
  );
  const data = {
    zones,
    slots,
    summary: summary(slots),
    recommendation: recommend(
      slots.filter(
        (s) =>
          !(s as any).reserved &&
          zones.some(
            (z: any) =>
              z.id === s.zone &&
              !z.emergency &&
              ["all", c.get("user").role].includes(z.audience),
          ),
      ),
      zones,
      vehicle || c.get("user").vehicle,
      entrance,
      (gates.results as any[]).find((g) => g.id === entrance),
    ),
  };
  return c.json(
    resource === "parking"
      ? {
          ...data,
          cameras: (cc.results[0] as { n: number }).n,
          mode: cfg.mode,
          interval: cfg.interval,
          gates: gates.results,
          poll: (cfg as any).poll,
          ts: t,
        }
      : data[resource],
  );
});
app.use("/api/admin/*", admin);
app.route("/api/admin", management);
export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env["Bindings"]) {
    await housekeep(env.DB);
  },
};
