import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import type { Data } from "../hooks/useFeed";

function encoded(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(Error("Unable to read file"));
    reader.readAsDataURL(file);
  });
}
export default function Detection({
  data,
  refresh,
}: {
  data: Data;
  refresh: () => void;
}) {
  const [zone, set] = useState(data.zones[0]?.id || ""),
    [image, show] = useState(""),
    [message, msg] = useState(""),
    [live, start] = useState(false);
  const video = useRef<HTMLVideoElement>(null),
    busy = useRef(false);
  async function send(media: { frames: string[] } | { video: string }) {
    if (busy.current) return;
    busy.current = true;
    msg("Waiting for inference…");
    try {
      const { data: r } = await api.post(
        "/api/admin/detect",
        { ...media, mode: data.mode, zone },
        { timeout: 80000 },
      );
      show("data:image/jpeg;base64," + r.annotated);
      msg(
        r.device +
          (r.zone_count === undefined
            ? ""
            : " · " + r.zone_count + " in region") +
          " · " +
          r.counts.occupied +
          " occupied · " +
          r.counts.available +
          " available · " +
          r.counts.unknown +
          " unknown",
      );
      refresh();
    } catch (e) {
      msg((e as Error).message);
    } finally {
      busy.current = false;
    }
  }
  useEffect(() => {
    if (!live || data.mode !== "webcam") return;
    let stream: MediaStream | undefined,
      timer: number,
      stop = false;
    const frames: string[] = [];
    async function connect() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 960 } },
          audio: false,
        });
        if (stop) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.getVideoTracks()[0].onended = () => {
          msg("Camera disconnected. Readings will expire.");
          start(false);
        };
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const canvas = document.createElement("canvas");
        async function sample() {
          if (stop) return;
          if (v.readyState >= 2 && !busy.current) {
            canvas.width = Math.min(960, v.videoWidth);
            canvas.height = Math.round(
              (canvas.width * v.videoHeight) / v.videoWidth,
            );
            canvas
              .getContext("2d")!
              .drawImage(v, 0, 0, canvas.width, canvas.height);
            frames.push(canvas.toDataURL("image/jpeg", 0.72).split(",")[1]);
            if (frames.length > 3) frames.shift();
            await send({ frames });
          }
          if (!stop) timer = window.setTimeout(sample, data.interval * 1000);
        }
        await sample();
      } catch {
        msg("Camera unavailable. Check permissions and connection.");
        start(false);
      }
    }
    connect();
    return () => {
      stop = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [live, zone, data.interval, data.mode]);
  return (
    <section className="panel stack">
      <h2>Camera detection</h2>
      <p>
        Only use authorized footage. Samples go to the Hugging Face Space. Align
        polygons and enable the matching source before scanning.
      </p>
      <select
        aria-label="Detection zone"
        value={zone}
        disabled={live}
        onChange={(e) => {
          set(e.target.value);
          show("");
        }}
      >
        {data.zones.map((z) => (
          <option key={z.id} value={z.id}>
            {z.name}
          </option>
        ))}
      </select>
      {data.mode === "simulation" ? (
        <p>Choose webcam or video in Settings to begin.</p>
      ) : (
        <>
          {data.mode === "webcam" && (
            <>
              <video muted playsInline hidden={!live} ref={video} />
              <button className="primary" onClick={() => start(!live)}>
                {live
                  ? "Stop camera"
                  : "Start camera · every " + data.interval + "s"}
              </button>
            </>
          )}
          {!live && (
            <label>
              {data.mode === "video"
                ? "MP4 · max 30 seconds, 6 MiB"
                : "Single JPEG · max 1 MiB"}
              <input
                type="file"
                accept={data.mode === "video" ? "video/mp4" : "image/jpeg"}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  e.target.value = "";
                  const clip = data.mode === "video";
                  if (
                    f.size > (clip ? 6 : 1) * 1048576 ||
                    f.type !== (clip ? "video/mp4" : "image/jpeg")
                  )
                    return msg("Wrong file type or file too large");
                  try {
                    const content = await encoded(f);
                    await send(
                      clip ? { video: content } : { frames: [content] },
                    );
                  } catch {
                    msg("Unable to read media");
                  }
                }}
              />
            </label>
          )}
        </>
      )}
      <p role="status">{message}</p>
      {image && (
        <img alt="Detected vehicles and configured spaces" src={image} />
      )}
    </section>
  );
}
