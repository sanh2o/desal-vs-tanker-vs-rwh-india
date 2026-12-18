#!/usr/bin/env python3
"""Build web/data/cities.json for Tanker vs. Rainwater vs. STP vs. Desal · India.

Uses local IMD 0.25-deg daily rainfall binaries (2015–2024) and Copernicus DEM GLO-90
from HYDRODATA_DIR (100% offline, deterministic, cached in raw/imd_city_rain.json).
"""
from __future__ import annotations

import json
import math
import os
from pathlib import Path

import numpy as np
import rasterio

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw" / "imd_city_rain.json"
OUT = ROOT / "web" / "data" / "cities.json"
HYDRODATA = Path(os.environ.get("HYDRODATA_DIR", str(Path.home() / "hydrodata")))
GLO90 = HYDRODATA / "raw" / "dem_copernicus_glo90"
IMD_RAIN = HYDRODATA / "raw" / "imd_rain"

CITIES = [
    {"id": "chennai",   "name": "Chennai",   "state": "Tamil Nadu",  "lat": 13.0827, "lon": 80.2707, "coastal_dist_km": 12,  "tanker_rs_kl": 130, "muni_rs_kl": 25, "note": "Operating Nemmeli/Minjur coastal SWRO plants + acute dry-season tanker reliance."},
    {"id": "bengaluru", "name": "Bengaluru", "state": "Karnataka",   "lat": 12.9716, "lon": 77.5946, "coastal_dist_km": 320, "tanker_rs_kl": 220, "muni_rs_kl": 38, "note": "900 m inland plateau; Cauvery water lifted ~500 m; private tankers hit ₹150–300/kL in summer."},
    {"id": "mumbai",    "name": "Mumbai",    "state": "Maharashtra", "lat": 19.0760, "lon": 72.8777, "coastal_dist_km": 8,   "tanker_rs_kl": 140, "muni_rs_kl": 18, "note": "Extreme monsoon intensity (2,000+ mm in 4 months) followed by an 8-month dry season."},
    {"id": "pune",      "name": "Pune",      "state": "Maharashtra", "lat": 18.5204, "lon": 73.8567, "coastal_dist_km": 135, "tanker_rs_kl": 170, "muni_rs_kl": 22, "note": "Fringe high-rises rely heavily on tankers despite Western Ghats monsoon."},
    {"id": "gurugram",  "name": "Gurugram",  "state": "Haryana",     "lat": 28.4595, "lon": 77.0266, "coastal_dist_km": 1150,"tanker_rs_kl": 190, "muni_rs_kl": 28, "note": "Landlocked semi-arid NCR node with falling groundwater; zero practical desal access."},
    {"id": "jaipur",    "name": "Jaipur",    "state": "Rajasthan",   "lat": 26.9124, "lon": 75.7873, "coastal_dist_km": 920, "tanker_rs_kl": 160, "muni_rs_kl": 24, "note": "Low-rainfall semi-arid city where RWH cistern size is bounded by short July–August bursts."},
]

MONTH_LEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]


def sample_elev(lat: float, lon: float) -> float:
    ns, ew = f"N{math.floor(lat):02d}", f"E{math.floor(lon):03d}"
    p90 = GLO90 / f"Copernicus_DSM_COG_30_{ns}_00_{ew}_00_DEM.tif"
    if not p90.is_file():
        return 50.0
    with rasterio.open(p90) as ds:
        return max(2.0, round(float(list(ds.sample([(lon, lat)]))[0][0]), 1))


def extract_imd_rain() -> dict:
    # IMD 0.25-deg grid: lat = 6.5 + 0.25*i (i=0..128), lon = 66.5 + 0.25*j (j=0..134)
    # Find nearest valid cell (not -999 / <0 everywhere)
    sample_arr = np.fromfile(IMD_RAIN / "rain_2024.bin", dtype="<f4").reshape(-1, 129, 135)
    valid_mask = (sample_arr >= 0.0).mean(axis=0) >= 0.90

    city_idx = {}
    for c in CITIES:
        best_d, best_ij = 1e9, (0, 0)
        for i in range(129):
            la = 6.5 + 0.25 * i
            for j in range(135):
                if not valid_mask[i, j]:
                    continue
                lo = 66.5 + 0.25 * j
                d = (la - c["lat"]) ** 2 + (lo - c["lon"]) ** 2
                if d < best_d:
                    best_d, best_ij = d, (i, j)
        city_idx[c["id"]] = best_ij

    series = {c["id"]: {} for c in CITIES}
    for y in range(2015, 2025):
        arr = np.fromfile(IMD_RAIN / f"rain_{y}.bin", dtype="<f4").reshape(-1, 129, 135)
        for cid, (ii, jj) in city_idx.items():
            vals = np.maximum(0.0, arr[:365, ii, jj])
            series[cid][y] = [round(float(x), 1) for x in vals]

    out = {}
    for c in CITIES:
        cid = c["id"]
        yrs = sorted((sum(series[cid][y]), y, series[cid][y]) for y in range(2015, 2025))
        annual_mm = round(sum(t[0] for t in yrs) / 10.0, 0)
        med = yrs[len(yrs) // 2]
        daily_365 = med[2]
        monthly_mm = [0.0] * 12
        for y in range(2015, 2025):
            idx = 0
            for m, ml in enumerate(MONTH_LEN):
                monthly_mm[m] += sum(series[cid][y][idx : idx + ml]) / 10.0
                idx += ml
        out[cid] = {
            "annual_rain_mm": annual_mm,
            "median_year": med[1],
            "monthly_mm": [round(x, 1) for x in monthly_mm],
            "daily_365_mm": daily_365,
        }
    return out


def main() -> None:
    if IMD_RAIN.is_dir() and (IMD_RAIN / "rain_2024.bin").is_file():
        cache = extract_imd_rain()
        RAW.write_text(json.dumps(cache, indent=2) + "\n", encoding="utf-8")
    else:
        cache = json.loads(RAW.read_text(encoding="utf-8"))

    out = []
    for c in CITIES:
        elev_m = sample_elev(c["lat"], c["lon"])
        out.append({**c, "elev_m": elev_m, **cache[c["id"]]})

    payload = {
        "title": "Tanker vs. Rainwater vs. STP vs. Desal · India",
        "cities": out,
        "sources": [
            {"id": "imd_rain", "label": "IMD 0.25° Daily Gridded Rainfall (2015–2024)", "detail": "10-year nearest-grid daily precipitation and median-year 365-day sequence for RWH cistern sizing."},
            {"id": "dem", "label": "Copernicus DEM GLO-90 (ESA)", "detail": "City elevation above sea level used to compute coastal desalination pumping head energy (ρgH/η)."},
            {"id": "cpheeo", "label": "CPHEEO / NITI Aayog / CMWSSB Benchmarks", "detail": "SWRO desalination plant CapEx/energy (3.6 kWh/kL), apartment STP greywater reuse costs, and summer tanker price surveys."},
        ],
    }
    OUT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    for x in out:
        print(f"{x['id']:10s} elev={x['elev_m']:5.1f}m rain={x['annual_rain_mm']:5.0f}mm/yr med_yr={x['median_year']} tanker=₹{x['tanker_rs_kl']}/kL")


if __name__ == "__main__":
    main()
