import base64
import os
from functools import lru_cache
import tempfile
import time
import cv2
import numpy as np
from occupancy import smooth
from parking_counter import count_zone, track_clip
from slot_mapper import contours

if os.environ.get("SPACE_ID"):
    import spaces


@lru_cache(maxsize=2)
def model(device):
    from ultralytics import YOLO

    return YOLO(os.getenv("MODEL_WEIGHTS", "yolov8n.pt")).to(device)


def infer(frames, threshold, device):
    results = model(device).predict(
        frames,
        conf=threshold,
        classes=[1, 2, 3, 5, 7],
        imgsz=640,
        device=device,
        verbose=False,
    )
    return [
        [
            dict(
                box=[int(x) for x in box.xyxy[0].tolist()],
                vehicle=r.names[int(box.cls.item())],
                confidence=round(float(box.conf.item()), 4),
            )
            for box in r.boxes
        ]
        for r in results
    ]


if os.environ.get("SPACE_ID"):

    @spaces.GPU(duration=35)
    def gpu(frames, threshold):
        return infer(frames, threshold, "cuda:0")


def detect(frames, threshold):
    if os.environ.get("SPACE_ID") and os.getenv("CPU_ONLY") != "1":
        try:
            return gpu(frames, threshold), "ZeroGPU"
        except Exception as exc:
            print("GPU unavailable, using CPU:", type(exc).__name__)
    return infer(frames, threshold, "cpu"), "CPU"


def decode(s, limit):
    if not isinstance(s, str) or len(s) > limit * 4 // 3 + 4:
        raise ValueError("Invalid media size")
    return base64.b64decode(s, validate=True)


def resize(frame):
    if frame is None or min(frame.shape[:2]) < 16 or max(frame.shape[:2]) > 4096:
        raise ValueError("Invalid frame")
    scale = min(1, 960 / max(frame.shape[:2]))
    return cv2.resize(frame, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)


def video_frames(s):
    raw = decode(s, 6 * 1024 * 1024)
    if raw[4:8] != b"ftyp":
        raise ValueError("MP4 required")
    with tempfile.TemporaryDirectory() as d:
        path = os.path.join(d, "input.mp4")
        with open(path, "wb") as f:
            f.write(raw)
        cap = cv2.VideoCapture(path)
        try:
            count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            fps = cap.get(cv2.CAP_PROP_FPS)
            if (
                not cap.isOpened()
                or not 0 < fps <= 120
                or count < 1
                or count / fps > 30
                or max(cap.get(3), cap.get(4)) > 2160
            ):
                raise ValueError("Use a valid MP4 up to 30 seconds and 2160px")
            frames = []
            for index in np.linspace(0, count - 1, min(count, 8), dtype=int):
                cap.set(cv2.CAP_PROP_POS_FRAMES, int(index))
                ok, frame = cap.read()
                if not ok:
                    raise ValueError("Unreadable video frame")
                frames.append(resize(frame))
            return frames
        finally:
            cap.release()


def run(payload, video=False):
    threshold = float(
        payload.get("threshold", os.getenv("CONFIDENCE_THRESHOLD", ".45"))
    )
    if not 0.1 <= threshold <= 1:
        raise ValueError("Invalid threshold")
    if video:
        frames = video_frames(payload["video"])
    else:
        if not 1 <= len(payload["frames"]) <= 3:
            raise ValueError("Supply 1 to 3 frames")
        frames = [
            resize(
                cv2.imdecode(
                    np.frombuffer(decode(s, 1024**2), np.uint8), cv2.IMREAD_COLOR
                )
            )
            for s in payload["frames"]
        ]
    frame = frames[-1]
    if any(f.shape != frame.shape for f in frames):
        raise ValueError("Frame size changed")
    polys = contours(payload.get("slots", []), frame.shape)
    detections, device = detect(frames, threshold)
    if video:
        track_clip(detections, frame.shape)
    region = payload.get("region", [[0, 0], [1, 0], [1, 1], [0, 1]])
    count = count_zone(detections, region, frame.shape, payload.get("two_only", False))
    if "region" in payload:
        outline = contours([dict(id="zone", polygon=region)], frame.shape)["zone"]
        cv2.polylines(frame, [outline], True, (245, 190, 30), 2)
        cv2.putText(frame, f"Zone: {count}", (8, 24), 0, 0.65, (245, 190, 30), 2)
    rows = smooth(polys, detections)
    colors = {
        "available": (69, 205, 54),
        "occupied": (40, 60, 250),
        "unknown": (140, 140, 140),
    }
    for row in rows:
        pts = polys[row["id"]]
        color = colors[row["status"]]
        cv2.polylines(frame, [pts], True, color, 2)
        cv2.putText(frame, str(row["id"])[:12], tuple(pts[0]), 0, 0.5, color, 2)
    for obj in detections[-1]:
        x, y, r, b = obj["box"]
        cv2.rectangle(frame, (x, y), (r, b), (255, 175, 35), 2)
        cv2.putText(
            frame,
            obj["vehicle"] + " " + str(obj["confidence"]),
            (x, max(y - 4, 14)),
            0,
            0.5,
            (255, 175, 35),
            2,
        )
    image = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 78])[1]
    return dict(
        zone_count=count,
        slots=rows,
        counts={k: sum(r["status"] == k for r in rows) for k in colors},
        timestamp=int(time.time()),
        vehicles=detections[-1],
        device=device,
        annotated=base64.b64encode(image).decode("ascii"),
    )
