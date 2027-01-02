import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { BrandLogo } from "../components/Logo";
import { api } from "../api/client";
import type { Data, User } from "../hooks/useFeed";

type Props = {
  data: Data;
  user: User;
  msg: (s: string) => void;
  refresh: () => void;
};
type Booking = {
  id: string;
  zone: string;
  slot: string | null;
  kind: string;
  start: number;
  finish: number;
  deadline: number;
  status: string;
  entry: number;
  exit: number;
  confirmed: number;
  user_id: number;
};
type Profile = {
  status: string;
  identity: string;
  phone: string;
  licence: string;
  plate: string;
  document: string;
  name: string;
  department: string;
  detail: string;
  kind: string;
  note: string;
  revision: string;
  role: string;
  arrival: number;
  departure: number;
};
type Board = {
  mode: string;
  ts: number;
  poll: number;
  zones: {
    id: string;
    name: string;
    free: number | null;
    capacity: number;
    emergency: boolean;
    unmarked: boolean;
    audience: string;
    surveyed: number;
    overflow_to?: string | null;
  }[];
};
const ZONE_TA: Record<string, string> = {
  Z1: "பிரதான வாயில் அருகே",
  Z2: "எல்-பிளாக் பின்புறம்",
  Z3: "க்யூ-பிளாக் நிலத்தடி",
  Z4: "உடற்பயிற்சிக் கூடம் / என்-பிளாக்",
};
const url = "/api/campus/";
const date = (t: number) =>
  new Date(t * 1000).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
const seconds = (v: FormDataEntryValue | null) =>
  Date.parse(v + "+05:30") / 1000;
