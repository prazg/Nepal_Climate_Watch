"""Emissions, energy, forest area and air quality series for Nepal.

Global Carbon Project via Our World in Data (CC BY 4.0); World Bank Open Data (CC BY 4.0).
"""
import json, requests, pandas as pd
from common import fetch, write_json, r, UA

WB = {"forest_pct": "AG.LND.FRST.ZS", "elec_pc": "EG.USE.ELEC.KH.PC", "hydro": "EG.ELC.HYRO.ZS", "pop": "SP.POP.TOTL",
      "pm25": "EN.ATM.PM25.MC.M3", "clean_cook": "EG.CFT.ACCS.ZS", "ghg_mt": "EN.GHG.ALL.MT.CE.AR5", "co2_pc_edgar": "EN.GHG.CO2.PC.CE.AR5",
      "elec_access": "EG.ELC.ACCS.ZS"}


def wb(code, iso="NPL"):
    q = requests.get(f"https://api.worldbank.org/v2/country/{iso}/indicator/{code}?format=json&per_page=200", headers=UA, timeout=90).json()
    return sorted([[int(x["date"]), r(x["value"], 4)] for x in q[1] if x["value"] is not None])


def main():
    o = pd.read_csv(fetch("https://raw.githubusercontent.com/owid/co2-data/master/owid-co2-data.csv", "owid-co2-data.csv", max_age_days=30))
    n = o[o.iso_code == "NPL"].set_index("year"); w = o[o.country == "World"].set_index("year")
    ser = lambda d, c, k=4: [[int(y), r(v, k)] for y, v in d[c].dropna().items()]
    ly = int(n.co2.dropna().index.max())
    peers = {}
    for c in ("Nepal", "India", "Bhutan", "Bangladesh", "Pakistan", "China", "United Kingdom", "United States", "World"):
        d = o[(o.country == c) & (o.year == ly)].iloc[0]; peers[c] = r(d.co2_per_capita, 3)
    out = {"year": ly, "co2": ser(n, "co2"), "co2_pc": ser(n, "co2_per_capita"), "share": r(n.co2[ly] / w.co2[ly] * 100, 4),
           "cum": r(n.cumulative_co2[ly], 1), "cum_share": r(n.cumulative_co2[ly] / w.cumulative_co2[ly] * 100, 4),
           "world_co2": r(w.co2[ly], 0), "peers": peers,
           "by_source": {k: ser(n[n.index >= 1980], f"{k}_co2") for k in ("coal", "oil", "cement", "gas") if f"{k}_co2" in n},
           "lucf": ser(n[n.index >= 1990], "land_use_change_co2"),
           "pop_share": r(n.population.dropna().iloc[-1] / w.population.dropna().iloc[-1] * 100, 3)}
    for k, c in WB.items():
        out[k] = wb(c); print(k, out[k][-1])
    mlo = [l.split() for l in fetch("https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.txt", "co2_annmean_mlo.txt", max_age_days=30).read_text().splitlines() if l and l[0] != "#"]
    out["mlo"] = [[int(a[0]), float(a[1])] for a in mlo]
    print(ly, "co2", n.co2[ly], "share %", out["share"], "cum share %", out["cum_share"], "pop share", out["pop_share"], peers, out["mlo"][-1])
    write_json("emissions.json", out)


if __name__ == "__main__":
    main()
