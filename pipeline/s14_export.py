"""Write forest.json and snow.json from the computed arrays, plus hand-entered official survey figures."""
import datetime as dt, json
import numpy as np
from common import WORK, DATA, write_json, r
from s10_temperature import trend

# Official national surveys. Methods and forest definitions differ, so they are shown as points, not joined.
SURVEYS = [[1994, 39.6, "NFI 1994", "forest 29.0 + shrub 10.6"], [2015, 44.74, "FRA 2015", "forest 40.36 + other wooded land 4.38"],
           [2019, 45.33, "NLCMS 2019", "forest and other wooded land"], [2022, 46.08, "NLCMS 2022", "forest 43.38 + other wooded land 2.70"]]


def main():
    f = np.load(WORK / "forest.npz"); L = f["loss"]; y = f["years"]; nat = L.sum(0)
    write_json("forest.json", {"years": y.tolist(), "loss_km2": [r(v, 1) for v in nat], "canopy2000_km2": r(f["cover"].sum(), 0), "gain_2000_2012_km2": r(f["gain"].sum(), 0),
        "loss_pct": r(100 * nat.sum() / f["cover"].sum(), 2), "d_canopy": [r(v, 0) for v in f["cover"]], "d_loss": [r(v, 2) for v in L.sum(1)],
        "d_loss_recent": [r(v, 2) for v in L[:, -10:].sum(1)], "surveys": SURVEYS})
    print("loss", nat.round(1), "pct", 100 * nat.sum() / f["cover"].sum())
    s = np.load(WORK / "snow.npz"); ym = [tuple(t) for t in s["ym"].tolist()]; a = dict(zip(ym, s["area"])); w = []
    for q in range(2001, dt.date.today().year + 1):
        k = [(q - 1, 11), (q - 1, 12), (q, 1), (q, 2), (q, 3)]; have = [a[i] for i in k if i in a]
        if (q, 3) in a or q < dt.date.today().year: w.append([q, r(np.mean(have), 0), len(have)])
    # a month missing from the archive would bias a simple mean, so scale it by that month's usual share
    clim = {m: np.mean([v for (yy, mm), v in a.items() if mm == m and 2003 <= yy <= 2022]) for m in range(1, 13)}; tot = np.mean([clim[m] for m in (11, 12, 1, 2, 3)])
    for row in w:
        q = row[0]; k = [i for i in [(q - 1, 11), (q - 1, 12), (q, 1), (q, 2), (q, 3)] if i in a]
        row[1] = r(np.mean([a[i] for i in k]) / np.mean([clim[i[1]] for i in k]) * tot, 0)
    m = np.mean([v for _, v, _ in w]); t = trend([q for q, *_ in w], [v for _, v, _ in w])
    fr = s["frac"]; mm = s["ym"][:, 1]
    write_json("snow.json", {"winter": [[q, v, r(100 * (v / m - 1), 1), n] for q, v, n in w], "mean_km2": r(m, 0), "trend": t, "monthly": [[int(p), int(q), r(v, 0)] for (p, q), v in a.items()],
        "clim_km2": [r(clim[k], 0) for k in range(1, 13)], "bands": s["bands"].tolist(), "band_frac_jan": [r(v, 3) for v in np.nanmean(fr[mm == 1], 0)], "band_frac_sep": [r(v, 3) for v in np.nanmean(fr[mm == 9], 0)]})
    print("snow trend per decade km2", t, "last", w[-3:], "mean", m)


if __name__ == "__main__":
    main()
