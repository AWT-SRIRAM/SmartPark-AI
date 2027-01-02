import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { PsgcasMap } from "./PsgcasMap";
import {
  CarFront,
  Bike,
  MapPin,
  Navigation,
  ArrowRight,
  LockKeyhole,
} from "lucide-react";
import type { Data, Sample } from "../hooks/useFeed";
import { lazy, Suspense } from "react";

// Keep the dashboard usable even if a phone loses connectivity mid-download.
const Chart = lazy(() =>
  import("./Trend").catch(() => ({ default: CompactTrend })),
);
function CompactTrend({ history }: { history: Sample[] }) {
  const totals = new Map<number, number>();
  for (const row of history)
    totals.set(row.ts, (totals.get(row.ts) ?? 0) + row.occupied);
  const items = [...totals].slice(0, 24).reverse();
  const peak = Math.max(1, ...items.map(([, n]) => n));
  return (
    <section className="panel">
      <h2>Occupancy trend</h2>
      {items.length ? (
        <>
          <p>Occupied spaces · Last {items.length} readings</p>
          <div
            className="flex h-32 items-end gap-1 mt-3"
            aria-label="Occupied spaces over time"
          >
            {items.map(([time, n]) => (
              <span
                key={time}
                className="flex-1 rounded-t bg-blue-500"
                title={new Date(time * 1000).toLocaleTimeString() + " · " + n}
                style={{ height: Math.max(1, (n * 100) / peak) + "%" }}
              />
            ))}
          </div>
          <small>
            Latest {items.at(-1)?.[1]} · Peak{" "}
            {Math.max(...items.map(([, n]) => n))}
          </small>
        </>
      ) : (
        <p>Waiting for readings</p>
      )}
    </section>
  );
}
export function Trend({ history }: { history: Sample[] }) {
  return (
    <Suspense fallback={<CompactTrend history={history} />}>
      <Chart history={history} />
    </Suspense>
  );
}
function ConfirmDialog({
  title,
  detail,
  confirmLabel,
  busy = false,
  error = "",
  secondaryLabel,
  onSecondary,
  onCancel,
  onConfirm,
}: {
  title: string;
  detail: string;
  confirmLabel: string;
  busy?: boolean;
  error?: string;
  secondaryLabel?: string;
  onSecondary?: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reserve-dialog-title"
        className="panel stack w-full max-w-md shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="reserve-dialog-title" style={{ fontSize: 19 }}>
          {title}
        </h3>
        <p>{detail}</p>
        {error && (
          <p role="alert" style={{ color: "#dc2626", fontWeight: 600 }}>
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button
            type="button"
            className="secondary"
            style={{ width: "auto", padding: "10px 14px" }}
            onClick={onCancel}
          >
            Cancel
          </button>
          {secondaryLabel && onSecondary && (
            <button
              type="button"
              className="secondary"
              style={{ width: "auto", padding: "10px 14px" }}
              onClick={onSecondary}
            >
              {secondaryLabel}
            </button>
          )}
          <button
            type="button"
            className="primary"
            disabled={busy}
            style={{ width: "auto", padding: "10px 16px" }}
            onClick={onConfirm}
          >
            {busy ? "Reserving…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
export function Lot({
  data,
  admin,
  userRole,
}: {
  data: Data;
  admin: boolean;
  userRole?: string;
}) {
  const nav = useNavigate();
  const [selected, pick] = useState("");
  const [pending, setPending] = useState<{
    slot: string;
    zone: string;
    zoneName: string;
    vehicle: string;
  } | null>(null);
  const current = data.slots.find((s) => s.id === selected);
  const rec = data.recommendation;
  const driver = userRole && !["admin", "security"].includes(userRole);
  return (
    <>
      <section className="panel lot">
        <div className="flex flex-wrap justify-between gap-2">
          <h2>Parking map</h2>
          <div className="legend">
            {["available", "occupied", "reserved", "restricted", "unknown"].map(
              (s) => (
                <span key={s}>
                  <i className={s} />
                  {s}
                </span>
              ),
            )}
          </div>
        </div>
        <PsgcasMap data={data} />
        {data.zones.map((z) => {
          const slots = data.slots.filter((s) => s.zone === z.id);
          if (z.capacity)
            return (
              <div className="notice mt-4" id={"zone-" + z.id} key={z.id}>
                {z.id} · {z.name} ·{" "}
                {z.emergency
                  ? "Emergency access"
                  : !z.seen ||
                      data.ts - z.seen > Math.max(90, data.interval * 3)
                    ? "Unknown"
                    : z.measured + " detected / " + z.capacity + " places"}{" "}
                · {z.audience}
                {z.overflow_to ? " · → " + z.overflow_to : ""}
              </div>
            );
          if (!slots.length) return null;
          return (
            <div key={z.id} id={"zone-" + z.id} className="zone">
              <h3>
                <MapPin size={16} /> {z.id} · {z.name}
                {z.overflow_to ? ` · → ${z.overflow_to}` : ""}
                <small className="ml-auto">
                  {
                    slots.filter(
                      (s) =>
                        !s.restricted &&
                        !s.reserved &&
                        s.status === "available",
                    ).length
                  }{" "}
                  free
                </small>
              </h3>
              <div className="asphalt">
                {Array.from({ length: Math.ceil(slots.length / 8) }, (_, i) => (
                  <div key={i}>
                    {i > 0 && (
                      <div className="lane">
                        <ArrowRight size={17} />
                        <span />
                        <ArrowRight size={17} />
                      </div>
                    )}
                    <div className="bays">
                      {slots.slice(i * 8, i * 8 + 8).map((s) => {
                        const Icon = s.restricted
                          ? LockKeyhole
                          : s.vehicle === "two"
                            ? Bike
                            : CarFront;
                        return (
                          <button
                            key={s.id}
                            aria-pressed={selected === s.id}
                            title={
                              s.id +
                              " " +
                              (s.restricted ? "restricted " : "") +
                              s.status
                            }
                            onClick={() => {
                              pick(s.id);
                              if (
                                driver &&
                                !s.restricted &&
                                !s.reserved &&
                                !s.stale &&
                                s.status === "available" &&
                                (z.audience === "all" || z.audience === userRole)
                              ) {
                                setPending({
                                  slot: s.id,
                                  zone: z.id,
                                  zoneName: z.name,
                                  vehicle: s.vehicle,
                                });
                              }
                            }}
                            className={
                              "bay " +
                              (s.restricted
                                ? "restricted"
                                : s.reserved && s.status === "available"
                                  ? "reserved"
                                  : s.status) +
                              (rec?.id === s.id ? " best" : "")
                            }
                          >
                            <Icon />
                            <b>{s.id}</b>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {!data.slots.length && <p>No spaces match your filters.</p>}
        {current && (
          <p className="mt-3" role="status">
            {current.id} · {current.vehicle}-wheeler ·{" "}
            {current.restricted
              ? "Restricted · "
              : current.reserved
                ? "Reserved · "
                : ""}
            {current.stale ? "Stale or unseen" : current.status}
            {driver &&
              data.zones.find((z) => z.id === current.zone)?.audience ===
                "faculty" &&
              userRole !== "faculty" &&
              " · Faculty-only zone"}
            {admin && (
              <a href={"#/bookings?bay=" + encodeURIComponent(current.id)}>
                {" "}
                · View assignments
              </a>
            )}
          </p>
        )}
      </section>
      {pending && (
        <ConfirmDialog
          title={`Reserve ${pending.slot}?`}
          detail={`${pending.zone} · ${pending.zoneName} · ${pending.vehicle}-wheeler`}
          confirmLabel="Continue to reserve"
          onCancel={() => setPending(null)}
          onConfirm={() => {
            const target = `/reserve?zone=${encodeURIComponent(pending.zone)}&slot=${encodeURIComponent(pending.slot)}`;
            setPending(null);
            nav(target);
          }}
        />
      )}
    </>
  );
}
export function Suggestion({
  data,
  userRole,
  msg,
  refresh,
}: {
  data: Data;
  userRole?: string;
  msg?: (s: string) => void;
  refresh?: () => void;
}) {
  const nav = useNavigate();
  const r = data.recommendation;
  const driver = userRole && !["admin", "security"].includes(userRole);
  const defaultHours = userRole === "guest" ? 1 : 8;
  const [snapshot, setSnapshot] = useState<{
    id: string;
    zone: string;
    zoneName: string;
    distance: number;
    vehicle: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const lastTapRef = useRef(0);
  const zoneObj = r ? data.zones.find((z) => z.id === r.zone) : undefined;
  const slotObj = r ? data.slots.find((s) => s.id === r.id) : undefined;

  const openConfirm = () => {
    if (!r || !driver) return;
    setErr("");
    setSnapshot({
      id: r.id,
      zone: r.zone,
      zoneName: zoneObj?.name ?? r.zone,
      distance: r.distance,
      vehicle: slotObj?.vehicle || "four",
    });
  };

  const confirmBooking = async () => {
    if (!snapshot) return;
    setBusy(true);
    setErr("");
    try {
      const step = 300;
      const start = Math.ceil((Date.now() / 1000 + 900) / step) * step;
      const finish = start + defaultHours * 3600;
      await api.post("/api/campus/reserve", {
        zone: snapshot.zone,
        slot: snapshot.id,
        kind: snapshot.vehicle,
        start,
        finish,
      });
      const bookedId = snapshot.id;
      setSnapshot(null);
      msg?.(`Reserved ${bookedId}`);
      refresh?.();
      nav("/bookings");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section
        className="suggest"
        style={r && driver ? { cursor: "pointer", userSelect: "none" } : undefined}
        title={r && driver ? "Double-tap to reserve" : undefined}
        onDoubleClick={openConfirm}
        onPointerUp={(e) => {
          if (e.pointerType !== "touch" || !r || !driver) return;
          const nowMs = Date.now();
          if (nowMs - lastTapRef.current < 350) {
            lastTapRef.current = 0;
            openConfirm();
          } else {
            lastTapRef.current = nowMs;
          }
        }}
      >
        <h3>
          <Navigation size={17} /> Nearest space
        </h3>
        <strong>{r ? r.id : "None free"}</strong>
        <p>
          {r
            ? `${zoneObj?.name ?? r.zone} · ~${r.distance} m from gate`
            : "Try another zone or vehicle type."}
        </p>
        {r && driver && (
          <small
            className="mt-1 inline-block font-semibold"
            style={{ color: "#a7f3d0" }}
          >
            Double-tap to reserve
          </small>
        )}
      </section>
      {snapshot && (
        <ConfirmDialog
          title={`Confirm ${snapshot.id}?`}
          detail={`${snapshot.zone} · ${snapshot.zoneName} · ~${snapshot.distance} m · ${defaultHours} ${defaultHours === 1 ? "hr" : "hrs"}`}
          confirmLabel="Confirm reserve"
          busy={busy}
          error={err}
          secondaryLabel="Edit times"
          onSecondary={() => {
            const target = `/reserve?zone=${encodeURIComponent(snapshot.zone)}&slot=${encodeURIComponent(snapshot.id)}`;
            setSnapshot(null);
            nav(target);
          }}
          onCancel={() => {
            setSnapshot(null);
            setErr("");
          }}
          onConfirm={confirmBooking}
        />
      )}
    </>
  );
}
