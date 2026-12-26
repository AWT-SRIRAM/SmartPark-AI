-- Existing user keys, roles, sessions and child foreign keys remain intact.
ALTER TABLE users ADD COLUMN campus_role TEXT CHECK(campus_role IS NULL OR (campus_role IN ('guest','security') AND role='student'));
ALTER TABLE parking_zones ADD COLUMN audience TEXT NOT NULL DEFAULT 'all' CHECK(audience IN ('student','faculty','guest','all'));
ALTER TABLE parking_zones ADD COLUMN capacity INTEGER NOT NULL DEFAULT 0 CHECK(capacity BETWEEN 0 AND 5000);
ALTER TABLE parking_zones ADD COLUMN region TEXT NOT NULL DEFAULT '[[0,0],[1,0],[1,1],[0,1]]' CHECK(json_valid(region));
ALTER TABLE parking_zones ADD COLUMN measured INTEGER;
ALTER TABLE parking_zones ADD COLUMN seen INTEGER;
ALTER TABLE parking_zones ADD COLUMN emergency INTEGER NOT NULL DEFAULT 0 CHECK(emergency IN (0,1));
ALTER TABLE parking_zones ADD COLUMN surveyed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE system_settings ADD COLUMN grace INTEGER NOT NULL DEFAULT 15;
ALTER TABLE system_settings ADD COLUMN opens INTEGER NOT NULL DEFAULT 0;
ALTER TABLE system_settings ADD COLUMN closes INTEGER NOT NULL DEFAULT 24;
ALTER TABLE system_settings ADD COLUMN poll INTEGER NOT NULL DEFAULT 15;
CREATE TABLE entrances(id TEXT PRIMARY KEY,name TEXT NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL);
INSERT INTO entrances VALUES('north','North gate',150,0),('west','West gate',0,110),('east','East gate',300,120);
CREATE TABLE identity_verifications(
 user_id INTEGER PRIMARY KEY REFERENCES users(id),status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected','resubmitted','expired')),
 revision TEXT UNIQUE NOT NULL,contact TEXT,document TEXT,submitted INTEGER NOT NULL,expires INTEGER NOT NULL,reviewer INTEGER REFERENCES users(id),note TEXT);
CREATE TABLE student_profiles(user_id INTEGER PRIMARY KEY REFERENCES users(id),details TEXT NOT NULL);
CREATE TABLE faculty_profiles(user_id INTEGER PRIMARY KEY REFERENCES users(id),details TEXT NOT NULL);
CREATE TABLE guest_profiles(user_id INTEGER PRIMARY KEY REFERENCES users(id),details TEXT NOT NULL,arrival INTEGER,departure INTEGER);
CREATE TABLE driving_licenses(user_id INTEGER PRIMARY KEY REFERENCES users(id),details TEXT NOT NULL);
CREATE TABLE vehicles(user_id INTEGER PRIMARY KEY REFERENCES users(id),fingerprint TEXT NOT NULL,details TEXT NOT NULL,kind TEXT CHECK(kind IN ('two','four')));
CREATE TABLE reservations(
 id TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),vehicle TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('two','four')),
 zone TEXT NOT NULL REFERENCES parking_zones(id),slot TEXT REFERENCES parking_slots(id),
 start INTEGER NOT NULL,finish INTEGER NOT NULL CHECK(finish>start),deadline INTEGER NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('pending','approved','cancelled','rejected','expired','inside','leaving','completed')),
 created INTEGER DEFAULT(unixepoch()),reminded INTEGER DEFAULT 0);
