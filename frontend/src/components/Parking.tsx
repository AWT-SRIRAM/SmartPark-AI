import { useState } from "react";
import {
  CarFront,
  Bike,
  MapPin,
  Navigation,
  ArrowRight,
  LockKeyhole,
} from "lucide-react";
import type { Data, Sample } from "../hooks/useFeed";
import { lazy } from "react";
export const Trend = lazy(() => import("./Trend"));
export function Lot({ data }: { data: Data }) {
  const [selected, pick] = useState("");
  const current = data.slots.find((s) => s.id === selected);
  const rec = data.recommendation;
  return (
    <>
      <section className="panel lot">
        <div className="flex flex-wrap justify-between gap-2">
          <h2>Parking map</h2>
          <div className="legend">
            {["available", "occupied", "restricted", "unknown"].map((s) => (
              <span key={s}>
                <i className={s} />
                {s}
              </span>
            ))}
          </div>
        </div>
        {data.zones.map((z) => {
          const slots = data.slots.filter((s) => s.zone === z.id);
          if (!slots.length) return null;
          return (
            <div key={z.id} className="zone">
              <h3>
                <MapPin size={16} /> {z.id} · {z.name}
                <small className="ml-auto">
                  {
                    slots.filter(
                      (s) => !s.restricted && s.status === "available",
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
                              (s.restricted ? "restricted" : s.status) +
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
            {current.restricted ? "Restricted · " : ""}
            {current.stale ? "Stale or unseen" : current.status}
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
