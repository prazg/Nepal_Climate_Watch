"""Glacial lakes of Nepal, 2017-2024, from yearly Sentinel-2 outlines.

Source: Rawlins et al. (2026), Glacial Lake Observatory v1.02, https://doi.org/10.5281/zenodo.19370146
(CC BY 4.0), described in Earth System Science Data 18, 5143, https://doi.org/10.5194/essd-18-5143-2026.

The number of lakes found changes from year to year with cloud, snow and ice, so totals here use only
the lakes mapped in all eight years. Each trend is a Theil-Sen slope with an exact Mann-Kendall test,
because eight points are too few for the approximation used elsewhere on the site.
"""
import hashlib
import numpy as np, pandas as pd, geopandas as gpd
from scipy import stats
from shapely.ops import unary_union
from common import fetch, write_json, r
from s2_admin import districts

U = "https://zenodo.org/api/records/19370146/files/{}/content"
FILES = {"S2_20172024_NTB_GLOID_v1.02.gpkg": "3646ea7aa3c9c61b0cd84a2c7e586692",
         "S2_20172024_NTB_GLOID_UniqueLakes_v1.02.gpkg": "24e0e2c4285adec641a9b3725255433a",
         "S1_20172024_NTB_GLOID_v1.02.gpkg": "92a6c5ac9f50f1f41a65ad9f784e49ae"}
NAMED = {"barun": "GLO_87.08864_27.79792", "imja": "GLO_86.92845_27.89838", "tsho": "GLO_86.47904_27.85858", "thulagi": "GLO_84.485_28.48833"}


def load(name):
    p = fetch(U.format(name), name, timeout=900)
    assert hashlib.md5(p.read_bytes()).hexdigest() == FILES[name], f"{name}: checksum differs from Zenodo's"
    return gpd.read_file(p)


def exact_mk(v):
    """Two-sided Mann-Kendall p-value from the full distribution of inversions."""
    n = len(v); d = {0: 1}
    for i in range(2, n + 1):
        e = {}
        for k, c in d.items():
            for j in range(i): e[k + j] = e.get(k + j, 0) + c
        d = e
    m = n * (n - 1) // 2; S = m - 2 * sum(v[j] < v[i] for i in range(n) for j in range(i + 1, n))
    return min(1.0, sum(c for k, c in d.items() if abs(m - 2 * k) >= abs(S)) / sum(d.values()))


def main():
    a2, un, a1 = (load(k) for k in FILES)
    g = districts().to_crs(a2.crs)[["adm2_name", "geometry"]]
    pt = a2[["geometry"]].copy(); pt["geometry"] = pt.representative_point()
    j = gpd.sjoin(pt, g, how="left", predicate="within"); a2["d"] = j[~j.index.duplicated()].adm2_name
    n = a2[a2.d.notna()].copy(); Y = sorted(int(q) for q in n.AREA_YEAR.unique()); full = lambda q: q[q.groupby("GLO_ID").AREA_YEAR.transform("nunique") == len(Y)]
    f = full(n); fed = f.CONNECTIVITY == "Glacier-fed"

    def series(q):
        v = q.groupby("AREA_YEAR").AREA.sum().reindex(Y).tolist(); s, _, lo, hi = stats.theilslopes(v, Y, .95)
        return {"n": int(q.GLO_ID.nunique()), "km2": [r(x, 2) for x in v], "pct": r(100 * (v[-1] / v[0] - 1), 1), "slope": r(s, 3), "lo": r(lo, 3), "hi": r(hi, 3), "p": r(exact_mk(v), 4)}
    out = {"years": Y, "all": series(f), "fed": series(f[fed]), "not_fed": series(f[~fed]), "basins": {b: series(f[fed & (f.BASIN == b)]) for b in ("Koshi", "Gandaki", "Karnali")},
           "radar": series(full(a1[a1.COUNTRY == "Nepal"])), "named": {k: [r(x, 2) for x in n[n.GLO_ID == i].set_index("AREA_YEAR").AREA.reindex(Y)] for k, i in NAMED.items()}}

    # the authors' own total for the Koshi basin, both sensors merged: 126.8 km2 in 2017 and 135.6 km2 in 2024
    k = lambda y: unary_union([s for q in (a1, a2) for s in q[(q.AREA_YEAR == y) & (q.BASIN == "Koshi")].geometry.buffer(0)]).area / 1e6
    out["check_koshi_km2"] = [r(k(Y[0]), 1), r(k(Y[-1]), 1)]
    now = a2[a2.AREA_YEAR == Y[-1]]; c = now.groupby("COUNTRY").AREA.sum(); out["now"] = {"n": int((n.AREA_YEAR == Y[-1]).sum()), "km2": r(n[n.AREA_YEAR == Y[-1]].AREA.sum(), 1), "china_pct": r(100 * c["China"] / c.sum(), 0)}

    # one dot a lake: longitude, latitude, area when last mapped, and the authors' own test (1 growing, -1 shrinking, 0 no clear change)
    u = un[un.GLO_ID.isin(n.GLO_ID)].copy(); u["y"] = u.GLO_ID.map(n.groupby("GLO_ID").AREA_YEAR.nunique()); u = u[u.y >= 5]
    u["s"] = np.where(u.EXPANSION_RATE_SIG.astype(str).str.upper() == "TRUE", np.sign(u.EXPANSION_RATE.astype(float)), 0).astype(int)
    u["a"] = u.GLO_ID.map(n.sort_values("AREA_YEAR").groupby("GLO_ID").AREA.last()); up = u[u.s > 0]
    out["tested"] = {"n": len(u), "up": len(up), "down": int((u.s < 0).sum()), "up_koshi_pct": r(100 * (up.BASIN == "Koshi").mean(), 0)}
    out["dots"] = [[r(x, 3), r(y, 3), r(a, 3), int(s)] for x, y, a, s in sorted(zip(u.LONGITUDE.astype(float), u.LATITUDE.astype(float), u.a, u.s), key=lambda q: -q[2])]
    for q in ("all", "fed", "not_fed", "radar"): print(q, out[q])
    for b, q in out["basins"].items(): print(b, q)
    print(out["named"], out["check_koshi_km2"], out["now"], out["tested"], len(out["dots"]))
    write_json("lakes.json", out)


if __name__ == "__main__":
    main()
