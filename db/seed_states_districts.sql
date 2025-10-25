-- db/seed_states_districts.sql (Uttar Pradesh example skeleton)
INSERT INTO state(code, name) VALUES ('UP', 'Uttar Pradesh');

-- Prepare a CSV districts_up.csv with columns: code,name
-- Example minimal rows (replace with full UP list):
-- 001,Agra
-- 002,Aligarh
-- 003,Prayagraj
-- Use \copy for performance:
-- \copy district(state_id, code, name) FROM 'districts_up.csv' WITH CSV HEADER
