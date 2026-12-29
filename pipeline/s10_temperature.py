"""Temperature indicators for Nepal and its 77 districts from the ERA5-Land cell statistics.

Trends: Theil-Sen slope with a Mann-Kendall test (Hamed & Rao 1998 variance
correction for autocorrelation). Freezing line: the elevation at which a straight-line
fit of annual mean temperature against cell elevation crosses 0 C. That is a derived
indicator of this project, not a published dataset, and is labelled so on the site.
"""
import datetime as dt
import numpy as np, pymannkendall as mk
from common import WORK, BASE, write_json, r

T = WORK / "t2m"
BELTS = [("Tarai and foothills", 0, 500), ("Lower hills", 500, 1500), ("Middle mountains", 1500, 2500),
         ("High mountains", 2500, 4000), ("High Himal", 4000, 9000)]


def trend(y, v):
    y, v = np.asarray(y, float), np.asarray(v, float); k = np.isfinite(v)
    if k.sum() < 10: return None
    import warnings; warnings.simplefilter("ignore")
    q, o = mk.hamed_rao_modification_test(v[k]), mk.original_test(v[k])
    # In short see-saw series the correction can shrink the variance and invent significance,
    # so it is only ever allowed to widen the uncertainty, never to narrow it.
    if not np.isfinite(q.var_s) or q.var_s < o.var_s: q = o
    s = np.sort([(v[j] - v[i]) / (y[j] - y[i]) for i in range(len(v)) for j in range(i + 1, len(v)) if k[i] and k[j]])
    n = k.sum(); C = 1.96 * np.sqrt(q.var_s); N = len(s)
    lo, hi = s[int(np.clip((N - C) / 2, 0, N - 1))], s[int(np.clip((N + C) / 2, 0, N - 1))]
    return {"dec": r(np.median(s) * 10, 3), "lo": r(lo * 10, 3), "hi": r(hi * 10, 3), "p": r(q.p, 5), "n": int(n)}


