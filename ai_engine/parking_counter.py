"""Region counts are snapshots. Do not sum a vehicle once per frame."""

import cv2
import numpy as np
from slot_mapper import contours


def count_zone(frames, region, shape, two_only=True):
    points = contours([dict(id="region", polygon=region)], shape)["region"]
    counts = []
    for detections in frames[-5:]:
        count = 0
        for d in detections:
            if two_only and d["vehicle"] not in ("bicycle", "motorcycle"):
                continue
            x, y, r, b = d["box"]
            if (
                cv2.pointPolygonTest(points, ((x + r) / 2, y + 0.8 * (b - y)), False)
                >= 0
            ):
                count += 1
        counts.append(count)
    if not counts:
        raise ValueError("No frames")
    return int(np.ceil(np.median(counts)))


def track_clip(batch, shape):
    """Fresh ByteTrack per clip, outside the GPU allocation. No cross-request IDs."""
    from types import SimpleNamespace
    from ultralytics.trackers.byte_tracker import BYTETracker
    from ultralytics.engine.results import Boxes

    options = SimpleNamespace(
        track_high_thresh=0.25,
        track_low_thresh=0.1,
        new_track_thresh=0.25,
        track_buffer=30,
        match_thresh=0.8,
        fuse_score=True,
    )
    tracker = BYTETracker(options, frame_rate=5)
    labels = ["bicycle", "motorcycle", "car", "bus", "truck"]
    for detections in batch:
        rows = [
            [*d["box"], d["confidence"], labels.index(d["vehicle"])] for d in detections
        ]
        boxes = Boxes(np.array(rows, dtype=np.float32).reshape((-1, 6)), shape[:2])
        for tracked in tracker.update(boxes):
            index = int(tracked[-1])
            if 0 <= index < len(detections):
                detections[index]["track"] = int(tracked[4])
    return batch
