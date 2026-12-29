"""Long-term average wind speed 100 m above ground, by district.

Source: Global Wind Atlas 4 (Technical University of Denmark with the World Bank Group), CC BY 4.0,
https://globalwindatlas.info. Modelled at 250 m. It is an average over years, not a trend.
"""
import numpy as np, rasterio
from rasterio.features import rasterize
from common import WORK, fetch, write_json, r
from s2_admin import districts

U = "https://globalwindatlas.info/api/gis/country/NPL/wind-speed/100"
R0 = 20037508.342789244
HIGH = 4500         # metres; used only to report how much of the windiest land is very high. Nothing is left out.


def dem_at(lon, lat):
    """Elevation from the 2 km grid that the snow step uses (web map tiles 46-47, 26-27 at zoom 6)."""
    D = np.load(WORK / "dem_z6.npy"); px = 2 * R0 / 2 ** 6 / 256
    i = ((lon / 180 * R0 + R0) / px - 46 * 256).astype(int); j = ((R0 - np.log(np.tan(np.pi / 4 + np.radians(lat) / 2)) * 6378137) / px - 26 * 256).astype(int)
    return D[j.clip(0, D.shape[0] - 1), i.clip(0, D.shape[1] - 1)]


def main():
    with rasterio.open(fetch(U, "gwa4_npl_wind_speed_100m.tif", timeout=600)) as s:
        a = s.read(1).astype("f8"); T = s.transform; g = districts().to_crs(s.crs)
    lab = rasterize([(q, k + 1) for k, q in enumerate(g.geometry)], a.shape, transform=T, fill=0, dtype="uint8")
    J, I = np.nonzero((lab > 0) & np.isfinite(a)); v, k = a[J, I], lab[J, I] - 1
    lat, lon = T.f + T.e * (J + .5), T.c + T.a * (I + .5); w = np.cos(np.radians(lat))
    top = lambda x, y: float(x[(o := np.argsort(-x))][np.cumsum(y[o]) <= .1 * y.sum()].min())
    d = [r(np.average(v[k == q], weights=w[k == q]), 2) for q in range(77)]
    z = dem_at(lon, lat); cut = top(v, w); high = z[v >= cut]
    out = {"district": d, "top10": [r(top(v[k == q], w[k == q]), 1) for q in range(77)], "nepal": r(np.average(v, weights=w), 2), "cells": len(v),
           "windiest_tenth_from": r(cut, 1), "windiest_tenth_above_4500m_pct": r(100 * np.average(high > HIGH, weights=w[v >= cut]), 0)}
    print({q: out[q] for q in out if q not in ("district", "top10")}); print([(g.adm2_name[q], d[q]) for q in np.argsort(d)[::-1][:10]])
    write_json("wind.json", out)


if __name__ == "__main__":
    main()
