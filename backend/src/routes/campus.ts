import { polygon } from "./admin";
import { Hono, type Handler } from "hono";
import { sign, verify } from "hono/jwt";
import { z } from "zod";
import { admin, fail, limit, type Env } from "../middleware/auth";
import {
  audit,
  housekeep,
  readProfile,
  submit,
  digest,
} from "../services/identity";
import { now, simulate, type Settings } from "../services/parking";
import { runDetection } from "./inference";

const app = new Hono<Env>();
const zone = z.string().regex(/^[A-Z0-9-]{1,12}$/);
const key = z.string().uuid();
const int = z.number().int().nonnegative();
const roleStaff = (r: string) => ["security", "admin"].includes(r);
const getSettings = async (db: D1Database) =>
  (await db
    .prepare("SELECT * FROM system_settings")
    .first<
      Settings & { opens: number; closes: number; grace: number; poll: number }
    >())!;
const statements = (db: D1Database) => ({
  slots:
    db.prepare(`SELECT z.id,z.name,z.audience,z.emergency,z.capacity,z.surveyed,z.measured,z.seen,z.overflow_to,
 (SELECT count(*) FROM parking_slots WHERE zone=z.id AND restricted=0) bays,
 (SELECT count(*) FROM parking_slots WHERE zone=z.id AND restricted=0 AND status!='unknown' AND updated>=unixepoch()-max(90,c.interval*3)) known,
 (SELECT count(*) FROM parking_slots s WHERE zone=z.id AND restricted=0 AND status='available' AND updated>=unixepoch()-max(90,c.interval*3)
 AND NOT EXISTS(SELECT 1 FROM open_bookings r WHERE r.slot=s.id AND r.start<=unixepoch())) free,
 (SELECT count(*) FROM open_bookings WHERE zone=z.id AND start<=unixepoch() AND status IN ('approved','pending')) holds,
 (SELECT count(*) FROM open_bookings WHERE zone=z.id AND start<=unixepoch() AND status IN ('inside','leaving')) present,
 (SELECT count(*) FROM parking_slots WHERE zone=z.id AND restricted=0 AND status='occupied' AND updated>=unixepoch()-max(90,c.interval*3)) blocked
 FROM parking_zones z,system_settings c ORDER BY z.id`),
});
export const board: Handler<Env> = async (c) => {
  const db = c.env.DB,
    cfg = await getSettings(db);
  await simulate(db, cfg);
  const rows = (
    await statements(db).slots.all<{
      name: string;
      id: string;
      capacity: number;
      seen: number;
      measured: number;
      known: number;
      holds: number;
      present: number;
      free: number;
      bays: number;
      emergency: number;
      blocked: number;
      audience: string;
      surveyed: number;
      overflow_to: string | null;
    }>()
  ).results;
  return c.json({
    mode: cfg.mode,
    ts: now(),
    poll: cfg.poll,
    zones: rows.map((r) => ({
      id: r.id,
      name: r.name,
      audience: r.audience,
      surveyed: r.surveyed,
      overflow_to: r.overflow_to ?? null,
      capacity: r.capacity || r.bays,
      emergency: !!r.emergency,
      blocked: r.capacity
        ? r.seen && now() - r.seen <= Math.max(90, cfg.interval * 3)
          ? r.measured
          : null
        : r.blocked,
      unmarked: !!r.capacity,
      free: r.emergency
        ? 0
        : r.capacity
          ? !r.seen || now() - r.seen > Math.max(90, cfg.interval * 3)
            ? null
            : Math.max(
                0,
                r.capacity - Math.max(r.measured, r.present) - r.holds,
              )
          : r.known
            ? r.free
            : null,
    })),
  });
};
app.get("/profile", async (c) =>
  c.json(await readProfile(c.env, c.get("user").id, c.get("user"))),
);
app.post("/profile", async (c) => {
  await submit(c.env, c.get("user"), await c.req.json());
  return c.json({ ok: true });
});
app.get("/reviews", admin, async (c) =>
  c.json(
    (
      await c.env.DB.prepare(
        "SELECT i.user_id,u.name,i.status,i.expires FROM identity_verifications i JOIN users u ON u.id=i.user_id ORDER BY i.submitted DESC LIMIT 250",
      ).all()
    ).results,
  ),
);
app.get("/reviews/:id", admin, async (c) =>
  c.json(
    await readProfile(
      c.env,
      int.parse(Number(c.req.param("id"))),
      c.get("user"),
    ),
  ),
);
app.post("/review", admin, async (c) => {
  const b = z
    .object({
      id: int,
      revision: key,
      status: z.enum(["approved", "rejected"]),
      note: z.string().max(120).default(""),
    })
    .parse(await c.req.json());
  const db = c.env.DB,
    u = c.get("user");
  const [r] = await db.batch([
    db
      .prepare(
        "UPDATE identity_verifications SET status=?,note=?,reviewer=? WHERE user_id=? AND revision=? AND status IN ('pending','resubmitted') AND expires>unixepoch()",
      )
      .bind(b.status, b.note, u.id, b.id, b.revision),
    db
      .prepare(
        "INSERT INTO notifications(user_id,message) SELECT ?,? WHERE changes()=1",
      )
      .bind(b.id, "Verification " + b.status),
    audit(db, u.id, "review.attempt." + b.status, b.id),
  ]);
  if (!r.meta.changes) return fail(409, "Review outdated");
  return c.json({ ok: true });
});
app.get("/bookings", async (c) => {
  const db = c.env.DB,
    u = c.get("user");
  await housekeep(db);
  const sql = `SELECT r.id,r.zone,r.slot,r.kind,r.start,r.finish,r.deadline,r.status,x.entry,x.exit,x.confirmed${u.role === "admin" ? ",r.user_id" : ""}
 FROM reservations r LEFT JOIN check_in_out x ON x.booking=r.id WHERE ${u.role === "admin" ? "1" : u.role === "security" ? "r.status IN ('inside','leaving')" : "r.user_id=?"} ORDER BY r.created DESC LIMIT 250`;
  const q = db.prepare(sql);
  return c.json((await (roleStaff(u.role) ? q : q.bind(u.id)).all()).results);
});
app.post("/reserve", limit, async (c) => {
  const b = z
    .object({
      zone,
      slot: zone.nullable(),
      kind: z.enum(["two", "four"]),
      start: int,
      finish: int,
    })
    .strict()
    .parse(await c.req.json());
  const db = c.env.DB,
    u = c.get("user"),
    t = now(),
    cfg = await getSettings(db);
  if (roleStaff(u.role)) return fail(403, "Driver account required");
  if (
    b.start < t - 60 ||
    b.start > t + 30 * 86400 ||
    b.finish <= Math.max(t, b.start) ||
    b.finish - b.start > 86400
  )
    return fail(400, "Choose a future visit within 30 days");
  const day = Math.floor((b.start + 19800) / 86400) * 86400 - 19800;
  if (
    (cfg.opens !== 0 || cfg.closes !== 24) &&
    (b.start < day + cfg.opens * 3600 || b.finish > day + cfg.closes * 3600)
  )
    return fail(400, "Outside campus hours (IST)");
  // Only tick simulation if readings are near expiry; avoid re-rolling the bay the user just picked.
  if (t - cfg.tick > 75) await simulate(db, cfg);
  const requested = await db
    .prepare(
      "SELECT id,audience,capacity,overflow_to,emergency,measured,seen FROM parking_zones WHERE id=?",
    )
    .bind(b.zone)
    .first<{
      id: string;
      audience: string;
      capacity: number;
      overflow_to: string | null;
      emergency: number;
      measured: number | null;
      seen: number | null;
    }>();
  if (!requested) return fail(404, "Zone not found");
  if (requested.audience !== "all" && requested.audience !== u.role) {
    return fail(
      403,
      requested.audience === "faculty"
        ? `Faculty-only parking zone (${requested.id})`
        : `Zone ${requested.id} restricted to ${requested.audience}`,
    );
  }
  let targetZone = b.zone;
  let targetSlot = b.slot;
  let redirectedFrom: string | null = null;
  if (requested.overflow_to && !requested.emergency) {
    const ttl = Math.max(90, cfg.interval * 3);
    const overflow = await db
      .prepare(
        "SELECT id,audience,capacity,emergency,measured,seen FROM parking_zones WHERE id=?",
      )
      .bind(requested.overflow_to)
      .first<{
        id: string;
        audience: string;
        capacity: number;
        emergency: number;
        measured: number | null;
        seen: number | null;
      }>();
    const canOverflow =
      overflow &&
      !overflow.emergency &&
      (overflow.audience === "all" || overflow.audience === u.role);
    if (canOverflow && targetSlot === null && requested.capacity > 0) {
      const primaryFull =
        requested.seen !== null &&
        t - requested.seen <= ttl &&
        requested.measured !== null &&
        requested.measured >= requested.capacity;
      if (
        primaryFull &&
        overflow.capacity > 0 &&
        overflow.seen !== null &&
        t - overflow.seen <= ttl &&
        (overflow.measured ?? overflow.capacity) < overflow.capacity
      ) {
        targetZone = overflow.id;
        redirectedFrom = requested.id;
      }
    } else if (canOverflow && requested.capacity === 0) {
      const freeInPrimary = await db
        .prepare(
          `SELECT count(*) n FROM parking_slots s WHERE s.zone=? AND s.vehicle=? AND s.restricted=0 AND s.status='available' AND s.updated>=?
           AND NOT EXISTS(SELECT 1 FROM open_bookings r WHERE r.slot=s.id AND r.start<? AND (r.finish>? OR r.status IN ('inside','leaving')))`,
        )
        .bind(requested.id, b.kind, t - ttl, b.finish, b.start)
        .first<number>("n");
      if (freeInPrimary === 0 && overflow.capacity === 0) {
        const altBay = await db
          .prepare(
            `SELECT s.id FROM parking_slots s WHERE s.zone=? AND s.vehicle=? AND s.restricted=0 AND s.status='available' AND s.updated>=?
             AND NOT EXISTS(SELECT 1 FROM open_bookings r WHERE r.slot=s.id AND r.start<? AND (r.finish>? OR r.status IN ('inside','leaving')))
             ORDER BY s.id LIMIT 1`,
          )
          .bind(overflow.id, b.kind, t - ttl, b.finish, b.start)
          .first<{ id: string }>();
        if (altBay) {
          targetZone = overflow.id;
          targetSlot = altBay.id;
          redirectedFrom = requested.id;
        }
      }
    }
  }
  const id = crypto.randomUUID(),
    status = u.role === "guest" ? "pending" : "approved";
  const r = await db
    .prepare(
      "INSERT INTO reservations(id,user_id,vehicle,kind,zone,slot,start,finish,deadline,status) SELECT ?,user_id,fingerprint,?,?,?,?,?,?,? FROM vehicles WHERE user_id=?",
    )
    .bind(
      id,
      b.kind,
      targetZone,
      targetSlot,
      b.start,
      b.finish,
      Math.min(b.finish, b.start + cfg.grace * 60),
      status,
      u.id,
    )
    .run();
  if (!r.meta.changes) return fail(403, "Complete verification first");
  return c.json(
    { id, status, zone: targetZone, slot: targetSlot, redirectedFrom },
    201,
  );
});
app.post("/decision", async (c) => {
  const b = z
    .object({ id: key, status: z.enum(["approved", "rejected", "cancelled"]) })
    .parse(await c.req.json());
  const u = c.get("user"),
    db = c.env.DB;
  if (u.role !== "admin" && b.status !== "cancelled")
    return fail(403, "Admin only");
  const [r] = await db.batch([
    db
      .prepare(
        "UPDATE reservations SET status=? WHERE id=? AND (user_id=? OR ?='admin') AND deadline>unixepoch() AND (status='pending' OR (status='approved' AND ?='cancelled'))",
      )
      .bind(b.status, b.id, u.id, u.role, b.status),
    audit(db, u.id, "booking.attempt." + b.status, b.id),
  ]);
  if (!r.meta.changes) return fail(409, "Booking cannot be changed");
  return c.json({ ok: true });
});
app.get("/pass/:id", async (c) => {
  const id = key.parse(c.req.param("id"));
  const p = await c.env.DB.prepare(
    "SELECT nonce,deadline FROM parking_passes JOIN reservations ON booking=id WHERE id=? AND user_id=? AND status='approved' AND deadline>unixepoch() AND used IS NULL",
  )
    .bind(id, c.get("user").id)
    .first<{ nonce: string; deadline: number }>();
  if (!p) return fail(403, "No valid pass");
  if (!c.env.PASS_SECRET) return fail(503, "Pass signing unavailable");
  return c.json({
    token: await sign(
      { iss: "smartpark-gate", jti: p.nonce, sub: id, exp: p.deadline },
      c.env.PASS_SECRET,
      "HS256",
    ),
  });
});
app.use("/staff/*", async (c, next) => {
  if (!roleStaff(c.get("user").role)) return fail(403, "Staff only");
  await next();
});
app.post("/staff/scan", limit, async (c) => {
  const { token, enter } = z
    .object({ token: z.string().max(1024), enter: z.boolean() })
    .parse(await c.req.json());
  const p = await verify(token, c.env.PASS_SECRET, "HS256").catch(() => null);
  if (
    p?.iss !== "smartpark-gate" ||
    typeof p.sub !== "string" ||
    typeof p.jti !== "string" ||
    !p.exp
  )
    return fail(403, "Invalid or expired pass");
  const db = c.env.DB,
    u = c.get("user");
  const r = await db
    .prepare(
      "SELECT r.id,r.user_id,r.zone,r.slot,r.start,r.finish FROM parking_passes JOIN reservations r ON booking=r.id JOIN users u ON u.id=r.user_id WHERE booking=? AND nonce=? AND used IS NULL AND r.status='approved' AND r.deadline>unixepoch() AND u.active=1",
    )
    .bind(p.sub, p.jti)
    .first<{ id: string; user_id: number; start: number }>();
  if (!r) return fail(409, "Pass cancelled or already used");
  const profile = await readProfile(c.env, r.user_id, u, true);
  if (!profile || "status" in profile) return fail(409, "Verification expired");
  if (enter) {
    if (r.start > now()) return fail(409, "Entry window not open");
    await db.batch([
      db
        .prepare(
          "UPDATE parking_passes SET used=unixepoch() WHERE booking=? AND nonce=?",
        )
        .bind(p.sub, p.jti),
      db
        .prepare("UPDATE check_in_out SET officer=? WHERE booking=?")
        .bind(u.id, p.sub),
      audit(db, u.id, "gate.entry", p.sub),
    ]);
  }
  const { user_id, ...details } = r;
  return c.json({ ...details, profile, entered: enter });
});
app.get("/staff/assignment/:id", async (c) => {
  const u = c.get("user");
  const r = await c.env.DB.prepare(
    "SELECT user_id FROM reservations WHERE id=? AND profile_revision=(SELECT revision FROM identity_verifications WHERE user_id=reservations.user_id AND status='approved' AND expires>unixepoch()) AND (status IN ('inside','leaving') OR ?='admin')",
  )
    .bind(key.parse(c.req.param("id")), u.role)
    .first<{ user_id: number }>();
  if (!r) return fail(404, "No current assignment");
  return c.json(await readProfile(c.env, r.user_id, u, u.role !== "admin"));
});
app.post("/staff/action", async (c) => {
  const { id, action } = z
    .object({ id: key, action: z.enum(["confirm", "mismatch", "checkout"]) })
    .parse(await c.req.json());
  const db = c.env.DB,
    u = c.get("user");
  const q =
    action === "confirm"
      ? "UPDATE check_in_out SET confirmed=unixepoch() WHERE exit IS NULL AND booking=?"
      : action === "mismatch"
        ? "INSERT INTO incidents(zone,slot,reason) SELECT zone,slot,'Vehicle mismatch' FROM reservations WHERE status='inside' AND id=?"
        : "UPDATE reservations SET status='leaving' WHERE status='inside' AND id=?";
  const [r] = await db.batch([
    db.prepare(q).bind(id),
    ...(action === "checkout"
      ? [
          db
            .prepare(
              "UPDATE check_in_out SET exit=unixepoch(),departure_count=(SELECT measured FROM parking_zones z JOIN reservations r ON r.zone=z.id WHERE r.id=?) WHERE booking=? AND exit IS NULL AND changes()=1",
            )
            .bind(id, id),
        ]
      : []),
    audit(db, u.id, "gate." + action, id),
  ]);
  if (!r.meta.changes) return fail(409, "No active check-in");
  return c.json({ ok: true });
});
app.get("/staff/monitor", async (c) => {
  const [cameras, incidents, violations] = await c.env.DB.batch(
    [
      "SELECT id,name,zone,source,enabled,last_seen FROM cameras",
      "SELECT * FROM incidents WHERE resolved IS NULL ORDER BY ts DESC LIMIT 100",
      "SELECT * FROM violations WHERE resolved IS NULL ORDER BY ts DESC LIMIT 100",
    ].map((s) => c.env.DB.prepare(s)),
  );
  return c.json({
    cameras: cameras.results,
    incidents: incidents.results,
    violations: violations.results,
  });
});
app.post("/staff/correct", async (c) => {
  const b = z
    .object({
      zone,
      slot: zone.optional(),
      status: z.enum(["occupied", "available", "unknown"]).optional(),
      count: int.optional(),
      reason: z.enum([
        "Manual count",
        "Camera failure",
        "Emergency obstruction",
      ]),
    })
    .parse(await c.req.json());
  const db = c.env.DB,
    t = now();
  if (b.reason === "Camera failure") {
    b.status = "unknown";
    b.count = undefined;
  }
  if (b.reason === "Manual count" && !b.slot && b.count === undefined)
    return fail(400, "Count required");
  const q =
    b.reason === "Emergency obstruction"
      ? db
          .prepare("INSERT INTO incidents(zone,reason) VALUES(?,?)")
          .bind(b.zone, b.reason)
      : b.slot && b.status
        ? db
            .prepare(
              "UPDATE parking_slots SET updated=?,status=?,confidence=NULL,detected=NULL WHERE id=? AND zone=?",
            )
            .bind(t, b.status, b.slot, b.zone)
        : db
            .prepare(
              "UPDATE parking_zones SET measured=?,seen=? WHERE id=? AND capacity>0 AND capacity>=?",
            )
            .bind(
              b.count ?? null,
              b.count === undefined ? null : t,
              b.zone,
              b.count ?? 0,
            );
  const [r] = await db.batch([
    q,
    audit(db, c.get("user").id, "correct." + b.reason, b.slot || b.zone),
  ]);
  if (!r.meta.changes) return fail(409, "Check slot or capacity");
  return c.json({ ok: true });
});
app.post("/staff/resolve", async (c) => {
  const b = z
    .object({ id: int, type: z.enum(["incidents", "violations"]) })
    .parse(await c.req.json());
  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE " + b.type + " SET resolved=unixepoch() WHERE id=?",
    ).bind(b.id),
    audit(c.env.DB, c.get("user").id, "resolve." + b.type, b.id),
  ]);
  return c.json({ ok: true });
});
app.get("/config", async (c) => {
  const { opens, closes, grace, poll } = await getSettings(c.env.DB);
  return c.json({
    opens,
    closes,
    grace,
    poll,
    gates: (await c.env.DB.prepare("SELECT * FROM entrances").all()).results,
  });
});
app.post("/config", admin, async (c) => {
  const b = z
    .object({
      opens: int.max(23),
      closes: int.max(24),
      grace: int.min(1).max(120),
      poll: int.min(5).max(120),
    })
    .parse(await c.req.json());
  if (b.opens >= b.closes) return fail(400, "Invalid campus hours");
  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE system_settings SET opens=?,closes=?,grace=?,poll=?",
    ).bind(b.opens, b.closes, b.grace, b.poll),
    audit(c.env.DB, c.get("user").id, "campus.config", 1),
  ]);
  return c.json({ ok: true });
});
app.post("/entrances", admin, async (c) => {
  const b = z
    .object({
      id: z.string().regex(/^[a-z0-9-]{1,18}$/),
      name: z.string().trim().min(2).max(50),
      x: int.max(5000),
      y: int.max(5000),
    })
    .parse(await c.req.json());
  await c.env.DB.prepare(
    "INSERT INTO entrances VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,x=excluded.x,y=excluded.y",
  )
    .bind(b.id, b.name, b.x, b.y)
    .run();
  return c.json({ ok: true });
});
app.post("/zone", admin, async (c) => {
  const b = z
    .object({
      zone,
      audience: z.enum(["all", "student", "faculty", "guest"]),
      emergency: int.max(1),
      surveyed: int.max(1),
      capacity: int.max(5000),
      region: polygon,
    })
    .parse(await c.req.json());
  const db = c.env.DB;
  const row = await db
    .prepare(
      "UPDATE parking_zones SET audience=?,capacity=?,emergency=?,surveyed=?,region=?,measured=NULL,seen=NULL WHERE id=? AND (SELECT lease FROM system_settings)<unixepoch() AND NOT EXISTS(SELECT 1 FROM open_bookings WHERE zone=?) AND (?=0 OR NOT EXISTS(SELECT 1 FROM parking_slots WHERE zone=?))",
    )
    .bind(
      b.audience,
      b.capacity,
      b.emergency,
      b.surveyed,
      JSON.stringify(b.region),
      b.zone,
      b.zone,
      b.capacity,
      b.zone,
    )
    .run();
  if (!row.meta.changes)
    return fail(
      409,
      "Use an empty zone for unmarked capacity and finish bookings first",
    );
  return c.json({ ok: true });
});
app.post("/survey", admin, async (c) => {
  const b = z
    .object({ zone, manual: int.max(5000), latency: int, display: int })
    .parse(await c.req.json());
  const db = c.env.DB;
  await db
    .prepare(
      `INSERT INTO survey(zone,observed,manual,automatic,source,latency,display) SELECT z.id,unixepoch(),?,CASE WHEN capacity>0 THEN CASE WHEN seen>=unixepoch()-max(90,interval*3) THEN measured END
        WHEN NOT EXISTS(SELECT 1 FROM parking_slots WHERE zone=z.id AND restricted=0 AND (status='unknown' OR updated IS NULL OR updated<unixepoch()-max(90,interval*3))) THEN (SELECT occupied FROM zone_counts WHERE zone=z.id) END,mode,?,? FROM parking_zones z,system_settings WHERE z.id=?`,
    )
    .bind(b.manual, b.latency, b.display, b.zone)
    .run();
  return c.json({ ok: true });
});
app.get("/report", admin, async (c) => {
  const [survey, peak, auditLog] = await c.env.DB.batch(
    [
      "SELECT * FROM survey ORDER BY observed DESC LIMIT 100",
      "SELECT zone,mode,strftime('%H',ts,'unixepoch','+330 minutes') hour,round(avg(occupied),1) mean FROM parking_history GROUP BY zone,mode,hour ORDER BY mean DESC LIMIT 20",
      "SELECT * FROM audit_logs ORDER BY id DESC LIMIT 50",
    ].map((s) => c.env.DB.prepare(s)),
  );
  return c.json({
    survey: survey.results,
    peak: peak.results,
    audit: auditLog.results,
  });
});
app.post("/key", admin, async (c) => {
  const id = zone.parse((await c.req.json<{ zone: string }>()).zone);
  const token = crypto.randomUUID() + crypto.randomUUID();
  await c.env.DB.batch([
    c.env.DB.prepare(
      "INSERT INTO agent_keys VALUES(?,?) ON CONFLICT(zone) DO UPDATE SET digest=excluded.digest",
    ).bind(id, await digest(token)),
    audit(c.env.DB, c.get("user").id, "camera.rotate", id),
  ]);
  return c.json({ token });
});
export const agent: Handler<Env> = async (c) => {
  const token = c.req
    .header("Authorization")
    ?.match(/^Bearer ([\w-]{72})$/)?.[1];
  if (!token) return fail(401, "Agent authentication required");
  const id = await c.env.DB.prepare(
    "SELECT zone FROM agent_keys WHERE digest=?",
  )
    .bind(await digest(token))
    .first<string>("zone");
  if (!id) return fail(403, "Camera key invalid");
  if (Number(c.req.header("Content-Length") || 0) > 4400000)
    return fail(400, "Frames too large");
  return runDetection(c, id);
};
export default app;
