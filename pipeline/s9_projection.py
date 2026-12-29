"""CMIP6 projections for Nepal: multi-model median with 10th to 90th percentile range.

World Bank Climate Change Knowledge Portal, bias-corrected CMIP6 at 0.25 degree (CC BY 4.0).
"""
from s5_glacier import cckp
from common import write_json, r

SSP = ("ssp126", "ssp245", "ssp370", "ssp585")
IDX = {"hd35": "days above 35 C", "tr26": "nights above 26 C", "fd": "frost days", "rx1day": "wettest day, mm", "r50mm": "days with 50 mm or more", "pr": "annual rain, mm"}


def main():
    out = {"tas": {}, "idx": {}}
    h = cckp("cmip6-x0.25_timeseries_tas_timeseries_annual_1950-2014_median,p10,p90_historical_ensemble_all_mean")
    out["tas"]["historical"] = {k: [r(x) for _, x in sorted(h[k]["NPL"].items())] for k in h}
    for s in SSP:
        d = cckp(f"cmip6-x0.25_timeseries_tas_timeseries_annual_2015-2100_median,p10,p90_{s}_ensemble_all_mean")
        out["tas"][s] = {k: [r(x) for _, x in sorted(d[k]["NPL"].items())] for k in d}
    for v in IDX:
        o = {}
        b = cckp(f"cmip6-x0.25_climatology_{v}_climatology_annual_1995-2014_median,p10,p90_historical_ensemble_all_mean")
        o["base"] = [r(list(b[k]["NPL"].values())[0], 2) for k in ("median", "p10", "p90")]
        for s in SSP:
            for p in ("2040-2059", "2080-2099"):
                d = cckp(f"cmip6-x0.25_climatology_{v}_climatology_annual_{p}_median,p10,p90_{s}_ensemble_all_mean")
                o[f"{s}_{p[:4]}"] = [r(list(d[k]["NPL"].values())[0], 2) for k in ("median", "p10", "p90")]
        out["idx"][v] = o; print(v, o)
    write_json("projection.json", out)


if __name__ == "__main__":
    main()
