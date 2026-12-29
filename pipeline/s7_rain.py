"""District rainfall 1981 to now, from CHIRPS dekads aggregated by WFP (CC BY 4.0, via HDX)."""
import numpy as np, pandas as pd
from common import fetch, write_json, r, WORK
from s2_admin import districts

U = ("https://data.humdata.org/dataset/ef3ae2e6-1302-4fac-b183-92ff5e78e10d/resource/"
     "7fdfce1e-b6df-403b-be59-9065b3cac549/download/npl-rainfall-subnat-full.csv")


def main():
    d = pd.read_csv(fetch(U, "npl-rainfall-subnat-full.csv", max_age_days=25), low_memory=False, parse_dates=["date"])
    d = d[d.adm_level == 2]; g = districts(); code = dict(zip(g.adm2_srcid, range(77)))
    print("unmatched", sorted(set(d.PCODE) - set(code)), sorted(set(code) - set(d.PCODE)))
    d["k"] = d.PCODE.map(code); d["y"] = d.date.dt.year; d["m"] = d.date.dt.month
    last = d.date.max(); full = [int(y) for y, n in d.groupby("y").date.nunique().items() if n == 36]
    km2 = np.load(WORK / "weights.npz")["W"].sum((1, 2))
    piv = d.pivot_table(index=["y", "m"], columns="k", values="rfh", aggfunc="sum")
    nat = (piv * km2).sum(1) / km2.sum()
    ann = piv.groupby("y").sum().loc[full]; mon = piv[piv.index.get_level_values("m").isin([6, 7, 8, 9])].groupby("y").sum()
    monY = [int(y) for y in mon.index if (y, 9) in piv.index]; mon = mon.loc[monY]
    dk = d.pivot_table(index="date", columns="k", values="rfh"); natd = (dk * km2).sum(1) / km2.sum()
    top = natd.sort_values(ascending=False).head(8)
    out = {"years": full, "annual": [r(v, 0) for v in (ann * km2).sum(1) / km2.sum()], "monsoon_years": monY,
           "monsoon": [r(v, 0) for v in (mon * km2).sum(1) / km2.sum()], "last": str(last.date()),
           "clim": [r(nat.loc[1991:2020].groupby("m").mean()[m], 1) for m in range(1, 13)],
           "d_annual": [[r(v, 0) for v in ann[k]] for k in range(77)], "d_monsoon": [[r(v, 0) for v in mon[k]] for k in range(77)],
           "max_dekad": [r(natd[natd.index.year == y].max(), 1) for y in full],
           "top_dekads": [[str(t.date()), r(v, 1)] for t, v in top.items()]}
    print(full[0], full[-1], out["annual"][-5:], monY[-1], out["monsoon"][-5:], out["top_dekads"])
    write_json("rain.json", out)


if __name__ == "__main__":
    main()
