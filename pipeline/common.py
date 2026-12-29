"""Shared paths and helpers. Raw downloads are cached and never edited."""
from __future__ import annotations
import json, os, datetime as dt
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORK = Path(os.environ.get("NCW_WORK", ROOT / "pipeline/cache"))   # small arrays are committed; raw downloads are not
RAW = WORK / "raw"
DATA = ROOT / "data"
for p in (WORK, RAW, DATA):
    p.mkdir(parents=True, exist_ok=True)

# Nepal bounding box, padded by one 0.1 degree cell
LAT0, LAT1, LON0, LON1 = 26.2, 30.6, 79.9, 88.4
BASE = (1961, 1990)      # WMO long-term climate-change reference period
UA = {"User-Agent": "Nepal_Climate_Watch pipeline (open research)"}


def fetch(url: str, name: str, max_age_days: float | None = None, timeout: int = 300) -> Path:
    """Download once into the raw cache. max_age_days forces a refresh of older copies."""
    import requests
    out = RAW / name
    if out.exists() and out.stat().st_size:
        age = (dt.datetime.now().timestamp() - out.stat().st_mtime) / 86400
        if max_age_days is None or age < max_age_days:
            return out
    r = requests.get(url, headers=UA, timeout=timeout)
    r.raise_for_status()
    tmp = out.with_suffix(out.suffix + ".part")
    tmp.write_bytes(r.content)
    tmp.replace(out)
    return out


def write_json(name: str, obj) -> None:
    (DATA / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"  wrote data/{name}  {(DATA / name).stat().st_size/1024:.0f} KB")


def r(x, n=2):
    """Round, mapping NaN to None so the JSON stays valid."""
    import math
    if x is None:
        return None
    x = float(x)
    return None if math.isnan(x) or math.isinf(x) else round(x, n)
