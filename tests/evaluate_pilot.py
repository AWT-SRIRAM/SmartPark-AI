"""Aggregate anonymous, paired observations. Run without arguments for a self-test."""

import csv
from statistics import mean
import sys
import math


def evaluate(rows):
    counts, bays, latency, display = [], [], [], []
    unknown = 0
    for r in rows:
        if r["unit"] not in ("bay", "count"):
            raise ValueError("unit must be count or bay")
        if r["automatic"] in ("", "unknown"):
            unknown += 1
            continue
        a, b = int(r["manual"]), int(r["automatic"])
        if min(a, b) < 0 or (r["unit"] == "bay" and max(a, b) > 1):
            raise ValueError("invalid reading")
        if r["unit"] == "bay":
            bays.append(a == b)
        else:
            counts.append(abs(a - b))
        for dest, key in ((latency, "inference_ms"), (display, "display_ms")):
            if r[key]:
                ms = int(r[key])
                if ms < 0:
                    raise ValueError("negative time")
                dest.append(ms)

    def p95(values):
        return sorted(values)[math.ceil(0.95 * len(values)) - 1] if values else None

    return dict(
        count_pairs=len(counts),
        count_mae=mean(counts) if counts else None,
        bay_pairs=len(bays),
        bay_accuracy=mean(bays) if bays else None,
        unknown=unknown,
        inference_p95_ms=p95(latency),
        display_p95_ms=p95(display),
    )


if __name__ == "__main__":
    if len(sys.argv) == 1:
        fixture = [
            dict(unit=u, manual=m, automatic=a, inference_ms="10", display_ms="20")
            for u, m, a in [
                ("count", 4, 2),
                ("bay", 0, 0),
                ("bay", 0, 1),
                ("bay", 1, "unknown"),
            ]
        ]
        result = evaluate(fixture)
        assert result == dict(
            count_pairs=1,
            count_mae=2,
            bay_pairs=2,
            bay_accuracy=0.5,
            unknown=1,
            inference_p95_ms=10,
            display_p95_ms=20,
        )
        print("PASS synthetic pilot evaluation fixture")
    else:
        with open(sys.argv[1], encoding="utf-8-sig") as f:
            groups = {}
            for row in csv.DictReader(f):
                groups.setdefault((row["source"], row["zone"]), []).append(row)
        if not groups:
            print("No observations")
        for group, rows in groups.items():
            print(group, evaluate(rows))
