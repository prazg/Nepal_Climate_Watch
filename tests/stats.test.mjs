// Checks the browser's trend test against pymannkendall on the site's own data.
import { readFileSync } from "node:fs"; import { test } from "node:test"; import assert from "node:assert/strict";
import { trend } from "../assets/js/stats.js";
const T = JSON.parse(readFileSync(new URL("../data/temperature.json", import.meta.url))), R = JSON.parse(readFileSync(new URL("../data/records.json", import.meta.url)));
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);
test("belt trends match the pipeline", () => { for (const b of T.belts) { const q = trend(T.years.map((y, i) => [y, b.anom[i]]).filter(d => d[0] >= 1975)); near(q.slope * 10, b.t75.dec, .006, b.name); near(q.lo * 10, b.t75.lo, .012, b.name + " lo"); near(q.hi * 10, b.t75.hi, .012, b.name + " hi"); } });
test("Pyramid trend and p-value match", () => { const p = R.pyramid; for (const k of ["Tmin", "Tmean", "Tmax"]) { const q = trend(p.years.map((y, i) => [y, p[k][i]])); near(q.slope * 10, p["t_" + k].dec, .01, k); near(q.p, p["t_" + k].p, .04, k + " p"); } });
test("a flat series has no trend and a steep one does", () => { assert.ok(trend([...Array(30)].map((_, i) => [i, i % 2])).p > .5); assert.ok(trend([...Array(30)].map((_, i) => [i, i * 2 + i % 3])).p < .001); });
