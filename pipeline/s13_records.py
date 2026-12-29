"""Independent temperature records side by side, plus the two long station series.

DHM (2017) is quoted from its published tables: station averages of daily MAXIMUM
temperature, 1971-2014. Everything else is computed here from the source data.
"""
import json, zipfile, io
from pathlib import Path
import numpy as np, pandas as pd
from common import RAW, DATA, WORK, fetch, write_json, r
from s5_glacier import cckp
from s10_temperature import trend

DHM = [("Tarai", 0.021), ("Siwaliks", 0.030), ("Middle Mountains", 0.052), ("High Mountains", 0.068), ("High Himalaya", 0.086)]


def land():
    """National ERA5-Land anomalies (1961-1990). Cached, because rebuilding needs s1_era5.py --land."""
    import warnings; warnings.simplefilter("ignore")
    f = Path(__file__).parent / "era5land_series.json"; d = WORK / "t2m_land"
    if (WORK / "weights_land.npz").exists() and len(list(d.glob("[12]*.npz"))) > 70:
        w = np.load(WORK / "weights_land.npz")["W"].sum(0); ml = np.array([31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]); o = {"mean": {}, "max": {}}
        for p in sorted(d.glob("[12]*.npz")):
            q = np.load(p)
            for k, v in (("mean", "tm"), ("max", "tx")):
                a = (q[v] * ml[:, None, None]).sum(0) / ml.sum(); a = (a * w).sum() / w.sum()
                if np.isfinite(a): o[k][int(p.stem)] = float(a)
        o = {k: {y: round(x - np.mean([v[i] for i in range(1961, 1991)]), 3) for y, x in v.items()} for k, v in o.items()}
        f.write_text(json.dumps(o))
    o = json.loads(f.read_text()); return {k: {int(y): x for y, x in v.items()} for k, v in o.items()}


def yr(d): return {int(k[:4]): v for k, v in d["NPL"].items()}


def main():
    t = json.load(open(DATA / "temperature.json")); Y = np.array(t["years"])
    S = {("CRU TS 4.09", "mean"): yr(cckp("cru-x0.5_timeseries_tas_timeseries_annual_1901-2024_mean_historical_cru_ts4.09_mean")),
         ("CRU TS 4.09", "max"): yr(cckp("cru-x0.5_timeseries_tasmax_timeseries_annual_1901-2024_mean_historical_cru_ts4.09_mean")),
         ("ERA5", "mean"): dict(zip(t["years"], t["nat_anom"])), ("ERA5", "max"): dict(zip(t["years"], t["nat_tx_anom"])),
         ("ERA5-Land", "mean"): land()["mean"], ("ERA5-Land", "max"): land()["max"]}
    # independent check of our own extraction against the World Bank's ERA5 national mean
    wb = yr(cckp("era5-x0.25_timeseries_tas_timeseries_annual_1950-2023_mean_historical_era5_x0.25_mean")); mb = np.mean([wb[y] for y in range(1961, 1991)])
    dif = [S[("ERA5", "mean")][y] - (wb[y] - mb) for y in wb if y in S[("ERA5", "mean")]]; chk = {"r": r(np.corrcoef([S[("ERA5", "mean")][y] for y in wb], list(wb.values()))[0, 1], 4), "maxdiff": r(np.max(np.abs(dif)), 3)}
    print("our ERA5 vs World Bank ERA5", chk)
    b = [l.split() for l in fetch("https://data.berkeleyearth.org/auto/Regional/TAVG/Text/nepal-TAVG-Trend.txt", "berkeley_nepal.txt").read_text().splitlines() if l.strip() and l[0] != "%"]
    B = pd.DataFrame([(int(a[0]), float(a[2])) for a in b], columns=["y", "v"]); g = B.groupby("y").v.agg(["mean", "count"]); g = g[g["count"] == 12]["mean"]
    S[("Berkeley Earth", "mean")] = {int(k): float(v) for k, v in g.items()}
    rec = [{"name": "DHM stations", "kind": "max", "win": "1971-2014", "dec": 0.56, "note": "published"}]
    for (n, k), s in S.items():
        for a, e in ((1971, 2014), (1975, 2023)):
            y = [q for q in range(a, e + 1) if q in s]
            if len(y) < 0.95 * (e - a + 1): continue
            q = trend(y, [s[i] for i in y]); rec.append({"name": n, "kind": k, "win": f"{a}-{e}", **q}); print(n, k, a, e, q)
    z = zipfile.ZipFile(fetch("https://zenodo.org/api/records/15211352/files/PYRAMID_NETWORK_DATA_v3.zip/content", "PYRAMID_NETWORK_DATA_v3.zip"))
    p = pd.read_csv(io.StringIO(z.open("PYRAMID_NETWORK_DATA_v3/Pyramid_Z5035_lvl2.csv").read().decode("utf-8-sig")), sep=";")
    A = p.groupby("year")[["Tmin", "Tmean", "Tmax"]].mean(); pyr = {"years": A.index.tolist()}
    for c in A: pyr[c] = [r(v, 2) for v in A[c]]; pyr["t_" + c] = trend(A.index, A[c]); print("Pyramid", c, pyr["t_" + c], A[c].mean().round(2))
    e = json.load(open(DATA / "temperature.json"))
    rows = []
    for l in open(fetch("https://www.ncei.noaa.gov/pub/data/ghcn/daily/all/NP000444540.dly", "NP000444540.dly", max_age_days=60)):
        if l[17:21] in ("TMAX", "TMIN"):
            for d in range(31):
                v = int(l[21 + 8 * d:26 + 8 * d])
                if v != -9999 and l[27 + 8 * d] == " ": rows.append((int(l[11:15]), int(l[15:17]), l[17:21], v / 10))
    k = pd.DataFrame(rows, columns=["y", "m", "e", "v"]); q = k.groupby(["e", "y", "m"]).v.agg(["mean", "count"]); q = q[q["count"] >= 20]["mean"].unstack()
    ktm = {}
    for el in ("TMAX", "TMIN"):
        f = q.loc[el].dropna(); f = f[f.index <= 2000].mean(axis=1); ktm[el] = {"years": f.index.tolist(), "v": [r(v, 2) for v in f], "trend": trend(f.index, f)}; print("Kathmandu", el, ktm[el]["trend"])
    write_json("records.json", {"records": rec, "dhm_belts": [{"name": a, "dec": round(b * 10, 2)} for a, b in DHM], "pyramid": pyr, "kathmandu": ktm,
        "series": {f"{n}|{k}": [[y, r(v - np.mean([s[q] for q in range(1961, 1991)]), 3)] for y, v in sorted(s.items()) if y >= 1950] for (n, k), s in S.items() if k == "mean"}, "check": chk})


if __name__ == "__main__":
    main()
