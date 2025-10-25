-- db/schema.sql
CREATE TABLE state (
  id SERIAL PRIMARY KEY,
  code VARCHAR(4) UNIQUE NOT NULL,
  name TEXT NOT NULL
);

CREATE TABLE district (
  id SERIAL PRIMARY KEY,
  state_id INT NOT NULL REFERENCES state(id),
  code VARCHAR(8) NOT NULL,
  name TEXT NOT NULL,
  UNIQUE(state_id, code)
);

CREATE TABLE month_dim (
  id SERIAL PRIMARY KEY,
  yyyymm INTEGER UNIQUE NOT NULL CHECK (yyyymm BETWEEN 200001 AND 210012)
);

CREATE TABLE mgnrega_stats (
  id BIGSERIAL PRIMARY KEY,
  district_id INT NOT NULL REFERENCES district(id),
  month_id INT NOT NULL REFERENCES month_dim(id),
  households_worked BIGINT CHECK (households_worked >= 0),
  person_days BIGINT CHECK (person_days >= 0),
  avg_days_per_household NUMERIC(6,2) CHECK (avg_days_per_household >= 0),
  avg_wage NUMERIC(8,2) CHECK (avg_wage >= 0),
  median_payment_days NUMERIC(6,2) CHECK (median_payment_days >= 0),
  fto_on_time_pct NUMERIC(5,2) CHECK (fto_on_time_pct BETWEEN 0 AND 100),
  assets_created BIGINT CHECK (assets_created >= 0),
  agri_allied_share_pct NUMERIC(5,2) CHECK (agri_allied_share_pct BETWEEN 0 AND 100),
  source_ts TIMESTAMP NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  UNIQUE(district_id, month_id, version)
);

CREATE MATERIALIZED VIEW district_month_latest AS
SELECT DISTINCT ON (district_id, month_id)
  district_id, month_id, households_worked, person_days, avg_days_per_household,
  avg_wage, median_payment_days, fto_on_time_pct, assets_created, agri_allied_share_pct,
  source_ts
FROM mgnrega_stats
ORDER BY district_id, month_id, version DESC;

CREATE MATERIALIZED VIEW district_12m_trend AS
SELECT ms.district_id, ms.month_id, md.yyyymm, ms.person_days
FROM district_month_latest ms
JOIN month_dim md ON md.id = ms.month_id;

CREATE MATERIALIZED VIEW district_vs_state_month AS
WITH d AS (
  SELECT district_id, month_id, households_worked, person_days, avg_days_per_household,
         avg_wage, median_payment_days, fto_on_time_pct, assets_created, agri_allied_share_pct
  FROM district_month_latest
),
s AS (
  SELECT dist.state_id, ms.month_id,
         AVG(ms.households_worked) AS households_worked_avg,
         AVG(ms.person_days) AS person_days_avg,
         AVG(ms.avg_days_per_household) AS avg_days_per_household_avg,
         AVG(ms.avg_wage) AS avg_wage_avg,
         AVG(ms.median_payment_days) AS median_payment_days_avg,
         AVG(ms.fto_on_time_pct) AS fto_on_time_pct_avg,
         AVG(ms.assets_created) AS assets_created_avg,
         AVG(ms.agri_allied_share_pct) AS agri_allied_share_pct_avg
  FROM district_month_latest ms
  JOIN district dist ON dist.id = ms.district_id
  GROUP BY dist.state_id, ms.month_id
)
SELECT d.district_id, dist.state_id, d.month_id,
       d.households_worked, s.households_worked_avg,
       d.person_days, s.person_days_avg,
       d.avg_days_per_household, s.avg_days_per_household_avg,
       d.avg_wage, s.avg_wage_avg,
       d.median_payment_days, s.median_payment_days_avg,
       d.fto_on_time_pct, s.fto_on_time_pct_avg,
       d.assets_created, s.assets_created_avg,
       d.agri_allied_share_pct, s.agri_allied_share_pct_avg
FROM d
JOIN district dist ON dist.id = d.district_id
JOIN s ON s.state_id = dist.state_id AND s.month_id = d.month_id;
