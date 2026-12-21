import { useEffect, useState, type FormEvent } from "react";
import type { Data, User } from "../hooks/useFeed";
import { api } from "../api/client";
import Detection from "../components/Detection";

type Config = {
  mode: string;
  demand: number;
  threshold: number;
  interval: number;
};
type Cam = {
  id: number;
  zone: string;
  name: string;
  source: string;
  enabled: number;
};
type Overview = {
  users: User[];
  settings: Config;
  cameras: Cam[];
  violations: {
    id: number;
    slot: string;
    ts: number;
    mode: string;
    resolved: number | null;
  }[];
  analytics: {
    zone: string;
    mode: string;
    mean: number;
    peak: number;
    samples: number;
  }[];
};
const sections = [
  "Analytics",
  "Users",
  "Zones",
  "Slots",
  "Cameras",
  "Detection",
  "Violations",
  "Settings",
];
export default function Admin({
  data,
  refresh,
  msg,
}: {
  data: Data;
  refresh: () => void;
  msg: (s: string) => void;
}) {
  const [section, tab] = useState("Analytics"),
    [overview, load] = useState<Overview>(),
    [selected, pick] = useState("");
  const [polygon, draw] = useState("[[0,0],[1,0],[1,1],[0,1]]");
  const [photo, preview] = useState("");
  const base = "/api/admin/";
  useEffect(() => {
    api
      .get(base + "overview")
      .then((r) => load(r.data))
      .catch((e) => msg(e.message));
  }, [data.ts, section]);
  async function save(path: string, b: object, remove = false) {
    try {
      if (remove) {
        if (!confirm("Delete this record and associated history?")) return;
        await api.delete(base + path);
      } else await api.post(base + path, b);
      load((await api.get(base + "overview")).data);
      refresh();
      msg("Changes saved");
      pick("");
    } catch (e) {
      msg((e as Error).message);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const b: Record<string, unknown> = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    for (const key of [
      "x",
      "y",
      "demand",
      "threshold",
      "interval",
      "restricted",
      "enabled",
    ])
      if (key in b) b[key] = Number(b[key]);
    if (section === "Slots")
      try {
        b.polygon = JSON.parse(polygon);
      } catch {
        return msg("Enter a valid polygon array");
      }
    save(section.toLowerCase(), b);
  }
  async function download() {
    try {
      const csv = await api.get(base + "reports");
      const url = URL.createObjectURL(
        new Blob([csv.data], { type: "text/csv" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "parking-history.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      msg((e as Error).message);
    }
  }
  const zone = data.zones.find((z) => z.id === selected),
    slot = data.slots.find((z) => z.id === selected);
  const camera = overview?.cameras.find((z) => String(z.id) === selected);
  const matchingZone = slot?.zone || camera?.zone;
  const rows =
    section === "Zones"
      ? data.zones
      : section === "Slots"
        ? data.slots
        : overview?.cameras || [];
  const cfg = overview?.settings;
  return (
    <>
      <div className="tabs">
        {sections.map((s) => (
          <button
            key={s}
            className={section === s ? "primary" : "secondary"}
            onClick={() => {
              tab(s);
              pick("");
              preview("");
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {!overview || !cfg ? (
        <p>Loading administration…</p>
      ) : section === "Detection" ? (
        <Detection data={data} refresh={refresh} />
      ) : section === "Analytics" ? (
        <section className="panel scroll stack">
          <div className="flex justify-between flex-wrap gap-3">
            <h2>
              {data.summary.total} spaces · {data.cameras} active cameras
            </h2>
            <button className="primary" onClick={download}>
              Export CSV
            </button>
          </div>
          <p>Occupancy by zone and data source · unrestricted spaces</p>
          <table>
            <thead>
              <tr>
                <th>Zone</th>
                <th>Source</th>
                <th>Readings</th>
                <th>Mean occupied</th>
                <th>Peak occupied</th>
              </tr>
            </thead>
            <tbody>
              {overview.analytics.map((r) => (
                <tr key={r.zone + r.mode}>
                  <td>{r.zone}</td>
                  <td>{r.mode}</td>
                  <td>{r.samples}</td>
                  <td>{r.mean}</td>
                  <td>{r.peak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : section === "Users" ? (
        <section className="panel scroll">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Access</th>
              </tr>
            </thead>
            <tbody>
              {overview.users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.role}</td>
                  <td>
                    {u.role === "admin" ? (
                      "Protected"
                    ) : (
                      <button
                        className="textlink"
                        onClick={() =>
                          save("users", { id: u.id, active: 1 - u.active })
                        }
                      >
                        {u.active ? "Disable" : "Enable"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : section === "Violations" ? (
        <section className="panel scroll">
          {!overview.violations.length ? (
            "No violations recorded"
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Restricted slot</th>
                  <th>Source</th>
                  <th>Detected</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {overview.violations.map((v) => (
                  <tr key={v.id}>
                    <td>{v.slot}</td>
                    <td>{v.mode}</td>
                    <td>{new Date(v.ts * 1000).toLocaleString()}</td>
                    <td>
                      {v.resolved ? (
                        "Resolved"
                      ) : (
                        <button
                          className="textlink"
                          onClick={() => save("violations", { id: v.id })}
                        >
                          Resolve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : section === "Settings" ? (
        <form className="panel stack max-w-xl" onSubmit={submit}>
          <h2>System settings</h2>
          <label>
            Source
            <select name="mode" defaultValue={cfg.mode}>
              <option value="simulation">Simulation</option>
              <option value="video">Recorded video</option>
              <option value="webcam">Live webcam</option>
            </select>
          </label>
          <label>
            Sampling interval in seconds
            <input
              name="interval"
              type="number"
              min={5}
              max={120}
              required
              defaultValue={cfg.interval}
            />
          </label>
          <label>
            Minimum detection confidence
            <input
              name="threshold"
              type="number"
              min={0.1}
              max={1}
              step={0.01}
              required
              defaultValue={cfg.threshold}
            />
          </label>
          <label>
            Simulated occupancy target (%)
            <input
              name="demand"
              type="number"
              min={0}
              max={100}
              required
              defaultValue={cfg.demand}
            />
          </label>
          <small>Saving clears current readings. History is preserved.</small>
          <button className="primary">Apply settings</button>
          {cfg.mode === "simulation" && (
            <button
              type="button"
              className="secondary"
              onClick={() => save("simulation", {})}
            >
              Generate new simulation
            </button>
          )}
        </form>
      ) : (
        <div className="columns">
          <section className="panel scroll stack">
            <h2>{section}</h2>
            <button
              className="secondary"
              onClick={() => {
                pick("");
                draw("[]");
              }}
            >
              New record
            </button>
            <table>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.id}</td>
                    <td>{"name" in r ? r.name : r.vehicle + "-wheeler"}</td>
                    <td>
                      <button
                        className="textlink"
                        onClick={() => {
                          pick(String(r.id));
                          if ("polygon" in r) draw(JSON.stringify(r.polygon));
                        }}
                      >
                        Edit
                      </button>
                    </td>
                    <td>
                      <button
                        onClick={() =>
                          save(section.toLowerCase() + "/" + r.id, {}, true)
                        }
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <form
            key={section + selected}
            className="panel stack"
            onSubmit={submit}
          >
            <h2>
              {selected ? "Edit" : "Add"} {section.slice(0, -1).toLowerCase()}
            </h2>
            {section !== "Cameras" && (
              <label>
                ID
                <input
                  required
                  name="id"
                  readOnly={!!selected}
                  pattern="[A-Z0-9\-]{1,12}"
                  defaultValue={selected}
                />
              </label>
            )}
            {section !== "Slots" && (
              <label>
                Name
                <input
                  name="name"
                  required
                  defaultValue={zone?.name || camera?.name}
                />
              </label>
            )}
            {section === "Zones" ? (
              <>
                <label>
                  Campus X (metres)
                  <input
                    name="x"
                    required
                    type="number"
                    min={0}
                    max={300}
                    defaultValue={zone?.x}
                  />
                </label>
                <label>
                  Campus Y (metres)
                  <input
                    name="y"
                    required
                    type="number"
                    min={0}
                    max={300}
                    defaultValue={zone?.y}
                  />
                </label>
              </>
            ) : (
              <label>
                Zone
                <select name="zone" required defaultValue={matchingZone}>
                  {data.zones
                    .filter((z) => !camera || z.id === camera.zone)
                    .map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {section === "Cameras" && (
              <>
                <p>
                  One source per zone. Saving replaces the source for that zone.
                </p>
                <label>
                  Source
                  <select name="source" defaultValue={camera?.source}>
                    <option value="webcam">Webcam</option>
                    <option value="video">Recorded video</option>
                  </select>
                </label>
                <label>
                  Status
                  <select name="enabled" defaultValue={camera?.enabled ?? 1}>
                    <option value={1}>Enabled</option>
                    <option value={0}>Disabled</option>
                  </select>
                </label>
              </>
            )}
            {section === "Slots" && (
              <>
                <label>
                  Vehicle
                  <select name="vehicle" defaultValue={slot?.vehicle}>
                    <option value="four">Four-wheeler</option>
                    <option value="two">Two-wheeler</option>
                  </select>
                </label>
                <label>
                  Access
                  <select name="restricted" defaultValue={slot?.restricted}>
                    <option value={0}>Public</option>
                    <option value={1}>Restricted</option>
                  </select>
                </label>
                <label>
                  Reference image (local only)
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) preview(URL.createObjectURL(f));
                    }}
                  />
                </label>
                {photo && (
                  <div className="relative">
                    <img
                      className="w-full"
                      src={photo}
                      alt="Reference parking lot"
                    />
                    <svg
                      className="absolute inset-0 w-full h-full cursor-crosshair"
                      viewBox="0 0 1 1"
                      preserveAspectRatio="none"
                      onClick={(e) => {
                        const r = e.currentTarget.getBoundingClientRect();
                        try {
                          draw(
                            JSON.stringify([
                              ...JSON.parse(polygon),
                              [
                                +((e.clientX - r.left) / r.width).toFixed(4),
                                +((e.clientY - r.top) / r.height).toFixed(4),
                              ],
                            ]),
                          );
                        } catch {
                          msg("Clear invalid polygon first");
                        }
                      }}
                    >
                      <polygon
                        points={points(polygon)}
                        stroke="#00ff91"
                        strokeWidth=".007"
                        fill="#19f59955"
                      />
                    </svg>
                  </div>
                )}
                <label>
                  Normalized polygon
                  <textarea
                    rows={4}
                    value={polygon}
                    onChange={(e) => draw(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => draw("[]")}
                >
                  Clear points
                </button>
                <small>
                  Click at least three corners in order on the reference image
                  after clearing.
                </small>
              </>
            )}
            <button className="primary">Save record</button>
          </form>
        </div>
      )}
    </>
  );
}
function points(s: string) {
  try {
    return JSON.parse(s)
      .map((p: number[]) => p.join(","))
      .join(" ");
  } catch {
    return "";
  }
}
