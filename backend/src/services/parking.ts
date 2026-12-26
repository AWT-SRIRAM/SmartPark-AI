export type Mode = "simulation" | "video" | "webcam";
export type Settings = {
  mode: Mode;
  interval: number;
  demand: number;
  threshold: number;
  tick: number;
  lease: number;
};
export type Slot = {
  id: string;
  zone: string;
  vehicle: string;
  restricted: number;
  reserved?: number;
  polygon: string;
  status: string;
  updated: number | null;
  detected: string | null;
  confidence: number | null;
};
export type Zone = { id: string; name: string; x: number; y: number };
export const now = () => Math.floor(Date.now() / 1000);
export function fresh(row: Slot, ts: number, ttl: number) {
  const stale = !row.updated || ts - row.updated > ttl;
  return {
    ...row,
    polygon: JSON.parse(row.polygon),
    stale,
    status: stale ? "unknown" : row.status,
    detected: stale ? null : row.detected,
    confidence: stale ? null : row.confidence,
  };
}
export function summary(slots: Slot[]) {
  const count = (s: string) =>
    slots.filter((a) => !a.restricted && a.status === s).length;
  const occupied = count("occupied"),
    available = count("available"),
    unknown = count("unknown");
  const total = slots.length;
  const reserved = slots.filter(
    (s) => !s.restricted && s.reserved && s.status === "available",
  ).length;
  return {
    total,
    occupied,
    available: available - reserved,
    reserved,
    unknown,
    restricted: total - occupied - available - unknown,
    utilization:
      occupied + available
        ? Math.round((100 * occupied) / (occupied + available))
        : null,
  };
}
export function recommend(
  slots: ReturnType<typeof fresh>[],
  zones: Zone[],
  vehicle: string,
  entrance: string,
  gate?: { x: number; y: number },
) {
  const [x, y] = gate
    ? [gate.x, gate.y]
    : entrance === "north"
      ? [150, 0]
      : entrance === "east"
        ? [300, 120]
        : [0, 110];
  return (
    slots
      .filter(
        (s) =>
          s.vehicle === vehicle &&
          !s.stale &&
          !s.restricted &&
          s.status === "available",
      )
      .map((s) => {
        const z = zones.find((z) => z.id === s.zone)!;
        const [u, v] = s.polygon[0];
        return {
          id: s.id,
          zone: s.zone,
          distance: Math.round(Math.hypot(z.x + u * 40 - x, z.y + v * 20 - y)),
        };
      })
      .sort((a, b) => a.distance - b.distance)[0] ?? null
  );
}
export async function simulate(db: D1Database, cfg: Settings, force = false) {
  const t = now();
  if (cfg.mode !== "simulation" || (!force && t - cfg.tick < 30)) return;
  // The first statement acquires this tick. changes() scopes the update to its winner.
  await db.batch([
    db
      .prepare(
        "UPDATE system_settings SET tick=? WHERE mode='simulation' AND tick=? AND tick<?",
      )
      .bind(t, cfg.tick, t),
    db
      .prepare(
        "UPDATE parking_slots SET status=CASE WHEN abs(random()%100)<? THEN 'occupied' ELSE 'available' END,updated=?,confidence=NULL,detected=NULL WHERE changes()=1",
      )
      .bind(cfg.demand, t),
    db
      .prepare(
        "INSERT INTO parking_history(zone,ts,available,occupied,unknown,mode) SELECT zone,?,available,occupied,unknown,'simulation' FROM zone_counts WHERE changes()>0",
      )
      .bind(t),
    db
      .prepare(
        "INSERT OR IGNORE INTO violations(slot,ts,mode) SELECT id,?,'simulation' FROM parking_slots WHERE restricted=1 AND status='occupied' AND updated=?",
      )
      .bind(t, t),
    db
      .prepare(
        "UPDATE parking_zones SET measured=round(capacity*min(100,max(0,?+random()%6))/100.0),seen=? WHERE capacity>0 AND (SELECT mode FROM system_settings)='simulation'",
      )
      .bind(cfg.demand, t),
    db
      .prepare(
        "INSERT INTO parking_history(zone,ts,available,occupied,unknown,mode) SELECT id,?,capacity-measured,measured,0,'simulation' FROM parking_zones WHERE capacity>0 AND seen=?",
      )
      .bind(t, t),
    db
      .prepare("DELETE FROM parking_history WHERE ts<? AND ?%60<30")
      .bind(t - 604800, t),
  ]);
}
