# backend/geo.py (mounted into FastAPI)
from fastapi import APIRouter, HTTPException
from shapely.geometry import shape, Point
import json

router = APIRouter()
with open("/opt/geo/UP_districts.geojson") as f:
    GEO = json.load(f)
FEATURES = [(feat["properties"]["district_id"], shape(feat["geometry"])) for feat in GEO["features"]]

@router.get("/api/geo/point2district")
def point2district(lat: float, lon: float):
    p = Point(lon, lat)
    for did, poly in FEATURES:
        if poly.contains(p):
            return {"district_id": did}
    raise HTTPException(404, "Outside boundaries")
