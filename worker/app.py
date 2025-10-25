# worker/app.py
import os, time, json, hashlib, requests
from datetime import datetime
import psycopg2
from psycopg2.extras import execute_values

PG_DSN = os.getenv("PG_DSN")
API_KEY = os.getenv("DATA_GOV_API_KEY")  # if using OGD resource APIs
BASE_URL = os.getenv("MGNREGA_API_BASE")  # configurable
STATE_CODE = os.getenv("STATE_CODE", "UP")
MONTHS_BACK = int(os.getenv("MONTHS_BACK", "24"))

S3_BUCKET = os.getenv("S3_BUCKET")
S3_PREFIX = os.getenv("S3_PREFIX", "bundles")
S3_ENDPOINT = os.getenv("S3_ENDPOINT")
S3_KEY = os.getenv("S3_KEY")
S3_SECRET = os.getenv("S3_SECRET")
REGION = os.getenv("S3_REGION", "ap-south-1")

import boto3
s3 = boto3.client("s3", endpoint_url=S3_ENDPOINT,
                  aws_access_key_id=S3_KEY, aws_secret_access_key=S3_SECRET, region_name=REGION)

def fetch_districts(conn):
    with conn.cursor() as cur:
        cur.execute("SELECT id, code FROM district WHERE state_id=(SELECT id FROM state WHERE code=%s)", (STATE_CODE,))
        return cur.fetchall()

def fetch_month_ids(conn):
    with conn.cursor() as cur:
        cur.execute("SELECT id, yyyymm FROM month_dim ORDER BY yyyymm DESC LIMIT %s", (MONTHS_BACK,))
        return cur.fetchall()

def call_api(district_code, yyyymm):
    # Replace with official endpoint/resource parameters.
    # If using OGD resource with API key: attach &api-key=...
    # This function should return a dict with keys aligned to our schema.
    params = {"district_code": district_code, "yyyymm": yyyymm}
    headers = {"Accept": "application/json"}
    # Example placeholder:
    url = f"{BASE_URL}/districtMonthly"
    r = requests.get(url, params=params, headers=headers, timeout=20)
    r.raise_for_status()
    data = r.json()
    return {
        "households_worked": data.get("households_worked", 0),
        "person_days": data.get("person_days", 0),
        "avg_days_per_household": data.get("avg_days_per_household", 0.0),
        "avg_wage": data.get("avg_wage", 0.0),
        "median_payment_days": data.get("median_payment_days", 0.0),
        "fto_on_time_pct": data.get("fto_on_time_pct", 0.0),
        "assets_created": data.get("assets_created", 0),
        "agri_allied_share_pct": data.get("agri_allied_share_pct", 0.0),
    }

def validate(row):
    assert row["households_worked"] >= 0
    assert row["person_days"] >= 0
    assert 0 <= row["fto_on_time_pct"] <= 100
    assert 0 <= row["agri_allied_share_pct"] <= 100
    return True

def insert_rows(conn, rows):
    q = """
    INSERT INTO mgnrega_stats
    (district_id, month_id, households_worked, person_days, avg_days_per_household, avg_wage,
     median_payment_days, fto_on_time_pct, assets_created, agri_allied_share_pct, source_ts, version)
    VALUES %s
    """
    with conn.cursor() as cur:
        execute_values(cur, q, rows)
    conn.commit()

def publish_bundle(district_id, yyyymm, payload):
    key = f"{S3_PREFIX}/district/{district_id}/{yyyymm}.json"
    body = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    etag = hashlib.md5(body).hexdigest()
    s3.put_object(Bucket=S3_BUCKET, Key=key, Body=body, ContentType="application/json",
                  Metadata={"etag": etag})
    return key, etag

def run():
    conn = psycopg2.connect(PG_DSN)
    districts = fetch_districts(conn)
    months = fetch_month_ids(conn)
    now_ts = datetime.utcnow()
    batch = []
    for (d_id, d_code) in districts:
        for (m_id, yyyymm) in months:
            data = call_api(d_code, yyyymm)
            validate(data)
            batch.append((
                d_id, m_id,
                data["households_worked"], data["person_days"], data["avg_days_per_household"], data["avg_wage"],
                data["median_payment_days"], data["fto_on_time_pct"], data["assets_created"], data["agri_allied_share_pct"],
                now_ts, 1
            ))
            payload = {"district_id": d_id, "yyyymm": yyyymm, **data, "source_ts": now_ts.isoformat()}
            publish_bundle(d_id, yyyymm, payload)
        if len(batch) >= 500:
            insert_rows(conn, batch)
            batch = []
    if batch:
        insert_rows(conn, batch)
    with conn.cursor() as cur:
        cur.execute("REFRESH MATERIALIZED VIEW district_month_latest;")
        cur.execute("REFRESH MATERIALIZED VIEW district_12m_trend;")
        cur.execute("REFRESH MATERIALIZED VIEW  district_vs_state_month;")
        conn.commit()
    conn.close()

if __name__ == "__main__":
    run()
