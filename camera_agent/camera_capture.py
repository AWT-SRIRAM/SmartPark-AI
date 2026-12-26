"""Run only with authorization. Local camera address and token never enter frame payloads."""

import base64
import os
import time
from collections import deque
from urllib.parse import urlsplit

import cv2
import requests


def encode(frame):
    h, w = frame.shape[:2]
    scale = min(1, 960 / max(h, w))
    image = cv2.resize(frame, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    ok, encoded = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, 72])
    if not ok:
        raise ValueError("JPEG encoding failed")
    return base64.b64encode(encoded).decode("ascii")


def main():
    if os.getenv("APPROVED_DEMO") != "YES":
        raise SystemExit(
            "Set APPROVED_DEMO=YES only for approved, non-identifying demonstration media"
        )
    endpoint = os.environ["WORKER_URL"].rstrip("/")
    url = urlsplit(endpoint)
    if url.scheme != "https" and url.hostname not in ("localhost", "127.0.0.1"):
        raise ValueError("HTTPS required")
    source = os.getenv("CAMERA_SOURCE", "0")
    key = os.environ["CAMERA_KEY"]
    zone = os.environ["PARKING_ZONE"]
    delay = max(5, min(120, int(os.getenv("SAMPLE_SECONDS", "15"))))
    frames = deque(maxlen=3)
    cap = None
    try:
        while True:
            try:
                if cap is None:
                    cap = cv2.VideoCapture(
                        int(source) if source.isdecimal() else source
                    )
                    cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
                ok, frame = cap.read()
                if not ok:
                    cap.release()
                    cap = None
                    frames.clear()
                    print("Camera offline. Readings will expire.")
                else:
                    frames.append(encode(frame))
                    result = requests.post(
                        endpoint + "/agent",
                        headers={"Authorization": "Bearer " + key},
                        json={"zone": zone, "mode": "webcam", "frames": list(frames)},
                        timeout=80,
                        allow_redirects=False,
                    )
                    if result.status_code in (401, 403):
                        raise SystemExit("Check camera authorization")
                    print("Sample", result.status_code)
            except (requests.RequestException, cv2.error, ValueError):
                print("Capture or inference unavailable, retrying")
                frames.clear()
            time.sleep(delay)
    finally:
        if cap is not None:
            cap.release()


if __name__ == "__main__":
    main()
