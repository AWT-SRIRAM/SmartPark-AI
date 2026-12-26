-- Keep a reference to the approved version, without duplicating personal data.
ALTER TABLE reservations ADD COLUMN profile_revision TEXT;
CREATE TRIGGER record_revision AFTER INSERT ON reservations BEGIN
 UPDATE reservations SET profile_revision=(SELECT revision FROM identity_verifications WHERE user_id=NEW.user_id)
 WHERE id=NEW.id;
END;
