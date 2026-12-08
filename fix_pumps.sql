-- Normalize duplicate/inconsistent petrol pump names in rs_transport_db
START TRANSACTION;

-- 1. Ensure canonical pumps exist
INSERT IGNORE INTO pumps (id, name, is_active) VALUES (UUID(), 'CJ OILS', 1);
INSERT IGNORE INTO pumps (id, name, is_active) VALUES (UUID(), 'IOC PUMP ROMANA', 1);
INSERT IGNORE INTO pumps (id, name, is_active) VALUES (UUID(), 'SAMANDEEP ONENESS', 1);

-- 2. Reassign fuel_transactions from variant names to canonical names
UPDATE fuel_transactions ft
JOIN pumps p_old ON ft.pump_id = p_old.id
JOIN pumps p_new ON p_new.name = 'CJ OILS'
SET ft.pump_id = p_new.id
WHERE p_old.name IN ('CJ OIL');

UPDATE fuel_transactions ft
JOIN pumps p_old ON ft.pump_id = p_old.id
JOIN pumps p_new ON p_new.name = 'IOC PUMP ROMANA'
SET ft.pump_id = p_new.id
WHERE p_old.name IN ('ROMANA');

UPDATE fuel_transactions ft
JOIN pumps p_old ON ft.pump_id = p_old.id
JOIN pumps p_new ON p_new.name = 'SAMANDEEP ONENESS'
SET ft.pump_id = p_new.id
WHERE p_old.name IN ('SAMANDEEP', 'SAMANDIP');

INSERT IGNORE INTO pumps (id, name, is_active) VALUES (UUID(), 'SODHI PUMP', 1);
UPDATE fuel_transactions ft
JOIN pumps p_old ON ft.pump_id = p_old.id
JOIN pumps p_new ON p_new.name = 'SODHI PUMP'
SET ft.pump_id = p_new.id
WHERE p_old.name IN ('SODHI');

INSERT IGNORE INTO pumps (id, name, is_active) VALUES (UUID(), 'USTAT ENERGY MUDKI', 1);
UPDATE fuel_transactions ft
JOIN pumps p_old ON ft.pump_id = p_old.id
JOIN pumps p_new ON p_new.name = 'USTAT ENERGY MUDKI'
SET ft.pump_id = p_new.id
WHERE p_old.name IN ('USTAT');

INSERT IGNORE INTO pumps (id, name, is_active) VALUES (UUID(), 'BAJAJ IOC', 1);
UPDATE fuel_transactions ft
JOIN pumps p_old ON ft.pump_id = p_old.id
JOIN pumps p_new ON p_new.name = 'BAJAJ IOC'
SET ft.pump_id = p_new.id
WHERE p_old.name IN ('BAJAJ');

INSERT IGNORE INTO pumps (id, name, is_active) VALUES (UUID(), 'JASKIRAT HP', 1);
UPDATE fuel_transactions ft
JOIN pumps p_old ON ft.pump_id = p_old.id
JOIN pumps p_new ON p_new.name = 'JASKIRAT HP'
SET ft.pump_id = p_new.id
WHERE p_old.name IN ('JASKIRAT');

INSERT IGNORE INTO pumps (id, name, is_active) VALUES (UUID(), 'NIL', 1);
UPDATE fuel_transactions ft
JOIN pumps p_old ON ft.pump_id = p_old.id
JOIN pumps p_new ON p_new.name = 'NIL'
SET ft.pump_id = p_new.id
WHERE p_old.name IN ('GB1786 CHO KATE');

-- 3. Remove orphaned duplicate pump rows
DELETE FROM pumps WHERE name IN ('CJ OIL', 'ROMANA', 'SAMANDEEP', 'SAMANDIP', 'SODHI', 'USTAT', 'BAJAJ', 'JASKIRAT', 'GB1786 CHO KATE');

COMMIT;