def main():
    s = np.load(WORK / "weights.npz"); W, z = s["W"], np.nan_to_num(s["z"]); w = W.sum(0); A = w.sum()
    files = sorted(T.glob("[12]*.npz")); yrs = [int(f.stem) for f in files]
    tm, tx, tn, cnt = {}, {}, {}, {}
    for y, f in zip(yrs, files):
        d = np.load(f); tm[y], tx[y], tn[y] = d["tm"], d["tx"], d["tn"]; cnt[y] = {k: d[k] for k in ("hot35", "hot40", "frost", "warmnight")}
    ml = np.array([31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])
    ann = lambda D, y: (D[y] * ml[:, None, None]).sum(0) / ml.sum()
    this = dt.date.today().year; full = [y for y in yrs if y < this and np.isfinite(tm[y]).all()]
    print("full years", full[0], full[-1], len(full), "of", len(yrs))
    AT = np.stack([ann(tm, y) for y in full]); AX = np.stack([ann(tx, y) for y in full]); AN = np.stack([ann(tn, y) for y in full])
    fy = np.array(full); base = (fy >= BASE[0]) & (fy <= BASE[1])
    nat = (AT * w).sum((1, 2)) / A; natx = (AX * w).sum((1, 2)) / A; natn = (AN * w).sum((1, 2)) / A
    D = np.einsum("kji,yji->ky", W, AT) / W.sum((1, 2))[:, None]
    Dx = np.einsum("kji,yji->ky", W, AX) / W.sum((1, 2))[:, None]; Dn = np.einsum("kji,yji->ky", W, AN) / W.sum((1, 2))[:, None]
    belts = []
    for name, a, b in BELTS:
        m = w * ((z >= a) & (z < b)); t = (AT * m).sum((1, 2)) / m.sum(); x = (AX * m).sum((1, 2)) / m.sum(); n = (AN * m).sum((1, 2)) / m.sum()
        i7 = fy >= 1975; i14 = (fy >= 1971) & (fy <= 2014)
        belts.append({"name": name, "lo": a, "hi": b, "km2": r(m.sum(), 0), "anom": [r(v, 2) for v in t - t[base].mean()],
            "mean": r(t[base].mean(), 1), "t75": trend(fy[i7], t[i7]), "tx75": trend(fy[i7], x[i7]), "tn75": trend(fy[i7], n[i7]), "tx7114": trend(fy[i14], x[i14])})
        print(name, belts[-1]["km2"], "Tmean", belts[-1]["t75"], "Tmax", belts[-1]["tx75"]["dec"], "Tmin", belts[-1]["tn75"]["dec"], "Tmax71-14", belts[-1]["tx7114"]["dec"])
    fz, lapse, r2 = [], [], []
    m = (w > 0) & (z >= 2000); ww = np.sqrt(w[m]); X = np.stack([np.ones(m.sum()), z[m]], 1)
    for k in range(len(full)):
        c, *_ = np.linalg.lstsq(X * ww[:, None], AT[k][m] * ww, rcond=None); p = X @ c
        fz.append(-c[0] / c[1]); lapse.append(c[1] * 1000); r2.append(1 - ((AT[k][m] - p) ** 2).sum() / ((AT[k][m] - AT[k][m].mean()) ** 2).sum())
    fz = np.array(fz); print("freezing line", fz[base].mean().round(0), fz[-10:].mean().round(0), "lapse", np.mean(lapse).round(2), "r2", np.mean(r2).round(3), trend(fy[fy >= 1975], fz[fy >= 1975]))
    # area of Nepal whose annual mean is below 0 C
    cold = [(w[AT[k] < 0].sum()) for k in range(len(full))]
    C = {k: {y: cnt[y][k] for y in yrs} for k in ("hot35", "hot40", "frost", "warmnight")}
    low = w * (z < 500); mid = w * ((z >= 1000) & (z < 2500))
    avg = lambda k, mm: [r((C[k][y] * mm).sum() / mm.sum(), 1) for y in full]
    # day counts for districts, low-lying hot days and frost days
    dh = np.stack([(W * C["hot35"][y]).sum((1, 2)) / W.sum((1, 2)) for y in full], 1); df = np.stack([(W * C["frost"][y]).sum((1, 2)) / W.sum((1, 2)) for y in full], 1)
    mon_nat = np.stack([(tm[y] * w).sum((1, 2)) / A for y in yrs]); mb = mon_nat[(np.array(yrs) >= BASE[0]) & (np.array(yrs) <= BASE[1])].mean(0)
    season = {}
    for nm, ms in (("winter", (12, 1, 2)), ("premonsoon", (3, 4, 5)), ("monsoon", (6, 7, 8, 9)), ("postmonsoon", (10, 11))):
        v = [np.average(mon_nat[yrs.index(y)][[q - 1 for q in ms]], weights=ml[[q - 1 for q in ms]]) for y in full]; season[nm] = {"trend": trend(fy[fy >= 1975], np.array(v)[fy >= 1975])}
    dt75 = [trend(fy[fy >= 1975], D[k][fy >= 1975]) for k in range(77)]
    nb = nat[base].mean(); out = {"years": full, "base": list(BASE), "nat": [r(v, 3) for v in nat], "nat_anom": [r(v - nb, 2) for v in nat],
        "nat_tx_anom": [r(v, 2) for v in natx - natx[base].mean()], "nat_tn_anom": [r(v, 2) for v in natn - natn[base].mean()],
        "nat_trend": {str(q): trend(fy[fy >= q], nat[fy >= q]) for q in (1950, 1961, 1975, 1981, 1991, 2001)}, "season": season, "belts": belts,
        "freeze": [r(v, 0) for v in fz], "freeze_trend": trend(fy[fy >= 1975], fz[fy >= 1975]), "lapse": r(np.mean(lapse), 2), "freeze_r2": r(np.mean(r2), 3), "below0_km2": [r(v, 0) for v in cold],
        "hot35_low": avg("hot35", low), "hot40_low": avg("hot40", low), "warmnight_low": avg("warmnight", low), "frost_mid": avg("frost", mid),
        "month_years": yrs, "month_anom": [[r(v, 2) for v in q] for q in mon_nat - mb], "month_base": [r(v, 1) for v in mb]}
    write_json("temperature.json", out)
    db = D[:, base].mean(1, keepdims=True)
    write_json("district_temperature.json", {"years": full, "base": [r(v, 2) for v in db[:, 0]], "anom": [[r(v, 2) for v in q] for q in D - db],
        "trend": dt75, "tx": [trend(fy[fy >= 1975], Dx[k][fy >= 1975])["dec"] for k in range(77)], "tn": [trend(fy[fy >= 1975], Dn[k][fy >= 1975])["dec"] for k in range(77)],
        "hot35": [[r(v, 0) for v in q] for q in dh], "frost": [[r(v, 0) for v in q] for q in df]})
    print("national", {k: v for k, v in out["nat_trend"].items()}); print("last ten anoms", list(zip(full, out["nat_anom"]))[-10:]); print("last months", list(zip(yrs, out["month_anom"]))[-1])


if __name__ == "__main__":
    main()
