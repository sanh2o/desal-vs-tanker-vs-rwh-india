#!/usr/bin/env python3
from __future__ import annotations
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "web" / "data" / "cities.json").read_text(encoding="utf-8"))
assert len(DATA["cities"]) == 6
for c in DATA["cities"]:
    assert len(c["daily_365_mm"]) == 365 and c["tanker_rs_kl"] > c["muni_rs_kl"] > 0
print("OK: all 6 cities IMD rainfall & water-source cost bounds verified")
