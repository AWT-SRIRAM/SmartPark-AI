CREATE TABLE users(
 id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL,
 password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('student','faculty','admin')),
 vehicle TEXT NOT NULL DEFAULT 'four' CHECK(vehicle IN ('two','four')),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), created INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE TABLE parking_zones(id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL UNIQUE,x INTEGER NOT NULL,y INTEGER NOT NULL);
CREATE TABLE cameras(id INTEGER PRIMARY KEY,zone TEXT NOT NULL UNIQUE REFERENCES parking_zones(id) ON DELETE CASCADE,
 name TEXT NOT NULL,source TEXT NOT NULL CHECK(source IN ('webcam','video')),enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),last_seen INTEGER);
CREATE TABLE parking_slots(
 id TEXT PRIMARY KEY NOT NULL,zone TEXT NOT NULL REFERENCES parking_zones(id) ON DELETE CASCADE,
 vehicle TEXT NOT NULL CHECK(vehicle IN ('two','four')),restricted INTEGER NOT NULL DEFAULT 0 CHECK(restricted IN(0,1)),
 polygon TEXT NOT NULL CHECK(json_valid(polygon)),status TEXT NOT NULL DEFAULT 'unknown' CHECK(status IN ('available','occupied','unknown')),
 detected TEXT,confidence REAL CHECK(confidence BETWEEN 0 AND 1),updated INTEGER);
CREATE INDEX by_zone ON parking_slots(zone,vehicle,status);
CREATE TABLE parking_history(id INTEGER PRIMARY KEY,zone TEXT NOT NULL REFERENCES parking_zones(id) ON DELETE CASCADE,
 ts INTEGER NOT NULL,available INTEGER NOT NULL,occupied INTEGER NOT NULL,unknown INTEGER NOT NULL,mode TEXT NOT NULL);
CREATE INDEX samples ON parking_history(zone,ts DESC);
CREATE TABLE notifications(id INTEGER PRIMARY KEY,user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,message TEXT NOT NULL,ts INTEGER DEFAULT(unixepoch()));
CREATE INDEX inbox ON notifications(user_id,ts DESC);
CREATE TABLE violations(id INTEGER PRIMARY KEY,slot TEXT NOT NULL REFERENCES parking_slots(id) ON DELETE CASCADE,ts INTEGER NOT NULL,mode TEXT NOT NULL,resolved INTEGER);
CREATE UNIQUE INDEX open_violation ON violations(slot) WHERE resolved IS NULL;
CREATE TABLE prediction_history(id INTEGER PRIMARY KEY,zone TEXT NOT NULL REFERENCES parking_zones(id) ON DELETE CASCADE,
 ts INTEGER NOT NULL,target INTEGER NOT NULL,occupancy REAL NOT NULL CHECK(occupancy BETWEEN 0 AND 100),model TEXT NOT NULL);
CREATE INDEX forecasts ON prediction_history(zone,target);
CREATE TABLE system_settings(id INTEGER PRIMARY KEY CHECK(id=1),mode TEXT NOT NULL CHECK(mode IN ('simulation','video','webcam')),
 interval INTEGER NOT NULL CHECK(interval BETWEEN 5 AND 120),threshold REAL NOT NULL CHECK(threshold BETWEEN 0.1 AND 1),
 demand INTEGER NOT NULL CHECK(demand BETWEEN 0 AND 100),tick INTEGER DEFAULT 0,lease INTEGER DEFAULT 0);
INSERT INTO system_settings(id,mode,interval,threshold,demand) VALUES(1,'simulation',15,0.45,62);
CREATE TABLE rate_limits(key TEXT PRIMARY KEY, hits INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE VIEW zone_counts AS SELECT zone, sum(status='available' AND restricted=0) available,
 sum(status='occupied' AND restricted=0) occupied,sum(status='unknown' AND restricted=0) unknown FROM parking_slots GROUP BY zone;
