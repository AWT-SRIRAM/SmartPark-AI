import { useState } from "react";
import psgcasMapData from "../data/psgcasMapData.json";
import type { Data, Zone } from "../hooks/useFeed";

const ZONE_OSM_POLY: Record<
  string,
  { points: string; pinX: number; pinY: number }
> = {
  Z1: {
    points:
      psgcasMapData.parking.find((p) => p.id === 1552990594)?.points ?? "",
    pinX: 344,
    pinY: 126,
  },
  Z2: {
    points:
      psgcasMapData.parking.find((p) => p.id === 1552990591)?.points ?? "",
    pinX: 520,
    pinY: 244,
  },
  Z3: {
    points:
      psgcasMapData.buildings.find((b) => b.id === 865705480)?.points ?? "",
    pinX: 412,
    pinY: 184,
  },
  Z4: {
    points:
      psgcasMapData.parking.find((p) => p.id === 865705458)?.points ?? "",
    pinX: 274,
    pinY: 171,
  },
};

const BUILDING_LABELS: Record<
  number,
  { text: string; short?: string; fontSize?: number }
> = {
  865705428: { text: "C-Block (Admin)", short: "C-Block", fontSize: 7.5 },
  865705453: { text: "A-Block", fontSize: 7.5 },
  1552990595: { text: "A-Block", fontSize: 7.5 },
  1429001827: { text: "E-Block", fontSize: 7.5 },
  865705476: { text: "F-Block", fontSize: 7.5 },
  1429335693: { text: "G-Block", fontSize: 7.5 },
  865705478: { text: "Library (I)", fontSize: 7 },
  865705456: { text: "N-Block / Gym", short: "Gym", fontSize: 6.5 },
  865705479: { text: "Indoor (R)", fontSize: 6.5 },
  865705433: { text: "L / Maint.", fontSize: 6.2 },
  1429001829: { text: "Brahmam Hall", fontSize: 6.2 },
  1429001828: { text: "FC-1", fontSize: 6.2 },
  865705450: { text: "FC-2", fontSize: 6.2 },
  865705447: { text: "Hostel", fontSize: 6.5 },
};

function zoneFree(z: Zone, data: Data): number | null {
  if (z.emergency) return 0;
  if (z.capacity > 0) {
    const stale = !z.seen || data.ts - z.seen > Math.max(90, data.interval * 3);
    if (stale || z.measured === null) return null;
    return Math.max(0, z.capacity - z.measured);
  }
  const slots = data.slots.filter((s) => s.zone === z.id && !s.restricted);
  if (!slots.length) return null;
  if (slots.every((s) => s.stale || s.status === "unknown")) return null;
  return slots.filter((s) => !s.reserved && s.status === "available").length;
}

