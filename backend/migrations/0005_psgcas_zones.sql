-- Migrate legacy A/B/C demo zones to the 4 PSGCAS zones (Z1-Z4).
-- Idempotent: safe on fresh databases already seeded with Z1-Z4.
INSERT OR IGNORE INTO parking_zones(id, name, x, y) VALUES
  ('Z1', 'Near Main Gate', 82, 244),
  ('Z2', 'Behind L-Block', 64, 64),
  ('Z3', 'Q-Block Underground', 288, 222),
  ('Z4', 'Near Gym / N-Block', 468, 64);

-- Ensure any existing legacy A/B/C rows and their dependent demo records are removed cleanly.
DELETE FROM parking_passes WHERE booking IN (SELECT id FROM reservations WHERE zone IN ('A', 'B', 'C'));
DELETE FROM check_in_out WHERE booking IN (SELECT id FROM reservations WHERE zone IN ('A', 'B', 'C'));
DELETE FROM reservations WHERE zone IN ('A', 'B', 'C');
DELETE FROM incidents WHERE zone IN ('A', 'B', 'C') OR slot IN (SELECT id FROM parking_slots WHERE zone IN ('A', 'B', 'C'));
DELETE FROM survey WHERE zone IN ('A', 'B', 'C');
DELETE FROM agent_keys WHERE zone IN ('A', 'B', 'C');
DELETE FROM violations WHERE slot IN (SELECT id FROM parking_slots WHERE zone IN ('A', 'B', 'C'));
DELETE FROM parking_history WHERE zone IN ('A', 'B', 'C');
DELETE FROM prediction_history WHERE zone IN ('A', 'B', 'C');
DELETE FROM parking_slots WHERE zone IN ('A', 'B', 'C');
DELETE FROM cameras WHERE zone IN ('A', 'B', 'C');
DELETE FROM parking_zones WHERE id IN ('A', 'B', 'C');

-- Seed cameras and 24 demo bays per Z1-Z4 zone when missing.
UPDATE parking_zones SET audience = 'all' WHERE id IN ('Z1', 'Z2');
UPDATE parking_zones SET audience = 'faculty' WHERE id IN ('Z3', 'Z4');

INSERT OR IGNORE INTO cameras(zone, name, source)
  SELECT id, name || ' camera', 'webcam' FROM parking_zones WHERE id IN ('Z1', 'Z2', 'Z3', 'Z4');

WITH RECURSIVE nums(i) AS (VALUES(0) UNION ALL SELECT i+1 FROM nums WHERE i<23),
grid AS (
  SELECT id AS zone, i, 0.02+(i%8)*0.12 AS x, 0.05+(i/8)*0.32 AS y
  FROM parking_zones, nums
  WHERE id IN ('Z1', 'Z2', 'Z3', 'Z4')
    AND NOT EXISTS (SELECT 1 FROM parking_slots WHERE zone = parking_zones.id)
)
INSERT OR IGNORE INTO parking_slots(id, zone, vehicle, restricted, polygon)
  SELECT zone || printf('%02d', i+1), zone, iif(i>=16, 'two', 'four'), i=7,
  json_array(json_array(x, y), json_array(x+.1, y), json_array(x+.1, y+.23), json_array(x, y+.23))
  FROM grid;