CREATE INDEX windows ON reservations(zone,status,start,finish);
CREATE INDEX vehicle_times ON reservations(vehicle,start,finish);
CREATE INDEX owner_times ON reservations(user_id,start);
CREATE TABLE parking_passes(booking TEXT PRIMARY KEY REFERENCES reservations(id),nonce TEXT UNIQUE NOT NULL,used INTEGER);
CREATE TABLE check_in_out(booking TEXT PRIMARY KEY REFERENCES reservations(id),entry INTEGER NOT NULL,officer INTEGER REFERENCES users(id),confirmed INTEGER,exit INTEGER,departure_count INTEGER);
CREATE TABLE audit_logs(id INTEGER PRIMARY KEY,actor INTEGER REFERENCES users(id),action TEXT NOT NULL,subject TEXT NOT NULL,ts INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE TABLE incidents(id INTEGER PRIMARY KEY,zone TEXT REFERENCES parking_zones(id),slot TEXT REFERENCES parking_slots(id),reason TEXT NOT NULL,ts INTEGER DEFAULT(unixepoch()),resolved INTEGER);
CREATE TABLE agent_keys(zone TEXT PRIMARY KEY REFERENCES parking_zones(id) ON DELETE CASCADE,digest TEXT NOT NULL);
CREATE TABLE survey(id INTEGER PRIMARY KEY,zone TEXT NOT NULL REFERENCES parking_zones(id),observed INTEGER NOT NULL,manual INTEGER NOT NULL,automatic INTEGER,source TEXT NOT NULL,latency INTEGER,display INTEGER);
CREATE VIEW open_bookings AS SELECT * FROM reservations WHERE status IN ('inside','leaving') OR (status IN ('pending','approved') AND deadline>unixepoch());
-- Each insert runs all checks under SQLite's write lock. Half-open intervals allow adjacent bookings.
CREATE TRIGGER reserve_guard BEFORE INSERT ON reservations BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM identity_verifications i JOIN users u ON u.id=i.user_id JOIN vehicles v ON v.user_id=u.id JOIN parking_zones z ON z.id=NEW.zone
  WHERE i.user_id=NEW.user_id AND i.status='approved' AND i.expires>=NEW.finish AND u.active=1 AND v.fingerprint=NEW.vehicle AND v.kind=NEW.kind AND z.emergency=0
  AND z.audience IN ('all',coalesce(u.campus_role,u.role)) AND (u.campus_role IS NOT 'guest' OR EXISTS(SELECT 1 FROM guest_profiles g WHERE g.user_id=u.id AND g.arrival<=NEW.start AND g.departure>=NEW.finish)))
  THEN RAISE(ABORT,'campus: verification or zone mismatch') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM open_bookings WHERE (vehicle=NEW.vehicle OR slot=NEW.slot OR user_id=NEW.user_id)
  AND start<NEW.finish AND (finish>NEW.start OR status IN ('inside','leaving'))) THEN RAISE(ABORT,'campus: conflicting booking') END;
 SELECT CASE WHEN NEW.slot IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM parking_slots s JOIN parking_zones z ON z.id=s.zone,system_settings c
  WHERE s.id=NEW.slot AND s.zone=NEW.zone AND z.capacity=0 AND s.vehicle=NEW.kind AND s.restricted=0 AND s.status='available'
  AND s.updated>=unixepoch()-max(90,c.interval*3))
 THEN RAISE(ABORT,'campus: slot unavailable') END;
 SELECT CASE WHEN NEW.slot IS NULL AND NOT EXISTS(
  SELECT 1 FROM parking_zones z,system_settings c WHERE z.id=NEW.zone AND NEW.kind='two' AND z.capacity>0 AND z.seen>=unixepoch()-max(90,c.interval*3)
  AND z.measured<z.capacity AND
  z.capacity>z.measured+(SELECT count(*) FROM open_bookings r WHERE r.zone=z.id AND r.start<NEW.finish AND r.finish>NEW.start AND r.status IN ('pending','approved'))
  AND z.capacity>(SELECT count(*) FROM open_bookings r WHERE r.zone=z.id AND r.start<NEW.finish AND (r.finish>NEW.start OR r.status IN ('inside','leaving'))))
 THEN RAISE(ABORT,'campus: capacity unavailable') END;
END;
CREATE TRIGGER reserve_pass AFTER INSERT ON reservations BEGIN
 INSERT INTO parking_passes(booking,nonce) VALUES(NEW.id,lower(hex(randomblob(16))));
 INSERT INTO audit_logs(actor,action,subject) VALUES(NEW.user_id,'reservation.created',NEW.id);
END;
CREATE TRIGGER book_notice AFTER UPDATE OF status ON reservations WHEN OLD.status<>NEW.status BEGIN
 INSERT INTO notifications(user_id,message) VALUES(NEW.user_id,'Booking '||coalesce(NEW.slot,NEW.zone)||' · '||NEW.status);
END;
CREATE TRIGGER consume BEFORE UPDATE OF used ON parking_passes WHEN NEW.used IS NOT NULL BEGIN
 SELECT CASE WHEN OLD.used IS NOT NULL OR NOT EXISTS(SELECT 1 FROM reservations r JOIN users u ON u.id=r.user_id JOIN identity_verifications i ON i.user_id=u.id
 WHERE r.id=NEW.booking AND r.status='approved' AND r.start<=unixepoch() AND r.deadline>unixepoch() AND u.active=1 AND i.status='approved' AND i.expires>unixepoch())
 THEN RAISE(ABORT,'campus: expired, early or used pass') END;
 UPDATE reservations SET status='inside' WHERE id=NEW.booking;
END;
CREATE TRIGGER arrival_record AFTER UPDATE OF used ON parking_passes WHEN NEW.used IS NOT NULL BEGIN
 INSERT INTO check_in_out(booking,entry) VALUES(NEW.booking,NEW.used);
END;
CREATE TRIGGER remind AFTER UPDATE OF reminded ON reservations WHEN NEW.reminded=1 BEGIN
 INSERT INTO notifications(user_id,message) VALUES(NEW.user_id,'Parking time ending soon · '||coalesce(NEW.slot,NEW.zone));
END;
CREATE TRIGGER release_bay AFTER UPDATE OF status ON parking_slots WHEN NEW.status='available' BEGIN
 UPDATE reservations SET status='completed' WHERE slot=NEW.id AND status='leaving' AND EXISTS(SELECT 1 FROM check_in_out WHERE booking=reservations.id AND exit<=NEW.updated);
END;
CREATE TRIGGER release_zone AFTER UPDATE OF measured ON parking_zones WHEN NEW.measured<OLD.measured BEGIN
 UPDATE reservations SET status='completed' WHERE id IN (SELECT r.id FROM reservations r JOIN check_in_out x ON x.booking=r.id WHERE r.zone=NEW.id AND r.status='leaving' AND x.exit<=NEW.seen ORDER BY x.exit LIMIT (OLD.measured-NEW.measured));
END;
CREATE TRIGGER freeze_identity BEFORE UPDATE OF revision ON identity_verifications WHEN EXISTS(SELECT 1 FROM open_bookings WHERE user_id=OLD.user_id) BEGIN
 SELECT RAISE(ABORT,'campus: finish active bookings first');
END;
