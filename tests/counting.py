from pathlib import Path
import sys

sys.path.insert(0, str(Path("ai_engine").resolve()))
from parking_counter import count_zone, track_clip

region = [[0, 0], [0.5, 0], [0.5, 1], [0, 1]]
bike = dict(box=[5, 5, 25, 30], confidence=0.92, vehicle="motorcycle")
car = dict(box=[30, 0, 40, 25], confidence=0.95, vehicle="car")
other = dict(box=[65, 5, 95, 30], confidence=0.96, vehicle="bicycle")
d = [bike, car, other]
assert count_zone([d, [], d], region, (100, 100)) == 1
assert count_zone([d], region, (100, 100), False) == 2
batch = track_clip([[bike.copy()], [bike.copy()], []], (100, 100))
assert batch[0][0]["track"] == batch[1][0]["track"]
print("Region classification, temporal counting and clip tracking passed")
