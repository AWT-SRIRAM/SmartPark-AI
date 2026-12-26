-- Recheck availability at the gate, inside the same write as pass consumption.
CREATE TRIGGER entry_capacity BEFORE UPDATE OF used ON parking_passes WHEN NEW.used IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM reservations r JOIN parking_zones z ON z.id=r.zone
  CROSS JOIN system_settings c LEFT JOIN parking_slots s ON s.id=r.slot
  WHERE r.id=NEW.booking AND z.emergency=0 AND NOT EXISTS(
   SELECT 1 FROM reservations b WHERE b.status IN ('inside','leaving')
    AND (b.slot=r.slot OR b.vehicle=r.vehicle OR b.user_id=r.user_id) AND b.id<>r.id)
  AND ((r.slot IS NOT NULL AND s.zone=r.zone AND s.restricted=0 AND s.status='available'
     AND s.updated>=unixepoch()-max(90,c.interval*3))
    OR (r.slot IS NULL AND z.seen>=unixepoch()-max(90,c.interval*3) AND z.measured<z.capacity
     AND z.capacity>(SELECT count(*) FROM reservations b WHERE b.zone=z.id AND b.status IN ('inside','leaving') AND b.id<>r.id)))
 ) THEN RAISE(ABORT,'campus: check current occupancy with security') END;
END;
CREATE TRIGGER marked_only BEFORE INSERT ON parking_slots WHEN EXISTS(
 SELECT 1 FROM parking_zones WHERE id=NEW.zone AND capacity>0) BEGIN
 SELECT RAISE(ABORT,'campus: unmarked areas cannot contain bays');
END;
CREATE TRIGGER active_bay BEFORE UPDATE OF zone,vehicle,restricted,polygon ON parking_slots
 WHEN EXISTS(SELECT 1 FROM open_bookings WHERE slot=OLD.id) BEGIN
 SELECT RAISE(ABORT,'campus: bay has active bookings');
END;
CREATE TRIGGER invalidate_count AFTER UPDATE OF enabled,source ON cameras
 WHEN (SELECT mode FROM system_settings)!='simulation' BEGIN
 UPDATE parking_zones SET seen=NULL,measured=NULL WHERE id=NEW.zone;
END;
