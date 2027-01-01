-- Automatic overflow routing for PSGCAS zones (Z1 -> Z2, Z3 -> Z4).
ALTER TABLE parking_zones ADD COLUMN overflow_to TEXT REFERENCES parking_zones(id);
UPDATE parking_zones SET overflow_to = 'Z2' WHERE id = 'Z1';
UPDATE parking_zones SET overflow_to = 'Z4' WHERE id = 'Z3';
