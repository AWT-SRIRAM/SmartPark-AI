import type { Sample } from "../hooks/useFeed";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
export default function Trend({ history }: { history: Sample[] }) {
  const samples = new Map<number, number>();
  for (const h of history)
    samples.set(h.ts, (samples.get(h.ts) || 0) + h.occupied);
  const items = [...samples]
    .slice(0, 24)
    .reverse()
    .map(([t, occupied]) => ({
      time: new Date(t * 1000).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      occupied,
    }));
  return (
    <section className="panel">
      <h2>Occupancy trend</h2>
      <p>Occupied spaces · Last {items.length} readings</p>
      {!items.length ? (
        <p>Waiting for readings</p>
      ) : (
        <div className="mt-5 h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={items} margin={{ left: -24, right: 12, top: 6 }}>
              <defs>
                <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#4770ff" stopOpacity=".32" />
                  <stop offset="1" stopColor="#4770ff" stopOpacity=".01" />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="var(--line)"
                strokeDasharray="4 4"
              />
              <XAxis
                dataKey="time"
                minTickGap={24}
                tick={{ fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{ background: "var(--paper)", borderRadius: 10 }}
              />
              <Area
                dataKey="occupied"
                type="monotone"
                stroke="#4770ff"
                fill="url(#fill)"
                strokeWidth={3}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
