import { useState, useEffect, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { BrandLogo } from "../components/Logo";
import {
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
  return <BrandLogo size={34} />;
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
        </div>
        <Campus />
      </article>
      <div className="formwrap">
        <form onSubmit={submit} className="stack">
          <h1>{register ? "Create account" : "Welcome back"}</h1>
          {register && (
            <label htmlFor="login-name">
              Full name
              <input
                id="login-name"
                required
                name="name"
                minLength={2}
                autoComplete="name"
              />
            </label>
          )}
          <label htmlFor="login-email">
            Email address
            <input
              id="login-email"
              type="email"
              required
              name="email"
              placeholder="you@college.edu"
              autoComplete="email"
            />
          </label>
          <label htmlFor="login-password">
            Password
            <input
              id="login-password"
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
              <label htmlFor="login-role">
                Role
                <select id="login-role" name="role">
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
  type NavItem = readonly [string, string, typeof LayoutGrid];
  const parkNav: readonly NavItem[] = [
    ["/", "Home", LayoutGrid],
    ["/map", "Map", Map],
    ...(!staff
      ? ([
          ["/reserve", "Reserve", CalendarDays],
          ["/bookings", "Bookings", Ticket],
          ["/verify", "Verify", BadgeCheck],
        ] as const)
      : ([["/bookings", "Gate & bookings", ScanLine]] as const)),
    ["/entrance", "Gate display", Monitor],
  ];
  const insightNav: readonly NavItem[] = [
    ["/forecast", "Forecast", ChartSpline],
    ["/history", "History", History],
    ["/notifications", "Alerts", Bell],
  ];
  const adminNav: readonly NavItem[] = staff
    ? [
        [
          "/operations",
          user.role === "admin" ? "Operations" : "Security desk",
          ShieldCheck,
        ],
        ...(user.role === "admin"
          ? ([
              ["/reviews", "Reviews", BadgeCheck],
              ["/admin", "Admin", SlidersHorizontal],
            ] as const)
          : []),
      ]
    : [];
  const nav: readonly NavItem[] = [
    ...parkNav,
    ...insightNav,
    ...adminNav,
    ["/profile", "Profile", UserRound],
  ];
  const data = state?.data,
    s = data?.summary;
  const records = state?.history.filter((h) => h.mode === data?.mode) || [];
  const renderNav = (groupLabel: string, items: readonly NavItem[]) => (
    <>
      <small>{groupLabel}</small>
      {items.map(([url, label, I]) => (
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
    </>
  );
  return (
    <div className="shell">
      {menu && <div className="overlay" onClick={() => toggle(false)} />}
      <aside className={menu ? "open" : ""}>
        <Brand />
        {renderNav("PARK", parkNav)}
        {renderNav("INSIGHTS", insightNav)}
        {adminNav.length > 0 && renderNav("MANAGE", adminNav)}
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
              {path !== "/" && (
                <p>
                  {new Date().toLocaleDateString(undefined, {
                    dateStyle: "long",
                  })}
                </p>
              )}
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
            <div className="quickbar">
              <Link
                className="primary"
                to={staff ? "/operations" : "/reserve"}
              >
                {staff ? "Open gate desk" : "Reserve a spot"}
                <ArrowRight size={16} />
              </Link>
              <Link className="secondary" to="/map">
                Open map
              </Link>
              <Link
                className="secondary"
                to={user.role === "admin" ? "/reviews" : "/bookings"}
              >
                {user.role === "admin" ? "Reviews" : "My bookings"}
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
                  {path === "/" ? (
                    <>
                      <div className="stats">
                        {(
                          [
                            [CheckCircle2, "Free · " + s.reserved + " held", s.available, "green"],
                            [Car, "Occupied", s.occupied, "red"],
                            [Grid2x2, "Total bays", s.total, "blue"],
                            [CircleHelp, "Unknown", s.unknown, "gray"],
                          ] as const
                        ).map(([Icon, label, n, color]) => (
                          <section className="panel metric tabular-nums" key={label}>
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

                      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {data.zones.map((z) => {
                          const zSlots = data.slots.filter(
                            (sl) => sl.zone === z.id && !sl.restricted,
                          );
                          const open = z.capacity
                            ? z.measured === null
                              ? null
                              : Math.max(0, z.capacity - z.measured)
                            : zSlots.every((sl) => sl.stale || sl.status === "unknown")
                              ? null
                              : zSlots.filter(
                                  (sl) => !sl.reserved && sl.status === "available",
                                ).length;
                          const total = z.capacity || zSlots.length || 1;
                          const usedPct =
                            open === null
                              ? 0
                              : Math.min(100, Math.round(((total - open) / total) * 100));
                          return (
                            <Link
                              key={z.id}
                              to="/map"
                              onClick={() => Z(z.id)}
                              className="panel zone-card tabular-nums"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-sm font-bold">
                                  {z.id}
                                </span>
                                <span className="zone-pill">
                                  {z.audience === "faculty" ? "Faculty" : "All"}
                                </span>
                              </div>
                              <p className="mt-1 font-semibold" style={{ color: "var(--ink)" }}>
                                {z.name}
                              </p>
                              <div className="mt-3 flex items-baseline justify-between gap-2">
                                <strong className="text-2xl">
                                  {open === null ? "—" : open}
                                </strong>
                                <small>
                                  open / {total}
                                  {z.overflow_to ? ` · → ${z.overflow_to}` : ""}
                                </small>
                              </div>
                              <div className="zone-bar">
                                <div style={{ width: `${usedPct}%` }} />
                              </div>
                            </Link>
                          );
                        })}
                      </section>

                      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                        <div className="stack lg:col-span-5">
                          <Suggestion
                            data={data}
                            userRole={user.role}
                            msg={msg}
                            refresh={refresh}
                          />
                          <section className="panel stack tabular-nums">
                            <h3>
                              Utilization{" "}
                              <b className="ml-auto">
                                {s.utilization === null ? "—" : s.utilization + "%"}
                              </b>
                            </h3>
                            <div className="zone-bar" style={{ marginTop: 0, height: 8 }}>
                              <div style={{ width: `${s.utilization || 0}%` }} />
                            </div>
                            <div className="flex items-center justify-between text-sm">
                              <span style={{ color: "var(--muted)" }}>
                                {s.restricted} restricted {s.restricted === 1 ? "bay" : "bays"}
                              </span>
                              <span className="flex items-center gap-1.5 font-semibold">
                                <Camera size={16} /> {data.cameras} cameras
                              </span>
                            </div>
                          </section>
                        </div>
                        <div className="lg:col-span-7">
                          <Trend history={records} />
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="columns">
                      <Lot
                        data={data}
                        admin={user.role === "admin"}
                        userRole={user.role}
                      />
                      <div className="stack">
                        <Suggestion
                          data={data}
                          userRole={user.role}
                          msg={msg}
                          refresh={refresh}
                        />
                        <section className="panel stack tabular-nums">
                          <h3>
                            Utilization{" "}
                            <b className="ml-auto">
                              {s.utilization === null ? "—" : s.utilization + "%"}
                            </b>
                          </h3>
                          <div className="zone-bar" style={{ marginTop: 0, height: 8 }}>
                            <div style={{ width: `${s.utilization || 0}%` }} />
                          </div>
                          <p>
                            {s.restricted} restricted {s.restricted === 1 ? "bay" : "bays"}
                          </p>
                          <h3>
                            <Camera size={18} /> Active cameras{" "}
                            <b className="ml-auto">{data.cameras}</b>
                          </h3>
                        </section>
                        <Trend history={records} />
                      </div>
                    </div>
                  )}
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
