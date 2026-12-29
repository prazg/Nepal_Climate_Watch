"""Checks on every data file and on the claims the page makes. Exit code 1 stops a bad refresh from being published."""
import json, math, sys
from pathlib import Path

D = Path(__file__).resolve().parents[1] / "data"; bad = []; n = 0
J = lambda f: json.loads((D / f"{f}.json").read_text(encoding="utf-8"))


def ok(name, cond, note=""):
    global n; n += 1
    print(("ok    " if cond else "FAIL  ") + name, note); cond or bad.append(name)


mean = lambda a: sum(a) / len(a)
d, dt, t, g, s, f, fi, e, r, p, rec = map(J, ("districts", "district_temperature", "temperature", "glacier", "snow", "forest", "fire", "emissions", "rain", "projection", "records"))
la, wi = J("lakes"), J("wind")
y = t["years"]; ix = y.index; b = slice(ix(1961), ix(1990) + 1); last = slice(-10, None)
ok("77 districts, all named in Nepali", len(d) == 77 and all(x["ne"] for x in d))
ok("district areas add up to Nepal", abs(sum(x["km2"] for x in d) - 147181) < 1500, sum(x["km2"] for x in d))
ok("years run without a gap", y == list(range(1950, y[-1] + 1)), f"{y[0]}-{y[-1]}")
ok("every district has every year", all(len(a) == len(y) and None not in a for a in dt["anom"]))
ok("national baseline averages zero", abs(mean(t["nat_anom"][b])) < .02)
ok("district baselines average zero", max(abs(mean(a[b])) for a in dt["anom"]) < .02)
ok("no impossible anomaly", max(abs(v) for a in dt["anom"] for v in a) < 5)
ok("our ERA5 matches the World Bank's ERA5", rec["check"]["r"] > .999 and rec["check"]["maxdiff"] < .1, rec["check"])
ok("claim: all 77 districts are warming", all(q["dec"] > 0 and q["p"] < .05 for q in dt["trend"]))
ok("claim: warming is fastest in the high mountains", t["belts"][-1]["t75"]["dec"] > 1.5 * t["belts"][0]["t75"]["dec"], [q["t75"]["dec"] for q in t["belts"]])
ok("claim: DHM stations show the same order", [q["dec"] for q in rec["dhm_belts"]] == sorted(q["dec"] for q in rec["dhm_belts"]))
ok("claim: the freezing line has climbed", mean(t["freeze"][last]) - mean(t["freeze"][b]) > 100, round(mean(t["freeze"][last]) - mean(t["freeze"][b])))
m = g["mwe"]; runs = [sum(m[i:i + 4]) for i in range(len(m) - 3)]
ok("claim: the last four glacier years are the worst run", runs[-1] == min(runs), round(runs[-1], 2))
left = 100 * (1 + g["gt_since_2000"] / g["mass2000_gt"]); mod = g["proj"]["ssp245"]["mass"]["median"][g["years"][-1] - 2000]
ok("glacier record and ice model agree", abs(left - mod) < 6, f"{left:.0f}% against {mod:.0f}%")
ok("claim: about half the ice is gone by 2050 on every path", all(40 < q["mass"]["median"][50] < 55 for q in g["proj"].values()))
ok("claim: winter snow has no detectable trend", s["trend"]["p"] > .1, s["trend"]["p"])
w = {q[0]: q[1] for q in s["winter"]}; ok("claim: 2022 had nearly twice the snow of 2021", 1.7 < w[2022] / w[2021] < 2.1, round(w[2022] / w[2021], 2))
ok("forest: district losses add up", abs(sum(f["d_loss"]) - sum(f["loss_km2"])) < 2)
q = f["primary"]; own = dict(zip(f["years"], f["loss_km2"])); pl = sum(q["loss_km2"]); rest = f["canopy2000_km2"] - q["extent_km2"]
ok("forest: our loss matches Global Nature Watch every year", max(abs(own[k] - v) for k, v in zip(q["years"], q["all_loss_km2"])) < .5)
ok("forest: old-forest loss is part of all loss", all(0 < a < b for a, b in zip(q["loss_km2"], q["all_loss_km2"])), f"{pl:.1f} km2")
ok("claim: old humid forest was lost more slowly than the rest", pl / q["extent_km2"] < .75 * (sum(q["all_loss_km2"]) - pl) / rest, f"{100 * pl / q['extent_km2']:.2f}% against {100 * (sum(q['all_loss_km2']) - pl) / rest:.2f}%")
ok("claim: Nepal emits about 4 of 10,000 tonnes", 3 < e["share"] * 100 < 5, e["share"])
ok("claim: warm nights rose, hot days did not", mean(t["warmnight_low"][last]) > 1.4 * mean(t["warmnight_low"][b]) and abs(mean(t["hot35_low"][last]) / mean(t["hot35_low"][b]) - 1) < .25)
ok("rain: plausible national totals", all(900 < v < 2300 for v in r["annual"]))
ok("projections: hotter paths end hotter", (lambda q: q == sorted(q))([p["tas"][k]["median"][-1] for k in ("ssp126", "ssp245", "ssp370", "ssp585")]))
ok("lakes: we reproduce the authors' Koshi totals", la["check_koshi_km2"] == [126.8, 135.6], la["check_koshi_km2"])
ok("lakes: parts add up to the whole", all(abs(a - b - c) < .03 for a, b, c in zip(la["all"]["km2"], la["fed"]["km2"], la["not_fed"]["km2"])) and all(abs(a - sum(q)) < .03 for a, *q in zip(la["fed"]["km2"], *(b["km2"] for b in la["basins"].values()))))
ok("claim: glacier-fed lakes grew in the Koshi basin", la["basins"]["Koshi"]["lo"] > 0 and la["basins"]["Koshi"]["p"] < .01, la["basins"]["Koshi"]["pct"])
ok("claim: other lakes and basins show no clear change", all(q["p"] > .05 for q in (la["not_fed"], la["basins"]["Gandaki"], la["basins"]["Karnali"])))
ok("lakes: map and text count the same lakes", len(la["dots"]) == la["tested"]["n"] and sum(q[3] == 1 for q in la["dots"]) == la["tested"]["up"], la["tested"])
top = sorted(range(77), key=lambda k: -wi["district"][k]); ok("claim: Mustang is windiest, well ahead of the rest", d[top[0]]["n"] == "Mustang" and wi["district"][top[0]] > 1.3 * wi["district"][top[1]], [d[k]["n"] for k in top[:4]])
ok("wind: plausible speeds", all(1 < v < 12 for v in wi["district"]))
ok("no NaN in any file", all("NaN" not in q.read_text(encoding="utf-8") for q in D.glob("*.json")))
print(f"\n{n - len(bad)}/{n} checks passed")
sys.exit(bool(bad))