export function PsgcasMap({ data }: { data: Data }) {
  const [zoom, setZoom] = useState<"core" | "full">("core");
  const zoneMap = new Map(data.zones.map((z) => [z.id, z]));
  const z1 = zoneMap.get("Z1");
  const z3 = zoneMap.get("Z3");
  const z1Full = z1 ? zoneFree(z1, data) === 0 : false;
  const z3Full = z3 ? zoneFree(z3, data) === 0 : false;

  const jumpTo = (id: string) => {
    const el = document.getElementById("zone-" + id);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700/80 dark:bg-slate-900/60">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <strong className="text-xs font-semibold">
          PSGCAS Campus Map · Z1–Z4
        </strong>
        <div className="flex gap-1" role="group" aria-label="Map view">
          {(["core", "full"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={zoom === mode}
              onClick={() => setZoom(mode)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                zoom === mode
                  ? "bg-blue-700 text-white"
                  : "border border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {mode === "core" ? "Parking Core" : "Full Campus"}
            </button>
          ))}
        </div>
      </div>

      <svg
        viewBox={zoom === "core" ? "148 56 436 330" : "116 20 568 524"}
        className="h-auto w-full rounded-lg bg-slate-100 dark:bg-slate-950"
        role="img"
        aria-label="OpenStreetMap layout of PSG College of Arts and Science showing zones Z1 to Z4 and overflow routing"
      >
        <defs>
          <marker
            id="osmOverflow"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
          </marker>
          <marker
            id="osmOverflowMuted"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" fillOpacity="0.6" />
          </marker>
        </defs>

        <polygon
          points={psgcasMapData.campusBoundary}
          fill="#ecfdf5"
          stroke="#cbd5e1"
          strokeWidth="1.5"
        />

        {psgcasMapData.avinashiRoad.map((seg) => (
          <polyline
            key={seg.id}
            points={seg.pts}
            fill="none"
            stroke="#475569"
            strokeWidth="14"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        <text
          x="230"
          y="148"
          transform="rotate(-39 230 148)"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="8.5"
          fontWeight="700"
        >
          Avinashi Road (NH 544)
        </text>

        {psgcasMapData.internalRoads.map((pts, i) => (
          <polyline
            key={i}
            points={pts}
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {psgcasMapData.pitches.map((p) => (
          <polygon
            key={p.id}
            points={p.points}
            fill="#bbf7d0"
            fillOpacity="0.55"
            stroke="#22c55e"
            strokeOpacity="0.4"
            strokeWidth="1"
          />
        ))}

        {psgcasMapData.buildings
          .filter((b) => b.id !== 865705480)
          .map((b) => {
            const lbl = BUILDING_LABELS[b.id];
            return (
              <g key={b.id}>
                <polygon
                  points={b.points}
                  fill="#e2e8f0"
                  stroke="#94a3b8"
                  strokeWidth="0.8"
                />
                {lbl && (
                  <text
                    x={b.center[0]}
                    y={b.center[1] + 2}
                    textAnchor="middle"
                    fill="#334155"
                    fontWeight="600"
                    style={{ fontSize: `${lbl.fontSize ?? 6.5}px` }}
                  >
                    {zoom === "full" && lbl.short ? lbl.short : lbl.text}
                  </text>
                )}
              </g>
            );
          })}

        <path
          d="M 358 148 L 456 144 L 502 180 L 516 205"
          fill="none"
          stroke={z1Full ? "#d97706" : "#2563eb"}
          strokeOpacity={z1Full ? 1 : 0.5}
          strokeWidth={z1Full ? 2.4 : 1.5}
          strokeDasharray="5 3"
          markerEnd={z1Full ? "url(#osmOverflow)" : "url(#osmOverflowMuted)"}
        />
        {z1Full && (
          <g>
            <rect x="424" y="132" width="54" height="14" rx="4" fill="#d97706" />
            <text
              x="451"
              y="141.5"
              textAnchor="middle"
              fill="#fff"
              fontSize="6.5"
              fontWeight="700"
            >
              Z1 → Z2
            </text>
          </g>
        )}

        <path
          d="M 372 180 L 302 174"
          fill="none"
          stroke={z3Full ? "#d97706" : "#64748b"}
          strokeOpacity={z3Full ? 1 : 0.5}
          strokeWidth={z3Full ? 2.2 : 1.2}
          strokeDasharray="3 3"
          markerEnd={z3Full ? "url(#osmOverflow)" : undefined}
        />

        {data.zones.map((z) => {
          const geom = ZONE_OSM_POLY[z.id];
          if (!geom) return null;
          const free = zoneFree(z, data);
          const full = free === 0;
          const fill = z.emergency || full ? "#ef4444" : z.audience === "faculty" ? "#64748b" : "#2563eb";
          const badge = full ? "FULL" : free === null ? "?" : String(free);
          return (
            <g
              key={z.id}
              onClick={() => jumpTo(z.id)}
              style={{ cursor: "pointer" }}
              role="button"
              tabIndex={0}
              aria-label={`${z.id} ${z.name}, ${badge} free, ${z.audience}`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  jumpTo(z.id);
                }
              }}
            >
              <polygon
                points={geom.points}
                fill={fill}
                fillOpacity="0.32"
                stroke={fill}
                strokeWidth="1.8"
              />
              <g transform={`translate(${geom.pinX}, ${geom.pinY})`}>
                <rect
                  x="-26"
                  y="-12"
                  width="52"
                  height="22"
                  rx="5"
                  fill={full ? "#b91c1c" : "#0f172a"}
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
                <text
                  x="0"
                  y="-1.5"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="8.2"
                  fontWeight="700"
                >
                  {z.id} · {badge}
                </text>
                <text
                  x="0"
                  y="6.8"
                  textAnchor="middle"
                  fill="#cbd5e1"
                  fontSize="5.4"
                  fontWeight="600"
                >
                  {z.audience === "faculty" ? "FACULTY" : "ALL"}
                </text>
              </g>
            </g>
          );
        })}

        {psgcasMapData.mainGate && (
          <g
            transform={`translate(${psgcasMapData.mainGate[0]}, ${psgcasMapData.mainGate[1]})`}
          >
            <rect x="-24" y="-22" width="48" height="13" rx="3" fill="#0f172a" />
            <text
              x="0"
              y="-13"
              textAnchor="middle"
              fill="#fff"
              fontSize="6.4"
              fontWeight="700"
            >
              Main Gate
            </text>
            <circle r="3.8" fill="#2563eb" stroke="#fff" strokeWidth="1.3" />
          </g>
        )}

        {psgcasMapData.backGate && zoom === "full" && (
          <g
            transform={`translate(${psgcasMapData.backGate[0]}, ${psgcasMapData.backGate[1]})`}
          >
            <circle r="3.5" fill="#334155" stroke="#fff" strokeWidth="1.2" />
            <text x="6" y="2.5" fill="#334155" fontSize="6.5" fontWeight="700">
              Back Gate
            </text>
          </g>
        )}
      </svg>

      <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-[11px] opacity-75">
        <span>Click any zone to jump to its bays · Overflow: Z1 → Z2, Z3 → Z4</span>
        <span>© OpenStreetMap</span>
      </div>
    </div>
  );
}
