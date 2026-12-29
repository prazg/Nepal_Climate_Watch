"""Glacier mass change for Nepal: every glacier, every year, plus field measurements.

Annual estimates: WGMS amce 2026-02-10 (doi:10.5904/wgms-amce-2026-02-10), method in
Dussaillant et al. (2025) ESSD 17, 1977-2006. Field balances: WGMS Fluctuations of
Glaciers 2026-02-10. Projections: Rounce et al. (2023) Science 379, 78-83, as gridded
by the World Bank Climate Change Knowledge Portal.
"""
import zipfile, io
import numpy as np, pandas as pd, geopandas as gpd, requests
from common import fetch, WORK, write_json, r, UA
from s2_admin import districts

AMCE = "https://wgms.ch/downloads/wgms-amce-2026-02-10.zip"
FOG = "https://wgms.ch/downloads/DOI-WGMS-FoG-2026-02-10.zip"
CCKP = "https://cckpapi.worldbank.org/cckp/v1/{}/NPL?_format=json"


def cckp(code):
    q = requests.get(CCKP.format(code), headers=UA, timeout=120); q.raise_for_status()
    return q.json()["data"]


def main():
    g = districts()[["adm2_pcode", "adm2_name", "geometry"]]
    z = zipfile.ZipFile(fetch(AMCE, "wgms-amce-2026-02-10.zip"))
    M, B, U = [], [], []
    for reg in ("ASC", "ASE", "ASW"):
        m = pd.read_csv(z.open(f"glacier/{reg}_metadata.csv"))
        m = m[m.latitude.between(26, 31) & m.longitude.between(79.5, 88.5)]
        if m.empty: continue
        for L, f in ((B, "mwe"), (U, "mwe_sigma")):
            d = pd.read_csv(z.open(f"glacier/{reg}_{f}.csv")).set_index("outline_id"); L.append(d.loc[d.index.intersection(m.outline_id)])
        M.append(m)
    m = pd.concat(M).set_index("outline_id"); b = pd.concat(B); u = pd.concat(U)
    # a few glaciers appear twice upstream (two field-measured parts of one outline): use their mean
    b, u = b.groupby(level=0).mean(), u.groupby(level=0).mean(); m = m[~m.index.duplicated()]
    pts = gpd.GeoDataFrame(m, geometry=gpd.points_from_xy(m.longitude, m.latitude), crs=4326)
    j = gpd.sjoin(pts, g.to_crs(4326), how="inner", predicate="within")
    b, u = b.loc[j.index], u.loc[j.index]
    yrs = [int(c) for c in b.columns if 1976 <= int(c)]
    a = j.area_km2.to_numpy()
    B_, U_ = b[[str(y) for y in yrs]].to_numpy(), u[[str(y) for y in yrs]].to_numpy()
    mean = np.nansum(B_ * a[:, None], 0) / a.sum()
    # neighbouring glaciers share the same correction, so errors are treated as fully
    # correlated: the area-weighted mean sigma, which is the conservative choice
    sig = np.nansum(U_ * a[:, None], 0) / a.sum()
    print(len(j), "glaciers,", round(a.sum(), 1), "km2;", yrs[0], yrs[-1], "cum", mean.sum().round(2))
    print({y: round(float(v), 2) for y, v in zip(yrs, mean)})
    dist = []
    for n, k in j.groupby("adm2_name").groups.items():
        w = j.loc[k].area_km2.to_numpy(); q = b.loc[k, [str(y) for y in range(2000, yrs[-1] + 1)]].to_numpy()
        dist.append({"n": n, "count": len(k), "km2": r(w.sum(), 1), "mwe": r((q.sum(1) * w).sum() / w.sum(), 2)})
    f = zipfile.ZipFile(fetch(FOG, "DOI-WGMS-FoG-2026-02-10.zip"))
    gl = pd.read_csv(f.open("data/glacier.csv")); mb = pd.read_csv(f.open("data/mass_balance.csv"), low_memory=False)
    np_ = gl[gl.country == "NP"]; field = {}
    for i, k in mb[mb.glacier_id.isin(np_.id)].dropna(subset=["annual_balance"]).groupby("glacier_id"):
        q = np_.set_index("id").loc[i]
        field[k.glacier_name.iloc[0].title()] = {"lat": r(q.latitude, 3), "lon": r(q.longitude, 3),
            "s": [[int(y), r(v, 3)] for y, v in sorted(zip(k.year, k.annual_balance))]}
    proj = {}
    for s in ("ssp126", "ssp245", "ssp370", "ssp585"):
        o = {}
        for v in ("mass", "area"):
            d = cckp(f"nasa-pygem-oggm-x0.25_timeseries_{v}_anomalypercent_annual_2000-2100_median,p10,p90_{s}_ensemble_all_mean")
            o[v] = {k: [r(x, 1) for _, x in sorted(d[k]["NPL"].items())] for k in ("median", "p10", "p90")}
        proj[s] = o
        print(s, "2050", o["mass"]["median"][50], "2100", o["mass"]["median"][100], o["mass"]["p10"][100], o["mass"]["p90"][100])
    m0 = cckp("nasa-pygem-oggm-x0.25_timeseries_mass_timeseries_annual_2000-2100_median,p10,p90_ssp245_ensemble_all_mean")["median"]["NPL"]["2000-07"] / 1000
    i = yrs.index(2001); gt = float(mean[i:].sum() * a.sum() / 1000); print("mass 2000 Gt", m0, "observed change 2001 on", gt, "left %", 100 * (1 + gt / m0))
    write_json("glacier.json", {"mass2000_gt": r(m0, 1), "gt_since_2000": r(gt, 1), "n": len(j), "km2": r(a.sum(), 1), "years": yrs, "mwe": [r(x, 3) for x in mean], "sigma": [r(x, 3) for x in sig],
        "districts": sorted(dist, key=lambda d: -d["km2"]), "field": field, "proj_years": [2000, 2100], "proj": proj})


if __name__ == "__main__":
    main()
