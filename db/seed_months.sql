-- db/seed_months.sql
WITH months AS (
  SELECT to_char(d, 'YYYYMM')::int AS yyyymm
  FROM generate_series('2023-04-01'::date, now()::date, interval '1 month') d
)
INSERT INTO month_dim(yyyymm)
SELECT yyyymm FROM months
ON CONFLICT (yyyymm) DO NOTHING;
