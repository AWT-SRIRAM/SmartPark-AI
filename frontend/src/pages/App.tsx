import { useState, useEffect, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ParkingSquare,
  Sun,
  Moon,
  Menu,
  X,
  LayoutGrid,
  Bell,
  Map,
  History,
  UserRound,
  SlidersHorizontal,
  LogOut,
  Car,
  CheckCircle2,
  CircleHelp,
  Grid2x2,
  Camera,
  ChartSpline,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { api } from "../api/client";
import { useFeed, type User, type Zone } from "../hooks/useFeed";
import { Campus } from "../components/Campus";
import { Lot, Suggestion, Trend } from "../components/Parking";
import Admin from "./Admin";
import { Portal, Entrance } from "./CampusPortal";
import Operations from "./Operations";
import {
  BadgeCheck,
  Ticket,
  ScanLine,
  ShieldCheck,
  CalendarDays,
  Monitor,
} from "lucide-react";

function Brand() {
  return (
    <div className="brand">
      <ParkingSquare size={33} />
      PSGCAS <span>Park</span>
    </div>
  );
}
function Vehicle({ value }: { value: string }) {
  return (
    <label>
      Vehicle type
      <select name="vehicle" defaultValue={value}>
        <option value="four">Four-wheeler</option>
        <option value="two">Two-wheeler</option>
      </select>
    </label>
  );
}
function Login({ login }: { login: (u: User) => void }) {
  const [register, set] = useState(false),
    [error, err] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    err("");
    try {
      const { data } = await api.post(
        "/auth/" + (register ? "register" : "login"),
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      sessionStorage.token = data.token;
      login(data.user);
      if (register) location.hash = "/verify";
    } catch (e) {
      err((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="login">
      <article>
        <Brand />
        <div className="intro">
          <div className="kicker">PSGCAS SMARTPARK AI · CAMPUS DEMO</div>
          <h1>
            Find a space.
            <br />
            <span>Get to class.</span>
          </h1>
          <p>Check campus parking before you head out.</p>
        </div>
        <Campus />
      </article>
      <div className="formwrap">
        <form onSubmit={submit} className="stack">
          <h1>{register ? "Create account" : "Welcome back"}</h1>
          <p>
            {register
              ? "PSGCAS demo · Use fictional details. Complete verification after signup."
              : "Sign in to see campus availability."}
          </p>
          {register && (
            <label>
              Full name
              <input required name="name" minLength={2} autoComplete="name" />
            </label>
          )}
          <label>
            Email address
            <input
              type="email"
              required
              name="email"
              placeholder="you@college.edu"
              autoComplete="username"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              name="password"
              minLength={10}
              maxLength={128}
              placeholder="At least 10 characters"
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          {register && (
            <div className="flex flex-col gap-3 sm:flex-row">
              <label>
                Role
                <select name="role">
                  <option value="student">Student</option>
                  <option value="faculty">Faculty</option>
                  <option value="guest">Guest</option>
                </select>
              </label>
              <Vehicle value="four" />
            </div>
          )}
          {error && <div role="alert">{error}</div>}
          <button disabled={busy} className="primary">
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
            <ArrowRight size={18} />
          </button>
          <p className="text-center">
            {register ? "Already registered?" : "New to SmartPark?"}{" "}
            <button
              type="button"
              className="textlink"
              onClick={() => {
                set(!register);
                err("");
              }}
            >
              {register ? "Sign in" : "Create account"}
            </button>
          </p>
          <Link className="textlink text-center" to="/entrance">
            View entrance display
          </Link>
        </form>
      </div>
    </main>
  );
}
function Forecast({ zones, zone }: { zones: Zone[]; zone: string }) {
  const [value, set] = useState<{
      occupancy: number;
      available: number;
      model: string;
    }>(),
    [message, msg] = useState("");
  return (
    <section className="panel">
      <form
        className="stack"
        onChange={() => set(undefined)}
        onSubmit={async (e) => {
          e.preventDefault();
          const b = Object.fromEntries(new FormData(e.currentTarget));
          msg("Calculating…");
          try {
            set(
              (
                await api.post(
                  "/api/predict",
                  {
                    zone: b.zone,
                    target: Math.floor(
                      new Date(String(b.time)).getTime() / 1000,
                    ),
                    event: !!b.event,
                  },
                  { timeout: 60000 },
                )
              ).data,
            );
            msg("");
          } catch (e) {
            msg((e as Error).message);
          }
        }}
      >
        <h2>Parking demand</h2>
        <label>
          Zone
          <select required name="zone" defaultValue={zone}>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Arrival time (next 7 days)
          <input type="datetime-local" name="time" required />
        </label>
        <label className="inline">
          <input type="checkbox" name="event" /> College event
        </label>
        <button className="primary">Predict occupancy</button>
        {message && <p>{message}</p>}
        {value && (
          <div>
            <h2>
              {value.occupancy}% occupied · ~{value.available} free
            </h2>
            <p>{value.model}</p>
          </div>
        )}
        <small>
          Synthetic demonstration only. Actual availability may differ.
        </small>
      </form>
    </section>
  );
}
function Notifications() {
  const [items, set] = useState<{ id: number; message: string; ts: number }[]>(
      [],
    ),
    [error, msg] = useState("");
  useEffect(() => {
    api
      .get("/api/notifications")
      .then((r) => set(r.data))
      .catch((e) => msg(e.message));
  }, []);
  return (
    <section className="panel stack">
      {!items.length && (error || "No notifications")}
      {items.map((i) => (
        <div key={i.id}>
          <b>{i.message}</b>
          <p>{new Date(i.ts * 1000).toLocaleString()}</p>
        </div>
      ))}
    </section>
  );
}
export default function App() {
  const [user, login] = useState<User>(),
    [loading, wait] = useState(!!sessionStorage.token),
    [toast, msg] = useState(""),
    [menu, toggle] = useState(false),
    [dark, theme] = useState(localStorage.theme === "dark");
  const [zone, Z] = useState(""),
    [vehicle, V] = useState(""),
    [entrance, E] = useState("north"),
    [version, reload] = useState(0);
  const path = useLocation().pathname;
  const refresh = () => reload((v) => v + 1);
  useEffect(() => {
    if (sessionStorage.token)
      api
        .get("/api/me")
        .then((r) => login(r.data))
        .catch((e) => msg(e.message))
        .finally(() => wait(false));
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    const t = setTimeout(() => msg(""), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  const admin = path === "/admin" && user?.role === "admin";
  const staff = user?.role === "admin" || user?.role === "security";
  const campus = [
    "/operations",
    "/bookings",
    "/verify",
    "/reviews",
    "/reserve",
  ].includes(path);
  const { state, error } = useFeed(
    user && path !== "/entrance"
      ? new URLSearchParams({
          zone: admin || campus ? "" : zone,
          vehicle: admin || campus ? "" : vehicle,
          entrance,
        }).toString()
      : "",
    version,
  );
  if (path === "/entrance") return <Entrance />;
  if (loading) return <div className="loader">Opening SmartPark…</div>;
  if (!user) return <Login login={login} />;
  const nav = [
    ["/", "Overview", LayoutGrid],
    ["/map", "Parking map", Map],
    ...(!staff
      ? ([
          ["/verify", "Verification", BadgeCheck],
          ["/reserve", "Reserve parking", CalendarDays],
        ] as const)
      : []),
    [
      "/bookings",
      staff ? "Gate & bookings" : "My bookings",
      staff ? ScanLine : Ticket,
    ],
    ...(staff
      ? ([
          [
            "/operations",
            user.role === "admin" ? "Campus controls" : "Security desk",
            ShieldCheck,
          ],
        ] as const)
      : []),
    ...(user.role === "admin"
      ? ([["/reviews", "Identity review", BadgeCheck]] as const)
      : []),
    ["/entrance", "Entrance display", Monitor],
    ["/forecast", "Demand forecast", ChartSpline],
    ["/history", "History", History],
    ["/notifications", "Notifications", Bell],
    ["/profile", "Profile", UserRound],
    ...(user.role === "admin"
      ? [["/admin", "Administration", SlidersHorizontal] as const]
      : []),
  ] as const;
  const data = state?.data,
    s = data?.summary;
  const records = state?.history.filter((h) => h.mode === data?.mode) || [];
  return (
    <div className="shell">
      {menu && <div className="overlay" onClick={() => toggle(false)} />}
      <aside className={menu ? "open" : ""}>
        <Brand />
        <small>WORKSPACE</small>
        {nav.map(([url, label, I]) => (
          <Link
            className={path === url ? "active" : ""}
            key={url}
            to={url}
            onClick={() => toggle(false)}
          >
            <I />
            {label}
          </Link>
        ))}
        <button
          className="mt-auto"
          onClick={() => {
            sessionStorage.removeItem("token");
            location.hash = "/";
            location.reload();
          }}
        >
          <LogOut /> Sign out
        </button>
      </aside>
      <main className="workspace">
        <header>
          <button
            className="hamb"
            aria-label="Navigation"
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
          <b>PSGCAS SmartPark AI</b>
          <div className="grow" />
          <button aria-label="Change theme" onClick={() => theme(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <Link aria-label="Notifications" to="/notifications">
            <Bell />
          </Link>
          <Link to="/profile" className="identity">
            <span>{user.name[0].toUpperCase()}</span>
            <div>
              {user.name}
              <small>{user.role}</small>
            </div>
          </Link>
        </header>
        <div className="content">
          <div className="pagehead">
            <div>
              <h1>{nav.find((n) => n[0] === path)?.[1] || "Overview"}</h1>
              <p>
                {path === "/"
                  ? "Welcome, " +
                    user.name.split(" ")[0] +
                    ". Find parking near your destination."
                  : new Date().toLocaleDateString(undefined, {
                      dateStyle: "long",
                    })}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {data && (
                <span className="tag">
                  {data.mode === "simulation"
                    ? "Simulated data"
                    : data.mode === "video"
                      ? "Recorded video"
                      : "Webcam"}
                </span>
              )}
              <button aria-label="Refresh" onClick={refresh}>
                <RefreshCw size={17} />
              </button>
            </div>
          </div>
          {path === "/" && (
            <div className="notice pagehead">
              <span>
                PSG College of Arts & Science ·{" "}
                {user.role === "security" ? "Security officer" : user.role} demo
              </span>
              <Link
                className="textlink"
                to={staff ? "/operations" : "/bookings"}
              >
                {staff ? "Open monitoring" : "My bookings"} →
              </Link>
            </div>
          )}
          {path === "/profile" ? (
            <form
              className="panel stack max-w-md"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  login(
                    (
                      await api.patch(
                        "/api/me",
                        Object.fromEntries(new FormData(e.currentTarget)),
                      )
                    ).data,
                  );
                  msg("Profile updated");
                  refresh();
                } catch (e) {
                  msg((e as Error).message);
                }
              }}
            >
              <p>
                {user.email} · {user.role}
              </p>
              <label>
                Full name
                <input
                  name="name"
                  required
                  minLength={2}
                  defaultValue={user.name}
                />
              </label>
              <Vehicle value={user.vehicle} />
              <button className="primary">Save changes</button>
            </form>
          ) : path === "/notifications" ? (
            <Notifications />
          ) : error ? (
            <div role="alert">
              Unable to refresh. Recommendations paused. Retrying automatically.
            </div>
          ) : !data || !s ? (
            <p>Loading availability…</p>
          ) : path === "/operations" && staff ? (
            <Operations
              data={data}
              msg={msg}
              refresh={refresh}
              admin={user.role === "admin"}
            />
          ) : campus && nav.some((n) => n[0] === path) ? (
            <Portal
              page={path}
              user={user}
              data={data}
              msg={msg}
              refresh={refresh}
            />
          ) : admin ? (
            <Admin data={data} refresh={refresh} msg={msg} />
          ) : (
            <>
              {["/", "/map", "/history"].includes(path) && (
                <div className="filters">
                  <select
                    aria-label="Zone"
                    value={zone}
                    onChange={(e) => Z(e.target.value)}
                  >
                    <option value="">All zones</option>
                    {data.zones.map((z) => (
                      <option value={z.id} key={z.id}>
                        {z.id} · {z.name}
                      </option>
                    ))}
                  </select>
                  {path !== "/history" && (
                    <>
                      <select
                        aria-label="Vehicle"
                        value={vehicle}
                        onChange={(e) => V(e.target.value)}
                      >
                        <option value="">All vehicles</option>
                        <option value="four">Four-wheelers</option>
                        <option value="two">Two-wheelers</option>
                      </select>
                      <select
                        aria-label="Entrance"
                        value={entrance}
                        onChange={(e) => E(e.target.value)}
                      >
                        {data.gates.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                  <small className="ml-auto">
                    Updated {new Date(data.ts * 1000).toLocaleTimeString()}
                  </small>
                </div>
              )}
              {path === "/forecast" ? (
                <div className="columns">
                  <Forecast zones={data.zones} zone={zone} />
                  <Trend history={records} />
                </div>
              ) : path === "/history" ? (
                <>
                  <Trend history={records} />
                  <section className="panel scroll">
                    <table>
                      <thead>
                        <tr>
                          {[
                            "Time",
                            "Zone",
                            "Available",
                            "Occupied",
                            "Unknown",
                            "Source",
                          ].map((t) => (
                            <th key={t}>{t}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {records.map((r, i) => (
                          <tr key={i}>
                            <td>{new Date(r.ts * 1000).toLocaleString()}</td>
                            <td>{r.zone}</td>
                            <td>{r.available}</td>
                            <td>{r.occupied}</td>
                            <td>{r.unknown}</td>
                            <td>{r.mode}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                </>
              ) : (
                <>
                  {path === "/" && (
                    <div className="stats">
                      {(
                        [
                          [Grid2x2, "Marked bays", s.total, "blue"],
                          [
                            CheckCircle2,
                            "Free · " + s.reserved + " held",
                            s.available,
                            "green",
                          ],
                          [Car, "Occupied", s.occupied, "red"],
                          [CircleHelp, "Unknown", s.unknown, "gray"],
                        ] as const
                      ).map(([Icon, label, n, color]) => (
                        <section className="panel metric" key={label}>
                          <span className={color}>
                            <Icon />
                          </span>
                          <div>
                            <p>{label}</p>
                            <strong>{n}</strong>
                          </div>
                        </section>
                      ))}
                    </div>
                  )}
                  <div className="columns">
                    <Lot data={data} admin={user.role === "admin"} />
                    <div className="stack">
                      <Suggestion data={data} />
                      <section className="panel stack">
                        <h3>
                          Utilization{" "}
                          <b className="ml-auto">
                            {s.utilization === null ? "—" : s.utilization + "%"}
                          </b>
                        </h3>
                        <progress value={s.utilization || 0} max="100" />
                        <p>
                          {s.restricted} restricted · Known unrestricted spaces
                          only
                        </p>
                        <h3>
                          <Camera size={18} /> Active cameras{" "}
                          <b className="ml-auto">{data.cameras}</b>
                        </h3>
                      </section>
                      <Trend history={records} />
                      <Link to="/forecast" className="primary">
                        Forecast demand <ArrowRight size={17} />
                      </Link>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