const istInput = (offsetMin: number) => {
  const step = 5 * 60_000;
  const ms = Math.ceil((Date.now() + offsetMin * 60_000) / step) * step;
  const ist = new Date(ms + 19_800_000);
  return ist.toISOString().slice(0, 16);
};
const form = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return new FormData(e.currentTarget);
};
const message = (e: unknown) => (e as Error).message;
async function read<T>(route: string): Promise<T> {
  return (await api.get(route.startsWith("/") ? route : url + route)).data;
}
async function post(route: string, data: unknown) {
  return (await api.post(url + route, data)).data;
}
function useResource<T>(route: string, version = 0) {
  const [value, set] = useState<T>(),
    [error, err] = useState("");
  useEffect(() => {
    let active = true;
    read<T>(route)
      .then((v) => {
        if (active) {
          set(v);
          err("");
        }
      })
      .catch((e) => {
        if (active) err(message(e));
      });
    return () => {
      active = false;
    };
  }, [route, version]);
  return { value, error };
}
export function Entrance({ embedded = false }: { embedded?: boolean }) {
  const [version, tick] = useState(0);
  const [lang, setLang] = useState<"en" | "ta">("en");
  const { value: v, error } = useResource<Board>("/entrance", version);
  const ta = lang === "ta";
  useEffect(() => {
    const timer = setTimeout(() => tick((n) => n + 1), (v?.poll || 15) * 1000);
    return () => clearTimeout(timer);
  }, [version, v?.poll]);
  return (
    <section className={embedded ? "stack" : "entrance stack"}>
      {!embedded && (
        <div className="pagehead">
          <div className="flex flex-wrap items-center gap-3">
            <BrandLogo surface="auto" size={34} />
            <h1>
              {ta
                ? "வாயில் வாகன நிறுத்தம்"
                : "Parking at the gate"}
            </h1>
          </div>
          <Link className="textlink" to="/">
            {ta ? "முகப்பு" : "Dashboard"}
          </Link>
        </div>
      )}
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-3 items-center">
          <span className="tag">
            {ta ? "மாதிரி தரவு" : "Campus demo"} · {v?.mode || "connecting"}
          </span>
          <small>{v && date(v.ts)} IST</small>
        </div>
        <div className="flex gap-1" role="group" aria-label="Language toggle">
          {(["en", "ta"] as const).map((code) => {
            const active = lang === code;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                onClick={() => setLang(code)}
                className="rounded-md px-3 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  minHeight: "32px",
                  background: active ? "#2563eb" : "transparent",
                  color: active ? "#ffffff" : "var(--muted)",
                  border: active ? "1px solid #2563eb" : "1px solid var(--line)",
                }}
              >
                {code === "en" ? "EN" : "தமிழ்"}
              </button>
            );
          })}
        </div>
      </div>
      {error ? (
        <p role="alert">
          {ta
            ? "இணைப்பு துண்டிக்கப்பட்டது. புதுப்பிக்கும் வரை எண்ணிக்கை மறைக்கப்பட்டுள்ளது."
            : "Connection lost. Counts hidden until refresh."}
        </p>
      ) : (
        <div
          className={
            embedded
              ? "grid grid-cols-1 gap-4 items-stretch sm:grid-cols-2"
              : "grid grid-cols-1 gap-4 items-stretch sm:grid-cols-2 lg:grid-cols-4"
          }
        >
          {v?.zones.map((z) => (
            <section
              className="panel flex h-full flex-col justify-between gap-2"
              key={z.id}
            >
              <h3>
                {z.id} · {ta ? ZONE_TA[z.id] || z.name : z.name}
              </h3>
              <strong className="bigcount">
                {z.emergency
                  ? ta
                    ? "அவசர வழி"
                    : "Keep clear"
                  : z.free === null
                    ? ta
                      ? "தெரியவில்லை"
                      : "Unknown"
                    : ta
                      ? z.free + " காலி"
                      : z.free + " free"}
              </strong>
              <p>
                {z.capacity}{" "}
                {ta
                  ? z.unmarked
                    ? "இருசக்கர இடங்கள்"
                    : "இடங்கள்"
                  : z.unmarked
                    ? "two-wheeler places"
                    : "public bays"}{" "}
                ·{" "}
                {ta
                  ? z.audience === "faculty"
                    ? "ஆசிரியர் மட்டும்"
                    : "அனைவருக்கும்"
                  : z.audience}
                {z.overflow_to
                  ? ` · ${ta ? "மாற்று" : "Overflow"} → ${z.overflow_to}`
                  : ""}
              </p>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
function ProfileCard({ p }: { p: Partial<Profile> }) {
  return (
    <dl className="profile-card">
      {Object.entries({
        Name: p.name,
        Role: p.role,
        "Campus or guest ID": p.identity,
        Department: p.department,
        "Year, designation or visit": p.detail,
        Vehicle: p.plate,
        Type: p.kind,
        Phone: p.phone,
        Licence: p.licence,
        Document: p.document,
        Arrival: p.arrival && date(p.arrival),
        Departure: p.departure && date(p.departure),
      }).map(([k, v]) =>
        v ? (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}
function Verify({ user, msg, refresh, data }: Props) {
  const { value: p, error } = useResource<Profile | null>("profile", data.ts);
  const guest = user.role === "guest",
    student = user.role === "student";
  const doc = guest
    ? "Demo guest ID"
    : student
      ? "Demo college card"
      : "Demo faculty card";
  const [kind, change] = useState(user.vehicle),
    [cycle, setCycle] = useState(false);
  const [busy, wait] = useState(false);
  if (error) return <p role="alert">{error}</p>;
  if (p === undefined) return <p>Checking verification…</p>;
  return (
    <div className="stack">
      <section className="panel stack">
        <h2>
          {user.name} · {user.role}
        </h2>
        <p>
          Status · {p?.status || "Not submitted"} {p?.note}
        </p>
        {p?.name && <ProfileCard p={p} />}
        {p?.status === "approved" && (
          <Link className="primary" to="/reserve">
            Reserve parking
          </Link>
        )}
      </section>
      {(!p || ["rejected", "expired"].includes(p.status)) && (
        <form
          className="panel stack"
          onSubmit={async (e) => {
            const f = form(e);
            wait(true);
            try {
              await post("profile", {
                department: f.get("department"),
                detail: f.get("detail"),
                identity: f.get("identity"),
                plate: f.get("plate"),
                phone: f.get("phone"),
                licence: f.get("licence") || "",
                document: doc,
                kind,
                cycle: kind === "two" && cycle,
                consent: f.has("consent"),
                ...(guest
                  ? {
                      arrival: seconds(f.get("arrival")),
                      departure: seconds(f.get("departure")),
                    }
                  : {}),
              });
              msg("Submitted for administrator review");
              refresh();
            } catch (e) {
              msg(message(e));
            } finally {
              wait(false);
            }
          }}
        >
          <h2>
            {guest
              ? "Guest visit"
              : student
                ? "Student details"
                : "Faculty details"}
          </h2>
          <p className="notice">
            Demo only · Use DEMO- IDs and 000 phone numbers.
          </p>
          <div className="campus-grid">
            <label>
              {student ? "Roll number" : guest ? "Guest ID" : "Faculty ID"}
              <input name="identity" required placeholder="DEMO-ID01" />
            </label>
            <label>
              {guest ? "Visiting department" : "Department"}
              <input name="department" required placeholder="Demo computing" />
            </label>
            <label>
              {student
                ? "Year of study"
                : guest
                  ? "Purpose of visit"
                  : "Designation"}
              <input
                name="detail"
                required
                minLength={2}
                placeholder={student ? "Year 2" : "Demo visit"}
              />
            </label>
            <label>
              Verification document
              <input readOnly value={doc} />
            </label>
            <label>
              Phone (private)
              <input
                name="phone"
                required
                pattern="000[0-9]{7}"
                placeholder="0001234567"
              />
            </label>
            <label>
              Vehicle reference
              <input name="plate" required placeholder="DEMO-BIKE01" />
            </label>
            <label>
              Vehicle type
              <select value={kind} onChange={(e) => change(e.target.value)}>
                <option value="two">Two-wheeler</option>
                <option value="four">Four-wheeler</option>
              </select>
            </label>
            {kind === "two" && (
              <label>
                <input
                  type="checkbox"
                  checked={cycle}
                  onChange={(e) => setCycle(e.target.checked)}
                />{" "}
                Bicycle without motor
              </label>
            )}
            {!(kind === "two" && cycle) && (
              <label>
                Driving licence reference
                <input name="licence" required placeholder="DEMO-DL01" />
              </label>
            )}
            {guest && (
              <>
                <label>
                  Expected arrival (IST)
                  <input name="arrival" type="datetime-local" required />
                </label>
                <label>
                  Expected departure (IST)
                  <input name="departure" type="datetime-local" required />
                </label>
              </>
            )}
          </div>
          <label>
            <input type="checkbox" required name="consent" /> I am submitting
            fictional details for this 90-day demonstration.
          </label>
          <button className="primary" disabled={busy}>
            Submit for review
          </button>
        </form>
      )}
    </div>
  );
}
function Reserve({ data, user, msg, refresh }: Props) {
  const [params] = useSearchParams();
  const { value: p, error } = useResource<Profile | null>("profile", data.ts);
  const [zone, select] = useState(() => params.get("zone") || ""),
    [slot, pickSlot] = useState(() => params.get("slot") || ""),
    [formError, setFormError] = useState(""),
    [startDefault] = useState(() => istInput(15)),
    [finishDefault] = useState(() => istInput(75)),
    [busy, wait] = useState(false);
  if (error) return <p role="alert">{error}</p>;
  if (p === undefined) return <p>Checking eligibility…</p>;
  if (p?.status !== "approved")
    return (
      <section className="panel stack">
        <h2>Verification required</h2>
        <p>Only approved drivers can reserve a place.</p>
        <Link to="/verify" className="primary">
          View verification
        </Link>
      </section>
    );
  const zones = data.zones.filter(
    (z) =>
      !z.emergency &&
      (z.audience === "all" || z.audience === user.role) &&
      (!z.capacity || p.kind === "two"),
  );
  const active = zones.find((z) => z.id === zone) ?? zones[0];
  if (!active) return <p>No eligible parking zones.</p>;
  const choices = data.slots.filter(
    (s) =>
      s.zone === active.id &&
      s.vehicle === p.kind &&
      !s.stale &&
      !s.restricted &&
      s.status === "available",
  );
  const effectiveSlot = choices.some((s) => s.id === slot)
    ? slot
    : choices[0]?.id || "";
  const slotReset = Boolean(slot && !choices.some((s) => s.id === slot));
  return (
    <div className="stack">
      <form
        className="panel stack"
        onSubmit={async (e) => {
          const f = form(e);
          setFormError("");
          wait(true);
          try {
            await post("reserve", {
              zone: active.id,
              slot: active.capacity ? null : effectiveSlot,
              kind: p.kind,
              start: seconds(f.get("start")),
              finish: seconds(f.get("finish")),
            });
            refresh();
            location.hash = "/bookings";
          } catch (e) {
            const text = message(e);
            setFormError(text);
            msg(text);
          } finally {
            wait(false);
          }
        }}
      >
        <h2>
          {p.kind === "two" ? "Two-wheeler" : "Four-wheeler"} · {p.plate}
        </h2>
        <p>Times in IST</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label htmlFor="reserve-start">
            Arrival
            <input
              id="reserve-start"
              name="start"
              type="datetime-local"
              defaultValue={startDefault}
              required
            />
          </label>
          <label htmlFor="reserve-finish">
            Departure
            <input
              id="reserve-finish"
              name="finish"
              type="datetime-local"
              defaultValue={finishDefault}
              required
            />
          </label>
          <label htmlFor="reserve-zone">
            Zone
            <select
              id="reserve-zone"
              name="zone"
              value={active.id}
              onChange={(e) => {
                select(e.target.value);
                pickSlot("");
                setFormError("");
              }}
            >
              {zones.map((z) => (
                <option value={z.id} key={z.id}>
                  {z.id} · {z.name}
                </option>
              ))}
            </select>
          </label>
          {active.capacity ? (
            <p>Unmarked zone</p>
          ) : (
            <label htmlFor="reserve-slot">
              Bay
              <select
                id="reserve-slot"
                key={active.id}
                name="slot"
                value={effectiveSlot}
                onChange={(e) => {
                  pickSlot(e.target.value);
                  setFormError("");
                }}
                required
              >
                {!choices.length && <option value="">No open bays right now</option>}
                {choices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id}
                    {s.reserved ? " · In use now, future only" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {slotReset && (
          <p role="status">
            Previous bay changed on live refresh — selected {effectiveSlot || "none"}.
          </p>
        )}
        {formError && <p role="alert">{formError}</p>}
        <button
          className="primary"
          disabled={busy || (!active.capacity && !choices.length)}
        >
          {user.role === "guest"
            ? "Request guest approval"
            : "Confirm demo reservation"}
        </button>
      </form>
      <Entrance embedded />
    </div>
  );
}
function Scanner({ msg, refresh }: Pick<Props, "msg" | "refresh">) {
  const video = useRef<HTMLVideoElement>(null);
  const [on, start] = useState(false),
    [token, set] = useState(""),
    [verified, review] = useState<{
      profile: Profile;
      slot: string;
      zone: string;
      start: number;
      finish: number;
      token: string;
    }>();
  useEffect(() => {
    if (!on) return;
    let done = false,
      timer = 0,
      stream: MediaStream | undefined;
    async function scan() {
      try {
        const decode = (await import("jsqr")).default;
        if (done) return;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (done) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const el = video.current!;
        el.srcObject = stream;
        await el.play();
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 480;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        timer = window.setInterval(() => {
          ctx.drawImage(el, 0, 0, 640, 480);
          const code = decode(ctx.getImageData(0, 0, 640, 480).data, 640, 480);
          if (code) {
            set(code.data);
            review(undefined);
            start(false);
          }
        }, 350);
      } catch {
        msg("Camera unavailable. Paste the pass code instead.");
        start(false);
      }
    }
    scan();
    return () => {
      done = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [on]);
  async function validate(enter: boolean) {
    try {
      const r = await post("staff/scan", { token, enter });
      if (enter) {
        review(undefined);
        set("");
        msg("Check-in recorded");
        refresh();
      } else review({ ...r, token });
    } catch (e) {
      review(undefined);
      msg(message(e));
    }
  }
  return (
    <section className="panel stack">
      <h2>Gate check-in</h2>
      <p>
        Scan locally, verify the vehicle, then confirm entry. The pass is single
        use.
      </p>
      <button className="secondary" onClick={() => start(!on)}>
        {on ? "Stop camera" : "Scan QR pass"}
      </button>
      <video hidden={!on} playsInline muted ref={video} />
      <label>
        Pass code
        <input
          type="password"
          autoComplete="off"
          value={token}
          onChange={(e) => {
            set(e.target.value.trim());
            review(undefined);
          }}
        />
      </label>
      <button
        className="primary"
        disabled={!token}
        onClick={() => validate(false)}
      >
        Verify pass
      </button>
      {verified && verified.token === token && (
        <>
          <h3>
            {verified.slot || verified.zone} · {date(verified.start)} –{" "}
            {date(verified.finish)}
          </h3>
          <ProfileCard p={verified.profile} />
          <button className="primary" onClick={() => validate(true)}>
            Confirm vehicle and check in
          </button>
        </>
      )}
    </section>
  );
}
function Bookings({ user, msg, data, refresh }: Props) {
  const [version, reload] = useState(0),
    [pass, show] = useState<{ id: string; token: string }>(),
    [detail, inspect] = useState<{ id: string; p: Profile }>();
  const [filter, search] = useState(() =>
    ["admin", "security"].includes(user.role)
      ? new URLSearchParams(location.hash.split("?")[1]).get("bay") || ""
      : "",
  );
  const { value: rows, error } = useResource<Booking[]>(
    "bookings",
    version + data.ts,
  );
  const staff = ["admin", "security"].includes(user.role);
  async function action(b: Booking, action: string) {
    try {
      if (action === "pass") {
        if (pass?.id === b.id) {
          show(undefined);
          return;
        }
        show({ id: b.id, ...(await read<{ token: string }>("pass/" + b.id)) });
        return;
      }
      if (action === "details") {
        inspect({
          id: b.id,
          p: await read<Profile>("staff/assignment/" + b.id),
        });
        return;
      }
      if (["confirm", "checkout", "mismatch"].includes(action))
        await post("staff/action", { id: b.id, action });
      else await post("decision", { id: b.id, status: action });
      show(undefined);
      inspect(undefined);
      reload((n) => n + 1);
      refresh();
      msg("Booking updated");
    } catch (e) {
      msg(message(e));
    }
  }
  return (
    <div className="stack">
      {staff && <Scanner msg={msg} refresh={refresh} />}
      {staff && (
        <label>
          Find a bay or zone
          <input
            value={filter}
            placeholder="Z101"
            onChange={(e) => search(e.target.value.toUpperCase())}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      {rows?.length === 0 && <p>No bookings to show.</p>}
      {rows
        ?.filter((b) => !filter || (b.slot || b.zone).includes(filter))
        .map((b) => {
          const button = (id: string, label: string) => (
            <button className="secondary" onClick={() => action(b, id)}>
              {label}
            </button>
          );
          return (
            <section key={b.id} className="panel stack">
              <h2>
                {b.slot || "Zone " + b.zone}{" "}
                <span
                  className="tag"
                  style={
                    b.status === "approved" || b.status === "inside"
                      ? { background: "#dcfce7", color: "#166534" }
                      : b.status === "cancelled" || b.status === "rejected" || b.status === "expired"
                        ? { background: "var(--line)", color: "var(--muted)" }
                        : undefined
                  }
                >
                  {b.status}
                </span>
              </h2>
              <p>
                {date(b.start)} – {date(b.finish)} IST · {b.kind}-wheeler
              </p>
              {b.entry && (
                <p>
                  Entered {date(b.entry)} ·{" "}
                  {b.confirmed
                    ? "Bay confirmed"
                    : "Awaiting vehicle confirmation"}{" "}
                  {b.exit && " · Checked out " + date(b.exit)}
                </p>
              )}
              {b.status === "leaving" && <p>Waiting for physical clearance.</p>}
              <div className="tabs">
                {staff && button("details", "View assignment")}
                {user.role === "admin" && b.status === "pending" && (
                  <>
                    {button("approved", "Approve guest")}
                    {button("rejected", "Reject")}
                  </>
                )}
                {!staff && b.status === "approved" && (
                  <button
                    className={pass?.id === b.id ? "secondary" : "primary"}
                    style={{ width: "auto", padding: "10px 16px" }}
                    onClick={() => action(b, "pass")}
                  >
                    {pass?.id === b.id ? "Hide QR pass" : "Show QR pass"}
                  </button>
                )}
                {["pending", "approved"].includes(b.status) &&
                  button("cancelled", "Cancel booking")}
                {staff && b.status === "inside" && (
                  <>
                    {!b.confirmed &&
                      button("confirm", "Confirm parked vehicle")}
                    {button("mismatch", "Report mismatch")}
                    {button("checkout", "Check out")}
                  </>
                )}
              </div>
              {detail?.id === b.id && detail.p && <ProfileCard p={detail.p} />}
              {pass?.id === b.id && b.status === "approved" && (
                <div className="flex flex-col items-center gap-3 pt-2">
                  <p>
                    Entry window ends {date(b.deadline)} IST · Keep this pass
                    private.
                  </p>
                  <QRCodeSVG
                    className="qr"
                    size={240}
                    marginSize={4}
                    value={pass.token}
                  />
                  <button
                    className="secondary"
                    style={{ width: "fit-content" }}
                    onClick={() =>
                      navigator.clipboard
                        .writeText(pass.token)
                        .then(() => msg("Pass copied"))
                        .catch(() => msg("Clipboard unavailable"))
                    }
                  >
                    Copy pass code
                  </button>
                </div>
              )}
            </section>
          );
        })}
    </div>
  );
}
export function Reviews({ data, msg, refresh }: Props) {
  const { value, error } = useResource<
    { user_id: number; name: string; status: string }[]
  >("reviews", data.ts);
  const [item, set] = useState<{ id: number; p: Profile }>();
  return (
    <div className="stack">
      {error && <p role="alert">{error}</p>}
      {item && (
        <form
          className="panel stack"
          onSubmit={async (e) => {
            const f = form(e);
            try {
              await post("review", {
                id: item.id,
                revision: item.p.revision,
                status: f.get("status"),
                note: f.get("note"),
              });
              set(undefined);
              refresh();
              msg("Decision saved");
            } catch (e) {
              msg(message(e));
            }
          }}
        >
          <ProfileCard p={item.p} />
          {["pending", "resubmitted"].includes(item.p.status) && (
            <>
              <label>
                Decision
                <select name="status" required defaultValue="">
                  <option value="">Choose</option>
                  <option value="approved">Approve</option>
                  <option value="rejected">Reject for resubmission</option>
                </select>
              </label>
              <label>
                Review note
                <input name="note" maxLength={120} />
              </label>
              <button className="primary">Save decision</button>
            </>
          )}
          <button
            type="button"
            className="secondary"
            onClick={() => set(undefined)}
          >
            Close private record
          </button>
        </form>
      )}
      {!value?.length && <p>No verification requests.</p>}
      {value?.map((v) => (
        <button
          className="secondary"
          key={v.user_id}
          onClick={async () => {
            try {
              set({ id: v.user_id, p: await read("reviews/" + v.user_id) });
              window.scrollTo(0, 0);
            } catch (e) {
              msg(message(e));
            }
          }}
        >
          {v.name} · {v.status}
        </button>
      ))}
    </div>
  );
}
export function Portal(props: Props & { page: string }) {
  if (props.page === "/verify") return <Verify {...props} />;
  if (props.page === "/reserve") return <Reserve {...props} />;
  if (props.page === "/reviews") return <Reviews {...props} />;
  return <Bookings {...props} />;
}
