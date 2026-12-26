import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api/client";
import type { Data } from "../hooks/useFeed";
import { Entrance } from "./CampusPortal";
type Props = {
  data: Data;
  msg: (s: string) => void;
  refresh: () => void;
  admin: boolean;
};
type Alert = {
  id: number;
  zone: string;
  slot: string;
  reason: string;
  ts: number;
};
type Monitor = {
  cameras: {
    id: number;
    name: string;
    source: string;
    zone: string;
    enabled: number;
    last_seen: number;
  }[];
  violations: Alert[];
  incidents: Alert[];
};
type Config = { grace: number; opens: number; closes: number; poll: number };
type Report = {
  survey: Record<string, string | number>[];
  peak: Record<string, string | number>[];
  audit: Record<string, string | number>[];
};
const base = "/api/campus/";
function Table({ rows }: { rows: Report["survey"] }) {
  if (!rows.length) return <p>No records yet.</p>;
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {Object.keys(rows[0]).map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {Object.entries(row).map(([k, v]) => (
                <td key={k}>
                  {["ts", "observed"].includes(k)
                    ? new Date(Number(v) * 1000).toLocaleString()
                    : v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export default function Operations({ data, msg, refresh, admin }: Props) {
  const [monitor, set] = useState<Monitor>(),
    [config, load] = useState<Config>(),
    [report, results] = useState<Report>(),
    [zone, pick] = useState(data.zones[0]?.id || ""),
    [secret, reveal] = useState("");
  const z = data.zones.find((x) => x.id === zone);
  useEffect(() => {
    const fail = (e: Error) => msg(e.message);
    api
      .get(base + "staff/monitor")
      .then((r) => set(r.data))
      .catch(fail);
    if (admin) {
      api
        .get(base + "config")
        .then((r) => load(r.data))
        .catch(fail);
      api
        .get(base + "report")
        .then((r) => results(r.data))
        .catch(fail);
    }
  }, [data.ts, admin]);
  async function send(route: string, body: object) {
    try {
      const r = await api.post(base + route, body);
      if (route === "key") reveal(r.data.token);
      else {
        msg("Saved");
        refresh();
      }
    } catch (e) {
      msg((e as Error).message);
    }
  }
  function save(route: string) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<
        string,
        unknown
      >;
      for (const k of [
        "capacity",
        "surveyed",
        "emergency",
        "opens",
        "closes",
        "grace",
        "poll",
        "manual",
        "latency",
        "display",
        "x",
        "y",
        "count",
      ])
        if (k in f) f[k] = Number(f[k]);
      if ("region" in f)
        try {
          f.region = JSON.parse(String(f.region));
        } catch {
          return msg("Invalid polygon");
        }
      send(route, { ...f, zone });
    };
  }
  const num = (name: string, label: string, value?: number) => (
    <label>
      {label}
      <input name={name} type="number" defaultValue={value} min={0} required />
    </label>
  );
  return (
    <div className="stack">
      <Entrance embedded />
      <section className="panel stack">
        <h2>Camera health</h2>
        {monitor?.cameras.map((c) => (
          <p key={c.id}>
            {c.zone} · {c.name} · {c.source} ·{" "}
            {!c.enabled
              ? "Disabled"
              : data.mode === "simulation"
                ? "Simulation"
                : c.source !== data.mode
                  ? "Inactive"
                  : !c.last_seen ||
                      data.ts - c.last_seen > Math.max(90, data.interval * 3)
                    ? "Offline or stale"
                    : "Recent signal"}
          </p>
        ))}
        <h2>Open alerts</h2>
        {monitor && !monitor.incidents.length && !monitor.violations.length && (
          <p>No unresolved alerts</p>
        )}
        {(["incidents", "violations"] as const).map((type) =>
          monitor?.[type].map((v) => (
            <div className="pagehead" key={type + v.id}>
              <span>
                {v.slot || v.zone} · {v.reason || "Restricted parking"} ·{" "}
                {new Date(v.ts * 1000).toLocaleString()}
              </span>
              <button
                className="secondary"
                onClick={() => send("staff/resolve", { type, id: v.id })}
              >
                Resolve
              </button>
            </div>
          )),
        )}
      </section>
      <label>
        Working zone
        <select
          value={zone}
          onChange={(e) => {
            pick(e.target.value);
            reveal("");
          }}
        >
          {data.zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.id} · {z.name}
            </option>
          ))}
        </select>
      </label>
      {z && (
        <div className="campus-grid" key={zone}>
          <form className="panel stack" onSubmit={save("staff/correct")}>
            <h2>Manual correction</h2>
            {z.capacity ? (
              num("count", "Observed two-wheelers")
            ) : (
              <>
                <label>
                  Bay
                  <select name="slot" required>
                    {data.slots
                      .filter((s) => s.zone === zone)
                      .map((s) => (
                        <option key={s.id}>{s.id}</option>
                      ))}
                  </select>
                </label>
                <label>
                  Physical status
                  <select name="status">
                    <option>unknown</option>
                    <option>available</option>
                    <option>occupied</option>
                  </select>
                </label>
              </>
            )}
            <label>
              Reason
              <select name="reason">
                <option>Manual count</option>
                <option>Camera failure</option>
              </select>
            </label>
            <p>
              Replaced by the next reading. Only report clearance after the
              vehicle has left.
            </p>
            <button className="primary">Record reading</button>
            <button
              type="button"
              className="secondary"
              onClick={() =>
                send("staff/correct", { zone, reason: "Emergency obstruction" })
              }
            >
              Report blocked emergency access
            </button>
          </form>
          {admin && (
            <>
              <form className="panel stack" onSubmit={save("zone")}>
                <h2>Campus zone survey</h2>
                <p>
                  Add a zone in Administration first. For unmarked two-wheelers
                  use an empty zone.
                </p>
                <label>
                  Access
                  <select name="audience" defaultValue={z.audience}>
                    {["all", "student", "faculty", "guest"].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                {num(
                  "capacity",
                  "Unmarked capacity · 0 for numbered bays",
                  z.capacity,
                )}
                <label>
                  Region polygon
                  <textarea name="region" defaultValue={z.region} />
                </label>
                <label>
                  Use
                  <select name="emergency" defaultValue={z.emergency}>
                    <option value="0">Parking</option>
                    <option value="1">Emergency access only</option>
                  </select>
                </label>
                <label>
                  Source
                  <select name="surveyed" defaultValue={z.surveyed}>
                    <option value="0">Demonstration</option>
                    <option value="1">Verified survey</option>
                  </select>
                </label>
                <button className="primary">Save survey</button>
              </form>
              <form className="panel stack" onSubmit={save("survey")}>
                <h2>Pilot observation</h2>
                {num("manual", "Manual occupied count")}
                {num("latency", "Inference time (ms)")}
                {num("display", "Dashboard delay (ms)")}
                <button className="primary">
                  Compare with current reading
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    if (
                      confirm(
                        "Invalidate any previous camera key for this zone?",
                      )
                    )
                      send("key", { zone });
                  }}
                >
                  Issue camera key
                </button>
                {secret && (
                  <>
                    <p>Save privately as CAMERA_KEY. Shown once.</p>
                    <input
                      readOnly
                      type="password"
                      value={secret}
                      onFocus={(e) => e.target.select()}
                    />
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => reveal("")}
                    >
                      Hide
                    </button>
                  </>
                )}
              </form>
            </>
          )}
        </div>
      )}
      {admin && config && (
        <div className="campus-grid">
          <form className="panel stack" onSubmit={save("config")}>
            <h2>Campus schedule</h2>
            {num("opens", "Opening hour (IST)", config.opens)}
            {num("closes", "Closing hour (IST)", config.closes)}
            {num("grace", "Entry grace (minutes)", config.grace)}
            {num("poll", "Refresh interval (seconds)", config.poll)}
            <button className="primary">Update schedule</button>
          </form>
          <form className="panel stack" onSubmit={save("entrances")}>
            <h2>Entrance coordinates</h2>
            <p>
              {data.gates
                .map((g) => g.id + " (" + g.x + ", " + g.y + ")")
                .join(" · ")}
            </p>
            <label>
              Gate ID
              <input name="id" placeholder="north" required />
            </label>
            <label>
              Label
              <input name="name" required />
            </label>
            {num("x", "X metres")}
            {num("y", "Y metres")}
            <button className="primary">Save gate</button>
          </form>
        </div>
      )}
      {admin && report && (
        <section className="panel stack">
          <h2>Peak hours · IST</h2>
          <Table rows={report.peak} />
          <h2>Pilot readings</h2>
          <Table rows={report.survey} />
          <h2>Recent access log</h2>
          <Table rows={report.audit} />
        </section>
      )}
    </div>
  );
}
