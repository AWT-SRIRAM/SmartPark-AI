import { Hono } from "hono";
import { z } from "zod";
import { fail, fields, type Env } from "../middleware/auth";
import { now, simulate, type Settings } from "../services/parking";
const app = new Hono<Env>();
const id = z.string().regex(/^[A-Z0-9-]{1,12}$/);
const name = z.string().trim().min(2).max(50);
const bit = z.number().int().min(0).max(1);
const coord = z.number().min(0).max(1);
export const polygon = z
  .array(z.tuple([coord, coord]))
  .min(3)
  .max(16)
  .refine(
    (p) =>
      Math.abs(
        p.reduce(
          (s, [x, y], i) =>
            s + x * p[(i + 1) % p.length][1] - y * p[(i + 1) % p.length][0],
          0,
        ),
      ) > 0.00001,
    "Polygon must have area",
  );
app.use("*", async (c, next) => {
  if (
    c.req.method !== "GET" &&
    (await c.env.DB.prepare(
      "SELECT id FROM system_settings WHERE lease>=unixepoch()",
    ).first())
  )
    return fail(409, "Wait for detection to finish");
  await next();
});
const tables = {
  slots: "parking_slots",
  zones: "parking_zones",
  cameras: "cameras",
} as const;
app.get("/overview", async (c) => {
  const [users, cameras, settings, violations, analytics] =
    await c.env.DB.batch(
      [
        "SELECT " + fields + " FROM users ORDER BY id DESC LIMIT 500",
        "SELECT * FROM cameras",
        "SELECT * FROM system_settings",
        "SELECT * FROM violations ORDER BY id DESC LIMIT 100",
        "SELECT zone,mode,count(*) samples,round(avg(occupied),1) mean,max(occupied) peak FROM parking_history GROUP BY zone,mode",
      ].map((q) => c.env.DB.prepare(q)),
    );
  return c.json({
    users: users.results,
    cameras: cameras.results,
    settings: settings.results[0],
    violations: violations.results,
    analytics: analytics.results,
  });
});
app.post("/users", async (c) => {
  const b = z
    .object({ id: z.number().int(), active: bit })
    .parse(await c.req.json());
  const r = await c.env.DB.prepare(
    "UPDATE users SET active=? WHERE id=? AND role!='admin'",
  )
    .bind(b.active, b.id)
    .run();
  if (!r.meta.changes) return fail(404, "No editable user");
  return c.json({ ok: true });
});
app.post("/zones", async (c) => {
  const b = z
    .object({
      id,
      name,
      x: z.number().int().min(0).max(300),
      y: z.number().int().min(0).max(300),
    })
    .parse(await c.req.json());
  await c.env.DB.prepare(
    "INSERT INTO parking_zones(id,name,x,y) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,x=excluded.x,y=excluded.y",
  )
    .bind(b.id, b.name, b.x, b.y)
    .run();
  return c.json({ ok: true });
});
app.post("/slots", async (c) => {
  const b = z
    .object({
      id,
      zone: id,
      vehicle: z.enum(["two", "four"]),
      restricted: bit,
      polygon,
    })
    .parse(await c.req.json());
  await c.env.DB.prepare(
    "INSERT INTO parking_slots(id,zone,vehicle,restricted,polygon) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET zone=excluded.zone,vehicle=excluded.vehicle,restricted=excluded.restricted,polygon=excluded.polygon,status='unknown',updated=NULL",
  )
    .bind(b.id, b.zone, b.vehicle, b.restricted, JSON.stringify(b.polygon))
    .run();
  return c.json({ ok: true });
});
app.post("/cameras", async (c) => {
  const b = z
    .object({
      zone: id,
      name,
      source: z.enum(["webcam", "video"]),
      enabled: bit,
    })
    .parse(await c.req.json());
  const db = c.env.DB;
  await db.batch([
    db
      .prepare(
        "INSERT INTO cameras(zone,name,source,enabled) VALUES(?,?,?,?) ON CONFLICT(zone) DO UPDATE SET name=excluded.name,source=excluded.source,enabled=excluded.enabled,last_seen=NULL",
      )
      .bind(b.zone, b.name, b.source, b.enabled),
    db
      .prepare(
        "UPDATE parking_slots SET status='unknown',updated=NULL WHERE zone=? AND (SELECT mode FROM system_settings)!='simulation'",
      )
      .bind(b.zone),
  ]);
  return c.json({ ok: true });
});
app.delete("/:table/:id", async (c) => {
  const table =
    tables[z.enum(["slots", "zones", "cameras"]).parse(c.req.param("table"))];
  const key = id.parse(c.req.param("id"));
  const db = c.env.DB;
  if (
    table === "parking_zones" &&
    (await db
      .prepare(
        "SELECT id FROM parking_slots WHERE zone=? UNION SELECT id FROM cameras WHERE zone=?",
      )
      .bind(key, key)
      .first())
  )
    return fail(409, "Remove slots and camera first");
  await db
    .prepare("DELETE FROM " + table + " WHERE id=?")
    .bind(key)
    .run();
  return c.json({ ok: true });
});
app.post("/settings", async (c) => {
  const b = z
    .object({
      mode: z.enum(["simulation", "webcam", "video"]),
      threshold: z.number().min(0.1).max(1),
      interval: z.number().int().min(5).max(120),
      demand: z.number().int().min(0).max(100),
    })
    .parse(await c.req.json());
  const db = c.env.DB;
  await db.batch([
    db
      .prepare(
        "UPDATE system_settings SET mode=?,threshold=?,interval=?,demand=?,tick=0",
      )
      .bind(b.mode, b.threshold, b.interval, b.demand),
    db.prepare(
      "UPDATE parking_slots SET status='unknown',updated=NULL,confidence=NULL,detected=NULL",
    ),
    db.prepare("UPDATE parking_zones SET measured=NULL,seen=NULL"),
    db.prepare("UPDATE cameras SET last_seen=NULL"),
    db
      .prepare("INSERT INTO notifications(message) VALUES(?)")
      .bind("Parking source updated: " + b.mode),
  ]);
  return c.json({ ok: true });
});
app.post("/simulation", async (c) => {
  const db = c.env.DB,
    cfg = (await db
      .prepare("SELECT * FROM system_settings")
      .first<Settings>())!;
  if (cfg.mode !== "simulation")
    return fail(409, "Select simulation mode first");
  await simulate(db, cfg, true);
  return c.json({ ok: true });
});
app.post("/violations", async (c) => {
  const key = z.object({ id: z.number().int() }).parse(await c.req.json()).id;
  await c.env.DB.prepare("UPDATE violations SET resolved=? WHERE id=?")
    .bind(now(), key)
    .run();
  return c.json({ ok: true });
});
app.get("/reports", async (c) => {
  const rows = await c.env.DB.prepare(
    "SELECT zone,ts,available,occupied,unknown,mode FROM parking_history ORDER BY ts DESC LIMIT 5000",
  ).raw();
  c.header("Content-Type", "text/csv");
  return c.body(
    [
      "zone,unix_seconds,available,occupied,unknown,source",
      ...rows.map((r) => r.join(",")),
    ].join("\r\n"),
  );
});
export default app;
