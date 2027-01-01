import { useEffect, useState } from "react";
import { api } from "../api/client";
export type User = {
  id: number;
  name: string;
  role: string;
  email: string;
  vehicle: string;
  active: number;
};
export type Zone = {
  id: string;
  name: string;
  x: number;
  y: number;
  audience: string;
  capacity: number;
  emergency: number;
  surveyed: number;
  region: string;
  measured: number | null;
  seen: number | null;
  overflow_to?: string | null;
};
export type Slot = {
  id: string;
  zone: string;
  status: string;
  restricted: number;
  reserved: number;
  vehicle: string;
  stale: boolean;
  polygon: number[][];
};
export type Data = {
  zones: Zone[];
  gates: { id: string; name: string; x: number; y: number }[];
  poll: number;
  slots: Slot[];
  mode: string;
  cameras: number;
  ts: number;
  interval: number;
  summary: {
    total: number;
    occupied: number;
    available: number;
    restricted: number;
    reserved: number;
    unknown: number;
    utilization: number | null;
  };
  recommendation: { id: string; zone: string; distance: number } | null;
};
export type Sample = {
  ts: number;
  available: number;
  occupied: number;
  unknown: number;
  mode: string;
  zone: string;
};
export function useFeed(path: string, version: number) {
  const [state, set] = useState<{
    data: Data;
    history: Sample[];
    path: string;
  }>();
  const [error, err] = useState(false);
  useEffect(() => {
    let stopped = false,
      timer: number;
    let interval = 15000;
    async function read() {
      try {
        const [parking, hist] = await Promise.all([
          api.get("/api/parking?" + path),
          api.get("/api/history?" + path),
        ]);
        if (!stopped) {
          interval = (parking.data.poll || 15) * 1000;
          set({ data: parking.data, history: hist.data, path });
          err(false);
        }
      } catch {
        if (!stopped) err(true);
      } finally {
        if (!stopped) timer = window.setTimeout(read, interval);
      }
    }
    if (path) read();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [path, version]);
  return { state: state?.path === path ? state : undefined, error };
}
