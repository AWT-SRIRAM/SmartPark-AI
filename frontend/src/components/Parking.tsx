import { useState } from "react";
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
export function Lot({ data, admin }: { data: Data; admin: boolean }) {
  const [selected, pick] = useState("");
  const current = data.slots.find((s) => s.id === selected);
  const rec = data.recommendation;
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
                            onClick={() => pick(s.id)}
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
                ? "Reserved · physical state "
                : ""}
            {current.stale ? "Stale or unseen" : current.status}
            {admin && (
              <a href={"#/bookings?bay=" + encodeURIComponent(current.id)}>
                {" "}
                · View assignments
              </a>
            )}
          </p>
        )}
      </section>
    </>
  );
}
export function Suggestion({ data }: { data: Data }) {
  const r = data.recommendation;
  return (
    <section className="suggest">
      <h3>
        <Navigation size={17} /> Nearest space
      </h3>
      <strong>{r ? r.id : "None free"}</strong>
      <p>
        {r
          ? data.zones.find((z) => z.id === r.zone)?.name +
            " · ~" +
            r.distance +
            " m from gate"
          : "Try another zone or vehicle type."}
      </p>
      <small>Guidance only. No space is reserved.</small>
    </section>
  );
}
