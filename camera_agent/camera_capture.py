"""Run only with authorization. Local camera address and token never enter frame payloads."""

import base64
import json
import os
import time
from collections import deque
from urllib.parse import urlsplit

import cv2
import numpy as np
import requests


def load_privacy_masks():
    """Load normalized [0..1] polygon masks from PRIVACY_MASKS_JSON env var."""
    raw = os.getenv("PRIVACY_MASKS_JSON", "[]")
    data = json.loads(raw)
    return data if isinstance(data, list) else []


def apply_privacy_masks(frame, masks):
    """Black out public roads and pedestrian walkways before JPEG encoding."""
    if not masks:
        return frame
    h, w = frame.shape[:2]
    masked = frame.copy()
    for poly in masks:
        if not isinstance(poly, list) or len(poly) < 3:
            continue
        pts = np.rint(np.asarray(poly, dtype=np.float32) * [w - 1, h - 1]).astype(
            np.int32
        )
        cv2.fillPoly(masked, [pts], color=(0, 0, 0))
    return masked


def encode(frame, masks=None):
    if masks:
        frame = apply_privacy_masks(frame, masks)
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
    privacy_masks = load_privacy_masks()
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
                    frames.append(encode(frame, privacy_masks))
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
