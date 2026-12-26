import { fail, type Env, type User } from "../middleware/auth";
import { now } from "./parking";
import { z } from "zod";
type Bindings = Env["Bindings"];
const encoder = new TextEncoder();
const raw = (v: string) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0));
const enc = (v: Uint8Array) => btoa(String.fromCharCode(...v));
export async function digest(s: string) {
  return enc(
    new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(s))),
  );
}
async function vault(env: Bindings, id: number) {
  if (!env.PROFILE_KEY || raw(env.PROFILE_KEY).length !== 32)
    return fail(503, "Profile encryption key missing");
  const key = await crypto.subtle.importKey(
    "raw",
    raw(env.PROFILE_KEY),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  return {
    async seal(label: string, value: string) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      return (
        enc(iv) +
        "." +
        enc(
          new Uint8Array(
            await crypto.subtle.encrypt(
              {
                name: "AES-GCM",
                iv,
                additionalData: encoder.encode(id + ":" + label),
              },
              key,
              encoder.encode(value),
            ),
          ),
        )
      );
    },
    async open(label: string, value: string) {
      const [iv, payload] = value.split(".");
      return new TextDecoder().decode(
        await crypto.subtle.decrypt(
          {
            name: "AES-GCM",
            iv: raw(iv),
            additionalData: encoder.encode(id + ":" + label),
          },
          key,
          raw(payload),
        ),
      );
    },
  };
}
const demo = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^DEMO-[A-Z0-9-]{2,30}$/, "Use a fictional DEMO- reference");
const text = z.string().trim().min(2).max(80);
const schema = z
  .object({
    department: text,
    detail: text,
    identity: demo,
    plate: demo,
    phone: z
      .string()
      .regex(/^000[0-9]{7}$/, "Use 10 fictional digits starting 000"),
    licence: z.union([demo, z.literal("")]),
    document: z.enum([
      "Demo college card",
      "Demo faculty card",
      "Demo guest ID",
    ]),
    kind: z.enum(["two", "four"]),
    cycle: z.boolean(),
    arrival: z.number().int().optional(),
    departure: z.number().int().optional(),
    consent: z.literal(true),
  })
  .strict();
const tables = {
  student: "student_profiles",
  faculty: "faculty_profiles",
  guest: "guest_profiles",
};
export const audit = (
  db: D1Database,
  actor: number,
  action: string,
  key: string | number,
) =>
  db
    .prepare("INSERT INTO audit_logs(actor,action,subject) VALUES(?,?,?)")
    .bind(actor, action, String(key));
