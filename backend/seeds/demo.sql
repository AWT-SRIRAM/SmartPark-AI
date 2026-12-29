INSERT OR IGNORE INTO parking_zones(id,name,x,y) VALUES ('Z1','Near Main Gate',82,244),('Z2','Behind L-Block',64,64),('Z3','Q-Block Underground',288,222),('Z4','Near Gym / N-Block',468,64);
INSERT OR IGNORE INTO cameras(zone,name,source) SELECT id,name||' camera','webcam' FROM parking_zones;
WITH RECURSIVE nums(i) AS (VALUES(0) UNION ALL SELECT i+1 FROM nums WHERE i<23),
grid AS (SELECT id zone,i,0.02+(i%8)*0.12 x,0.05+(i/8)*0.32 y FROM parking_zones, nums WHERE id IN ('Z1','Z2','Z3','Z4'))
INSERT OR IGNORE INTO parking_slots(id,zone,vehicle,restricted,polygon)
 SELECT zone||printf('%02d',i+1),zone,iif(i>=16,'two','four'),i=7,
 json_array(json_array(x,y),json_array(x+.1,y),json_array(x+.1,y+.23),json_array(x,y+.23)) FROM grid;
INSERT INTO notifications(message) SELECT 'Campus demo ready. Check the data source before travelling.' WHERE NOT EXISTS(SELECT 1 FROM notifications);
WITH RECURSIVE times(n) AS (VALUES(24) UNION ALL SELECT n-1 FROM times WHERE n>1),
samples AS MATERIALIZED (SELECT id,n,8+abs(random()%12) o FROM parking_zones,times WHERE NOT EXISTS(SELECT 1 FROM parking_history))
INSERT INTO parking_history(zone,ts,available,occupied,unknown,mode)
 SELECT id,unixepoch()-n*3600,23-o,o,0,'simulation' FROM samples;
