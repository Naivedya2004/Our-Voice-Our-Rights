import os
import json
import aioboto3
import asyncpg
import asyncio
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
import redis.asyncio as aioredis
import geo

PG_DSN = os.getenv("PG_DSN")
S3_BUCKET = os.getenv("S3_BUCKET")
S3_PREFIX = os.getenv("S3_PREFIX", "bundles")
S3_ENDPOINT = os.getenv("S3_ENDPOINT")
S3_KEY = os.getenv("S3_KEY")
S3_SECRET = os.getenv("S3_SECRET")
REGION = os.getenv("S3_REGION", "ap-south-1")

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.include_router(geo.router)

@app.on_event("startup")
async def startup():
    app.state.pool = await asyncpg.create_pool(PG_DSN, min_size=2, max_size=10)
    app.state.redis = await aioredis.from_url(REDIS_URL, encoding="utf-8", decode_responses=True)

async def rate_limit(key: str, limit=60, window=60):
    r = app.state.redis
    current = await r.incr(key)
    if current == 1:
        await r.expire(key, window)
    return current <= limit

def cache_headers(resp: Response, seconds=300):
    resp.headers["Cache-Control"] = f"public, max-age={seconds}"
    return resp

@app.get("/api/state/{state_id}/districts")
async def list_districts(state_id: int, response: Response):
    ok = await rate_limit("rl:districts", 200, 60)
    if not ok:
        raise HTTPException(429, "Too Many Requests")
    async with app.state.pool.acquire() as con:
        rows = await con.fetch("SELECT id, name, code FROM district WHERE state_id=$1 ORDER BY name", state_id)
    cache_headers(response, 3600)
    return [{"id": r["id"], "name": r["name"], "code": r["code"]} for r in rows]

async def fetch_bundle(session, district_id: int, yyyymm: int):
    key = f"{S3_PREFIX}/district/{district_id}/{yyyymm}.json"
    # aioboto3 client.get_object is an awaitable that returns a response dict
    resp = await session.get_object(Bucket=S3_BUCKET, Key=key)
    data = await resp["Body"].read()
    return json.loads(data)

@app.get("/api/district/{district_id}/month/{yyyymm}")
async def district_month(district_id: int, yyyymm: int, response: Response):
    ok = await rate_limit(f"rl:dm:{district_id}", 300, 60)
    if not ok:
        raise HTTPException(429, "Too Many Requests")
    # Try S3 (use Session().client for compatibility and guard against failures)
    try:
        session = aioboto3.Session()
        async with session.client("s3", endpoint_url=S3_ENDPOINT,
                                   aws_secret_access_key=S3_SECRET,
                                   aws_access_key_id=S3_KEY,
                                   region_name=REGION) as s3:
            try:
                payload = await fetch_bundle(s3, district_id, yyyymm)
                cache_headers(response, 900)
                return payload
            except Exception:
                # couldn't fetch from S3, fall back to DB
                pass
    except Exception:
        # if creating the session/client fails for any reason, continue to DB fallback
        pass
    # Fallback to DB
    async with app.state.pool.acquire() as con:
        row = await con.fetchrow("""
            SELECT md.yyyymm, dml.*
            FROM district_month_latest dml
            JOIN month_dim md ON md.id = dml.month_id
            WHERE dml.district_id=$1 AND md.yyyymm=$2
        """, district_id, yyyymm)
        if not row:
            raise HTTPException(404, "Not found")
        cache_headers(response, 120)
        return dict(row)

@app.get("/api/district/{district_id}/trend")
async def district_trend(district_id: int, response: Response, months: int = 12):
    ok = await rate_limit(f"rl:tr:{district_id}", 300, 60)
    if not ok:
        raise HTTPException(429, "Too Many Requests")
    async with app.state.pool.acquire() as con:
        rows = await con.fetch("""
            SELECT md.yyyymm, dml.person_days
            FROM district_month_latest dml
            JOIN month_dim md ON md.id = dml.month_id
            WHERE dml.district_id=$1
            ORDER BY md.yyyymm DESC
            LIMIT $2
        """, district_id, months)
    cache_headers(response, 900)
    return [{"yyyymm": r["yyyymm"], "person_days": r["person_days"]} for r in rows][::-1]

@app.get("/api/district/{district_id}/compare/state/{yyyymm}")
async def compare_state(district_id: int, yyyymm: int, response: Response):
    ok = await rate_limit(f"rl:cmp:{district_id}", 300, 60)
    if not ok:
        raise HTTPException(429, "Too Many Requests")
    async with app.state.pool.acquire() as con:
        row = await con.fetchrow("""
            SELECT * FROM district_vs_state_month dvsm
            JOIN month_dim md ON md.id = dvsm.month_id
            WHERE dvsm.district_id=$1 AND md.yyyymm=$2
        """, district_id, yyyymm)
    if not row:
        raise HTTPException(404, "Not found")
    cache_headers(response, 900)
    return dict(row)