export async function submit(env: Bindings, u: User, body: unknown) {
  if (u.role === "admin" || u.role === "security")
    return fail(403, "Driver accounts only");
  const b = schema.parse(body),
    id = u.id,
    t = now(),
    db = env.DB,
    box = await vault(env, id);
  const guest = u.role === "guest";
  if ((!b.cycle || b.kind !== "two") && !b.licence)
    return fail(400, "Demo driving licence required");
  if (
    b.document !==
    {
      student: "Demo college card",
      faculty: "Demo faculty card",
      guest: "Demo guest ID",
    }[u.role]
  )
    return fail(400, "Choose the matching document");
  if (
    guest &&
    (!b.arrival || !b.departure || b.departure <= t || b.arrival >= b.departure)
  )
    return fail(400, "Check visit window");
  const table = tables[u.role];
  const profile = await box.seal(
    "profile",
    JSON.stringify({
      name: u.name,
      identity: b.identity,
      department: b.department,
      detail: b.detail,
      cycle: b.cycle,
    }),
  );
  await db.batch([
    db
      .prepare(
        "INSERT INTO identity_verifications(user_id,status,revision,contact,document,submitted,expires) VALUES(?,'pending',?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET status='resubmitted',revision=excluded.revision,contact=excluded.contact,document=excluded.document,submitted=excluded.submitted,expires=excluded.expires,note=NULL,reviewer=NULL",
      )
      .bind(
        id,
        crypto.randomUUID(),
        await box.seal("contact", b.phone),
        await box.seal("document", b.document),
        t,
        t + 90 * 86400,
      ),
    db
      .prepare(
        "INSERT INTO " +
          table +
          "(user_id,details) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET details=excluded.details",
      )
      .bind(id, profile),
    ...(guest
      ? [
          db
            .prepare(
              "UPDATE guest_profiles SET arrival=?,departure=? WHERE user_id=?",
            )
            .bind(b.arrival, b.departure, id),
        ]
      : []),
    db
      .prepare(
        "INSERT INTO driving_licenses VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET details=excluded.details",
      )
      .bind(id, await box.seal("licence", b.licence)),
    db
      .prepare(
        "INSERT INTO vehicles VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET fingerprint=excluded.fingerprint,details=excluded.details,kind=excluded.kind",
      )
      .bind(
        id,
        await digest(env.PROFILE_KEY + ":vehicle:" + b.plate),
        await box.seal("plate", b.plate),
        b.kind,
      ),
    db.prepare("UPDATE users SET vehicle=? WHERE id=?").bind(b.kind, id),
    audit(db, id, "identity.submitted", id),
  ]);
}
export async function readProfile(
  env: Bindings,
  id: number,
  viewer: User,
  limited = false,
) {
  if (!limited && viewer.role !== "admin" && id !== viewer.id)
    return fail(403, "Private profile");
  if (limited && !["admin", "security"].includes(viewer.role))
    return fail(403, "Staff only");
  const db = env.DB;
  const row = await db
    .prepare(
      `SELECT i.status,i.revision,i.note,i.expires,coalesce(u.campus_role,u.role) role,coalesce(s.details,f.details,g.details) profile,g.arrival,g.departure,v.details plate,v.kind ${limited ? "" : ",i.contact,i.document,l.details licence"}
 FROM identity_verifications i JOIN users u ON u.id=i.user_id LEFT JOIN vehicles v ON v.user_id=u.id LEFT JOIN driving_licenses l ON l.user_id=u.id LEFT JOIN student_profiles s ON s.user_id=u.id LEFT JOIN faculty_profiles f ON f.user_id=u.id LEFT JOIN guest_profiles g ON g.user_id=u.id WHERE i.user_id=?`,
    )
    .bind(id)
    .first<Record<string, string>>();
  if (!row) return null;
  if (Number(row.expires) <= now()) return { status: "expired" };
  const box = await vault(env, id),
    p = JSON.parse(await box.open("profile", row.profile));
  const basic = {
    name: p.name,
    identity: limited && row.role !== "student" ? undefined : p.identity,
    role: row.role,
    kind: row.kind,
    plate: await box.open("plate", row.plate),
  };
  await audit(
    db,
    viewer.id,
    limited ? "gate.lookup" : "identity.read",
    id,
  ).run();
  if (limited) return basic;
  return {
    ...p,
    ...basic,
    status: row.status,
    revision: row.revision,
    note: row.note,
    arrival: row.arrival,
    departure: row.departure,
    phone: await box.open("contact", row.contact),
    document: await box.open("document", row.document),
    licence: await box.open("licence", row.licence),
  };
}
export async function housekeep(db: D1Database) {
  const t = now();
  await db.batch([
    db
      .prepare(
        "UPDATE reservations SET status='expired' WHERE status IN ('approved','pending') AND deadline<=?",
      )
      .bind(t),
    db
      .prepare(
        "UPDATE reservations SET reminded=1 WHERE reminded=0 AND status IN ('inside','approved') AND finish BETWEEN ? AND ?",
      )
      .bind(t, t + 900),
  ]);
  if (
    await db
      .prepare(
        "SELECT 1 FROM identity_verifications WHERE expires<=? AND status!='expired' LIMIT 1",
      )
      .bind(t)
      .first()
  ) {
    await db.batch(
      [...Object.values(tables), "driving_licenses", "vehicles"]
        .map((table) =>
          db
            .prepare(
              "DELETE FROM " +
                table +
                " WHERE user_id IN (SELECT user_id FROM identity_verifications WHERE expires<=?)",
            )
            .bind(t),
        )
        .concat([
          db
            .prepare(
              "UPDATE identity_verifications SET contact=NULL,document=NULL,status='expired',note=NULL WHERE expires<=?",
            )
            .bind(t),
        ]),
    );
  }
}
