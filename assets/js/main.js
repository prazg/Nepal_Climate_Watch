import { t, num, yr, date, lang, setLang } from "./i18n.js";
import { plot, tip, esc } from "./plot.js";
import { Cloth, colour, ramp, border, thread } from "./cloth.js";
import { trend, mean } from "./stats.js";

const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const get = n => fetch(`data/${n}.json`).then(r => { if (!r.ok) throw Error(n); return r.json(); });
const [D, DT, T, G, SN, FO, FI, EM, RA, PR, TE, RE, LA, WI] = await Promise.all(["districts", "district_temperature", "temperature", "glacier", "snow", "forest", "fire", "emissions", "rain", "projection", "terrain", "records", "lakes", "wind"].map(get));

const Y = T.years, y0 = Y[0], ly = Y.at(-1), ix = y => Y.indexOf(y), span = (a, p, q, yy = Y) => mean(a.filter((_, i) => yy[i] >= p && yy[i] <= q));
const zip = (a, b) => a.map((y, i) => [y, b[i]]), last = a => a.at(-1), at = (a, y) => a.find(d => d[0] === y)?.[1];
const st = { lens: "c", k: null, born: 1990, map: "warm", ssp: "ssp245", lake: "barun", yr: ly };
try { Object.assign(st, JSON.parse(localStorage.getItem("ncw") || "{}")); } catch {}
if (!(st.k >= 0 && st.k < 77)) st.k = null; st.born = Math.max(y0, Math.min(ly - 9, +st.born || 1990)); st.yr = ly;
const save = () => { try { localStorage.setItem("ncw", JSON.stringify({ lens: st.lens, k: st.k, born: st.born })); } catch {} };
const dn = k => lang() === "ne" ? D[k].ne : D[k].n, dirn = (v, a, b) => v >= 0 ? a : b;
const TABLES = {}; // filled by each chart, read by the numbers dialog

/* ---------- figures used in the text ---------- */
const F = {}; {
  { const q = FO.primary, sum = a => a.reduce((x, y) => x + y, 0), o = sum(q.loss_km2); F.pk = o; F.pl = 100 * o / q.extent_km2; F.nl = 100 * (sum(q.all_loss_km2) - o) / (FO.canopy2000_km2 - q.extent_km2); F.pr = sum(q.loss_km2.slice(-5)) / 5; }
  const m = G.mwe, i0 = G.years.indexOf(2001), rec = RE.pyramid, mx = SN.winter.reduce((a, b) => b[2] > a[2] ? b : a), mn = SN.winter.reduce((a, b) => b[2] < a[2] ? b : a), lw = last(SN.winter), s75 = a => trend(zip(Y, a).filter(d => d[0] >= 1975));
  const hot = s75(T.hot35_low), rn = trend(zip(RA.monsoon_years, RA.monsoon)), fires = [...FI.annual].sort((a, b) => b[1] - a[1]).slice(0, 3).map(d => d[0]).sort(), ghg = last(EM.ghg_mt), co2 = last(EM.co2)[1], pop = at(EM.pop, ghg[0]), ftot = FI.monthly.flat().reduce((a, b) => a + b);
  const lm = (() => { for (let i = T.month_years.length - 1; i >= 0; i--) for (let k = 11; k >= 0; k--) if (T.month_anom[i][k] != null) return [T.month_years[i], k, T.month_anom[i][k]]; })();
  Object.assign(F, { w: span(T.nat_anom, ly - 9, ly), top: Y[T.nat_anom.indexOf(Math.max(...T.nat_anom))], cum: -m.reduce((a, b) => a + b, 0), lm, dz: span(T.freeze, ly - 9, ly) - span(T.freeze, 1961, 1990), f0: span(T.freeze, 1961, 1990),
    k0: span(T.below0_km2, 1961, 1990), k1: span(T.below0_km2, ly - 9, ly), pz: 5035 + mean(rec.Tmean) / -T.lapse * 1000, pm: mean(rec.Tmean), neg: m.filter(v => v < 0).length, ny: m.length, obs: 100 * (1 + G.gt_since_2000 / G.mass2000_gt), mod: G.proj.ssp245.mass.median[G.years.at(-1) - 2000],
    mx, mn, lw, hot, rn, fires, n0: span(T.warmnight_low, 1961, 1990), n1: span(T.warmnight_low, ly - 9, ly), d0: span(T.hot35_low, 1961, 1990), d1: span(T.hot35_low, ly - 9, ly), ghg, og: 100 * (1 - at(EM.co2_pc_edgar, ghg[0]) * pop / 1e6 / ghg[1]), ms: 100 * FI.monthly.reduce((a, q) => a + q[2] + q[3] + q[4], 0) / ftot,
    fp: trend(FI.annual).p, gx: co2 / at(EM.co2, 2000), mf: last(T.belts).t75.dec / T.belts[0].t75.dec, need: Math.round((14031 - 4120) / 4 / 10) * 10, pace: Math.round((4120 - 3500) / 2 / 10) * 10 });
}
const pv = p => p < .001 ? (lang() === "ne" ? "< ०.००१" : "< 0.001") : "= " + num(p, p < .1 ? 3 : 2);
const pp = p => num(p, p < .1 ? 3 : 2);
const vars = () => ({ y0: yr(y0), ly: yr(ly), dz: num(Math.round(F.dz / 10) * 10), k0: num(Math.round(F.k0 / 100) * 100), k1: num(Math.round(F.k1 / 100) * 100), r2: num(T.freeze_r2, 2), lapse: num(-T.lapse, 2), ft: num(T.freeze_trend.dec), fl: num(T.freeze_trend.lo), fh: num(T.freeze_trend.hi), pm: num(F.pm, 1), pz: num(Math.round(F.pz / 100) * 100),
  neg: num(F.neg), ny: num(F.ny), cum: num(F.cum, 1), km: num(G.km2), gt: num(-G.gt_since_2000, 1), obs: num(F.obs), mod: num(F.mod), mn: num(-F.mn[2]), mny: yr(F.mn[0]), mx: num(F.mx[2]), mxy: yr(F.mx[0]), wy: yr(F.lw[0]), lv: num(Math.abs(F.lw[2])), ld: F.lw[2] >= 0 ? { en: "above", ne: "बढी" }[lang()] : { en: "below", ne: "कम" }[lang()], ss: num(SN.trend.dec), sp: pp(SN.trend.p), sn: num(SN.winter.length),
  f: num(last(FO.surveys)[1], 0), y1: yr(F.fires[0]), y2: yr(F.fires[1]), y3: yr(F.fires[2]), loss: num(FO.loss_km2.reduce((a, b) => a + b, 0)), hy: yr(last(FO.years)), pct: num(FO.loss_pct, 1), gn: num(Math.round(FO.gain_2000_2020_km2 / 10) * 10), pe: num(FO.primary.extent_km2), pk: num(F.pk, 0), pl: num(F.pl, 1), nl: num(F.nl, 1), py: yr(last(FO.primary.years)), pr: num(F.pr, 1), p5: yr(last(FO.primary.years) - 4), fp: pp(F.fp), w0: yr(LA.years[0]), w1: yr(last(LA.years)), nd: num(LA.dots.length), n8: num(LA.all.n), kp: num(LA.basins.Koshi.pct), kv: pv(LA.basins.Koshi.p), kn: num(LA.basins.Koshi.n), kq: num(LA.basins.Koshi.pct, 0, true), fdp: num(LA.fed.pct, 1, true), fdv: pv(LA.fed.p), np: num(LA.not_fed.pct, 1, true), nv: pv(LA.not_fed.p), ap: num(LA.all.pct, 1, true), av: pv(LA.all.p), rap: num(LA.radar.pct, 1, true), rav: pv(LA.radar.p), up: num(LA.tested.up), te: num(LA.tested.n), dn: num(LA.tested.down), uk: num(LA.tested.up_koshi_pct), cn: num(LA.now.china_pct),
  lo: num(4500), mu: num(Math.max(...WI.district), 1), na: num(WI.nepal, 1), ...(([, b, c]) => ({ windy2: dn(b), windy3: dn(c) }))(D.map((_, k) => k).sort((a, b) => WI.district[b] - WI.district[a])), hi: num(WI.windiest_tenth_above_4500m_pct), ms: num(F.ms), cy: yr(EM.year), pc: num(last(EM.co2_pc)[1], 1), wc: num(EM.peers.World, 1), co2: num(last(EM.co2)[1], 1), cs: num(EM.cum_share, 3), ghg: num(F.ghg[1], 0), gy: yr(F.ghg[0]), og: num(F.og), gx: num(F.gx, 0), mf: num(F.mf, 1),
  n0: num(F.n0), n1: num(F.n1), d0: num(F.d0), d1: num(F.d1), dp: pp(F.hot.p), rs: num(F.rn.slope * 10), rp: pp(F.rn.p), rl: D.map((d, k) => [k, trend(zip(RA.monsoon_years, RA.d_monsoon[k]))]).filter(([, r]) => r.p < .01 && r.slope < 0).sort((a, b) => a[1].p - b[1].p).map(([k]) => dn(k)).join(", "), a: num(G.proj.ssp126.mass.median[100]), b: num(G.proj.ssp585.mass.median[100]) });

/* ---------- text ---------- */
function text() {
  document.documentElement.lang = lang(); const v = vars();
  $$("[data-t]").forEach(e => { const k = e.dataset.t, w = { ...v }; if (k === "co_h") w.n = num(EM.share * 100); e.textContent = t(k, w); });
  $$("[data-read]").forEach(e => { const k = e.dataset.read, w = { ...v }; if (k === "ice") { w.n = num(G.n); w.fl = num(F.cum / 3); } if (k === "carbon") w.hy = num(last(EM.hydro)[1]); e.innerHTML = `<div class="mini" role="group" aria-label="${esc(t("lens_label"))}">${["c", "s", "p"].map(l => `<button data-lens="${l}" aria-pressed="${l === st.lens}">${esc(t("lens_" + l))}</button>`).join("")}</div><p>${esc(t(`${k}_${st.lens}${k === "snow" ? "_" : ""}`, w))}</p>`; });
  $("#lang-en").setAttribute("aria-pressed", lang() === "en"); $("#lang-ne").setAttribute("aria-pressed", lang() === "ne");
  $$("#lens button").forEach(b => b.setAttribute("aria-pressed", b.dataset.lens === st.lens));
  const opt = (k, s) => `<option value="${k}"${s ? " selected" : ""}>${esc(dn(k))}</option>`, al = D.map((_, i) => i).sort((a, b) => dn(a).localeCompare(dn(b), lang()));
  $("#pick").innerHTML = `<option value="">${esc(t("choose"))}</option>` + al.map(k => opt(k, k === st.k)).join(""); $("#pick2").innerHTML = al.map(k => opt(k, k === (st.k ?? 29))).join(""); $("#brfor").innerHTML = `<option value="">${esc(t("nepal"))}</option>` + al.map(k => opt(k)).join("");
  $("#mapmode").innerHTML = ["warm", "ice", "tree", "rain", "hot"].map(k => `<option value="${k}"${k === st.map ? " selected" : ""}>${esc(t("m_" + k))}</option>`).join("");
  const mon = date(F.lm[0], F.lm[1]);
  $("#facts").innerHTML = [["fa1", { w: num(F.w, 1, true), top: yr(F.top), y0: yr(y0) }], ["fa2", { cum: num(F.cum) }], ["fa3", { sh: num(EM.share, 2), cy: yr(EM.year), ps: num(EM.pop_share, 2) }], ["fa4", { mv: num(F.lm[2], 1, true), mn: mon }]].map(([k, w]) => `<div><dt>${esc(t(k, w))}</dt><dd>${esc(t(k + "d", w))}</dd></div>`).join("");
  const bd = new Date(document.lastModified); $("#built").textContent = t("built", { m: mon, d: date(bd.getFullYear(), bd.getMonth(), bd.getDate()) });
  $("#readout").innerHTML = st.k == null ? esc(t("hover")) : cellText({ k: st.k, c: Y.length - 1 });
  document.title = lang() === "ne" ? "जलवायु नेपाल: नेपालको जलवायु अवलोकन" : "Jalvayu Nepal: Nepal climate watch";
}
const cellText = h => { const v = DT.anom[h.k][h.c]; return t(v >= 0 ? "cell_w" : "cell_c", { d: esc(dn(h.k)), y: yr(Y[h.c]), v: num(Math.abs(v), 1) }); };

/* ---------- cloth ---------- */
const cloth = new Cloth($("#loom"), D, DT, { t, num: yr, hover: h => { $("#readout").innerHTML = h ? cellText(h) : st.k == null ? esc(t("hover")) : cellText({ k: st.k, c: Y.length - 1 }); }, pick: k => choose(k) });
function choose(k) { st.k = k; cloth.sel = k; cloth.draw(); $("#pick").value = k ?? ""; if (k != null) $("#pick2").value = k; $("#readout").innerHTML = k == null ? esc(t("hover")) : cellText({ k, c: Y.length - 1 }); save(); card(); map(); }
$("#pick").onchange = e => choose(e.target.value === "" ? null : +e.target.value); $("#pick2").onchange = e => choose(+e.target.value);
$("#born").value = st.born; $("#born").min = y0; $("#born").max = ly - 9; $("#born").onchange = e => { st.born = Math.max(y0, Math.min(ly - 9, +e.target.value || 1990)); e.target.value = st.born; save(); card(); };
TABLES.cloth = () => [[t("year"), ...D.map((_, k) => dn(k))], ...Y.map((y, c) => [y, ...D.map((_, k) => DT.anom[k][c])])];

/* ---------- map ---------- */
const lerp = (a, b, f) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * f)).join()})`, seq = (hi, lo = [226, 233, 246]) => f => lerp(lo, hi, Math.max(0, Math.min(1, f)));
const rainNow = k => 100 * (span(RA.d_monsoon[k], last(RA.monsoon_years) - 9, last(RA.monsoon_years), RA.monsoon_years) / span(RA.d_monsoon[k], 1981, 2010, RA.monsoon_years) - 1);
const gl = Object.fromEntries(G.districts.map(d => [d.n, d]));
const MAPS = {
  warm: { v: k => DT.trend[k].dec, c: v => seq([170, 8, 48], [255, 226, 232])((v - .05) / .32), d: 2, st: [.1, .2, .3] },
  ice: { v: k => { const g = gl[D[k].n]; return g && g.km2 > 3 ? -g.mwe : null; }, c: v => seq([10, 44, 134], [214, 226, 250])((v - 2) / 18), d: 1, st: [5, 10, 15] },
  tree: { v: k => FO.d_canopy[k] > 25 ? 100 * FO.d_loss[k] / FO.d_canopy[k] : null, c: v => seq([140, 78, 0], [250, 232, 204])(v / 5), d: 1, st: [1, 3, 5] },
  rain: { v: rainNow, c: v => colour(-v, 25), d: 0, st: [-20, -10, 0, 10, 20], sg: true },
  hot: { v: k => span(DT.hot35[k], ly - 9, ly), c: v => seq([170, 8, 48], [255, 236, 240])(v / 75), d: 0, st: [0, 25, 50, 75] }
};
const LX = 80.02, LY = 30.5, KX = 100 * Math.cos(28.4 * Math.PI / 180), px = p => `${((p[0] - LX) * KX).toFixed(1)},${((LY - p[1]) * 100).toFixed(1)}`, MW = (88.25 - LX) * KX, MH = 416;
function map() {
  const m = MAPS[st.map], el = $("#map");
  if (!el.dataset.ok) { el.dataset.ok = 1; el.innerHTML = `<svg viewBox="0 0 ${MW} ${MH}" role="img">${D.map(d => `<path data-k="${d.id}" d="${d.g.map(r => "M" + r.map(px).join("L") + "z").join("")}"/>`).join("")}</svg>`;
    const say = e => { const k = e.target.dataset?.k; if (k == null) return tip(); const v = MAPS[st.map].v(+k); tip(`<b>${esc(dn(+k))}</b><br>${v == null ? esc(t(st.map === "ice" ? "none" : "–")) : `${num(v, MAPS[st.map].d, MAPS[st.map].sg)} ${esc(t("u_" + st.map))}`}`, e.clientX, e.clientY); };
    el.addEventListener("pointermove", say); el.addEventListener("pointerleave", () => tip()); el.addEventListener("click", e => { const k = e.target.dataset?.k; if (k != null) choose(+k); }); }
  el.querySelector("svg").setAttribute("aria-label", t("m_" + st.map));
  el.querySelectorAll("path").forEach(p => { const k = +p.dataset.k, v = m.v(k); p.setAttribute("fill", v == null ? "var(--panel)" : m.c(v)); p.classList.toggle("sel", k === st.k); if (k === st.k) p.parentNode.append(p); });
  $("#maplegend").innerHTML = m.st.map(v => `<i style="background:${m.c(v)}"></i><span>${num(v, v % 1 ? 1 : 0, m.sg)}</span>`).join("") + `<span>${esc(t("u_" + st.map))}</span>`; $("#mapsrc").textContent = t("s_" + st.map);
  const rk = D.map((_, k) => [k, m.v(k)]).filter(d => d[1] != null).sort((a, b) => b[1] - a[1]), col = (h, a) => `<div><h4>${esc(t(h))}</h4><ol>${a.map(([k, v]) => `<li><button data-pick="${k}">${esc(dn(k))}</button><span>${num(v, m.d, m.sg)}</span></li>`).join("")}</ol></div>`;
  $("#rank").innerHTML = col("rk1", rk.slice(0, 5)) + col("rk2", rk.slice(-5).reverse());
  TABLES.map = () => [[t("district"), `${t("m_" + st.map)} (${t("u_" + st.map)})`], ...D.map((_, k) => [dn(k), m.v(k) == null ? "" : +m.v(k).toFixed(3)])];
}
$("#rank").onclick = e => { const b = e.target.closest("[data-pick]"); if (b) choose(+b.dataset.pick); };
$("#mapmode").onchange = e => { st.map = e.target.value; map(); };

// Rain is judged district by district. With 77 tests about four would pass p < 0.05 by luck, so 0.01 is used.
const rainTrend = a => { const r = trend(zip(RA.monsoon_years, a)); return r.p < .01 ? t(r.slope < 0 ? "r_dn" : "r_up", { v: num(Math.abs(r.slope * 10)) }) : t("r_no"); };

/* ---------- personal card ---------- */
let liveKey = null;
function card() {
  const k = st.k ?? 29, b = st.born, a = DT.anom[k], b1 = Math.max(y0, b - 4), b2 = b1 + 9, dv = span(a, ly - 9, ly) - span(a, b1, b2), f = dv / -T.lapse * 1000, li = [], say = (s, sub) => li.push(`<li>${s}${sub ? `<br><span class="note">${sub}</span>` : ""}</li>`);
  say(t("c1", { v: num(Math.abs(dv), 1), dir: t(dv >= 0 ? "warmer1" : "cooler1") }), t("c1s", { a1: yr(ly - 9), a2: yr(ly), b1: yr(b1), b2: yr(b2) }));
  if (dv > .1) say(t("c2", { m: num(Math.round(f / 10) * 10) }), t("c2s", { l: num(-T.lapse, 1) }));
  const h = DT.hot35[k], fr = DT.frost[k]; if (span(h, 1961, 1990) > 2) say(t("c6", { h1: num(span(h, ly - 9, ly)), h0: num(span(h, 1961, 1990)) })); else if (span(fr, 1961, 1990) > 5) say(t("c6b", { h1: num(span(fr, ly - 9, ly)), h0: num(span(fr, 1961, 1990)) }));
  const g = gl[D[k].n]; if (g && g.km2 > 3) say(t("c4", { g: num(-g.mwe, 1) }));
  const RY = RA.monsoon_years, RL = last(RY); say(t("c3", { r: num(span(RA.d_monsoon[k], RL - 9, RL, RY)), r0: num(span(RA.d_monsoon[k], 1981, 2010, RY)), tr: rainTrend(RA.d_monsoon[k]) }));
  if (FO.d_canopy[k] > 25) say(t("c5", { t: num(FO.d_loss[k], FO.d_loss[k] < 10 ? 1 : 0), p: num(100 * FO.d_loss[k] / FO.d_canopy[k], 1) }));
  $("#cardbody").innerHTML = `<h3>${esc(t("card_h", { d: dn(k), b: yr(b) }))}</h3><div class="thread" aria-hidden="true">${a.map((v, i) => `<i class="${Y[i] === b ? "b" : ""}" style="background:${colour(v)}"></i>`).join("")}</div><div class="ends"><span>${yr(y0)}</span><span>${esc(t("card_b"))}</span><span>${yr(ly)}</span></div><ul class="says">${li.join("")}</ul><p class="live" id="live"></p><button class="btn" id="share">${esc(t("share"))}</button><div id="pic"></div>`;
  $("#share").onclick = () => picture(k, dv, f); live(k);
}
async function live(k) {
  const el = $("#live"); el.textContent = t("live_wait"); const key = liveKey = k + lang(), [x, y] = D[k].c, q = `latitude=${y}&longitude=${x}&timezone=Asia%2FKathmandu`;
  try { const [w, a] = await Promise.all([`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m`, `https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=pm2_5`].map(u => fetch(u, { signal: AbortSignal.timeout(9000) }).then(r => { if (!r.ok) throw 0; return r.json(); })));
    if (liveKey === key) $("#live").textContent = t("live", { d: dn(k), t: num(w.current.temperature_2m), p: num(a.current.pm2_5) }); } catch { if (liveKey === key) $("#live").textContent = t("live_no"); }
}
async function picture(k, dv, f) {
  await document.fonts.ready; const c = document.createElement("canvas"), W = c.width = 1080, H = c.height = 1080, g = c.getContext("2d"), a = DT.anom[k]; g.fillStyle = "#0a2c86"; g.fillRect(0, 0, W, H);
  const cw = W / a.length; a.forEach((v, i) => { g.fillStyle = colour(v); g.fillRect(i * cw, 330, cw + .6, 484); }); for (let r = 0; r < 22; r++) thread(g, 0, 330 + r * 22, W, 22);
  g.fillStyle = "#fff"; g.font = "700 92px Anek"; g.fillText(dn(k), 60, 140); g.font = "500 44px Anek"; g.fillStyle = "#c9d6f8"; g.fillText(`${yr(y0)}–${yr(ly)}`, 60, 205); g.fillStyle = "#fff"; g.font = "600 50px Anek"; g.fillText(t("pic1", { v: num(Math.abs(dv), 1), dir: t(dv >= 0 ? "warmer1" : "cooler1"), b: yr(st.born) }), 60, 280, 960);
  const lines = [t("card_h", { d: dn(k), b: yr(st.born) }), dv > .1 ? t("c2", { m: num(Math.round(f / 10) * 10) }).replace(/<[^>]+>/g, "") : "", "ERA5 / Copernicus. prazg.github.io/Nepal_Climate_Watch"]; g.font = "600 42px Anek"; g.fillText(lines[0], 60, 900, 960); g.font = "400 36px Anek"; g.fillText(lines[1], 60, 955, 960); g.fillStyle = "#c9d6f8"; g.font = "400 28px Anek"; g.fillText(lines[2], 60, 1025, 960);
  const u = c.toDataURL("image/png"); $("#pic").innerHTML = `<img alt="${esc(lines[0])}" src="${u}" style="width:100%;margin-top:14px;display:block"><p class="note" style="margin-top:6px">${esc(t("saved"))}</p>`;
  try { const b = await (await fetch(u)).blob(), fl = new File([b], "jalvayu-nepal.png", { type: "image/png" }); if (navigator.canShare?.({ files: [fl] })) await navigator.share({ files: [fl] }); } catch {}
}

/* ---------- freezing line ---------- */
function section() {
  const n = TE.max.length, la = i => TE.lat[0] + (TE.lat[1] - TE.lat[0]) * (i + .5) / n, el = $("#section"), W = el.clientWidth || 800, big = W > 640, f0 = F.f0, f = T.freeze[ix(st.yr)], mx = zip(TE.max.map((_, i) => la(i)), TE.max), lo = zip(TE.low.map((_, i) => la(i)), TE.low), zero = a => a.map(d => [d[0], d[1], 0]);
  plot(el, { x: [TE.lat[0], TE.lat[1]], y: [0, 9400], h: big ? 430 : 330, m: { t: 26, b: 12, l: 46, r: 12 }, yt: [0, 2000, 4000, 6000, 8000], xt: [], fy: v => num(v), label: t("line_h"),
    marks: [{ t: "band", d: [[TE.lat[0], 9400, f], [TE.lat[1], 9400, f]], c: "var(--cool)", op: .13 }, { t: "band", d: zero(mx), c: "var(--faint)", op: .75 }, { t: "band", d: zero(lo), c: "var(--mute)", op: .75 }, { t: "band", d: mx.map(d => [d[0], Math.max(d[1], f), f]), c: "#ffffff", op: .92 }, { t: "line", d: mx, c: "var(--ink)", w: 1.2 },
      { t: "line", d: [[TE.lat[0], f0], [TE.lat[1], f0]], c: "var(--cool)", w: 2, dash: "7 6" }, { t: "line", d: [[TE.lat[0], f], [TE.lat[1], f]], c: "var(--warm)", w: 3 },
      { t: "text", em: 1, x: TE.lat[0], y: Math.min(f, f0), s: t("sec_l0", { f: num(f0) }), dx: 8, dy: 20 }, { t: "text", em: 1, x: TE.lat[0], y: Math.max(f, f0), s: t("sec_l1", { y: yr(st.yr), f: num(f) }), dx: 8, dy: -9 }, { t: "text", em: 1, x: 27.985, y: 8849, s: t("sec_e"), a: "end", dx: big ? -10 : -8, dy: -4 }, ...(big ? [{ t: "text", x: 27.805, y: 3440, s: t("sec_n"), a: "end", dx: -12, dy: 5, f: "var(--bg)" }, { t: "dots", d: [[27.805, 3440]], c: "var(--ink)", r: 5 }] : []), { t: "text", x: 26.5, y: 0, s: t("sec_s"), dx: 2, dy: -14 }] });
  const d = f - f0; $("#yearout").textContent = t("year_out", { y: yr(st.yr), f: num(f), d: num(Math.abs(d)), dir: t(d >= 0 ? "above" : "below") });
}
TABLES.line = () => [[t("year"), "m"], ...zip(Y, T.freeze)];
$("#yr").min = y0; $("#yr").max = ly; $("#yr").value = ly; $("#yr").oninput = e => { st.yr = +e.target.value; section(); };
let timer; $("#play").onclick = () => { if (timer) { clearInterval(timer); timer = null; $("#play").textContent = t("play"); return; } st.yr = y0; $("#play").textContent = t("pause"); timer = setInterval(() => { st.yr++; $("#yr").value = st.yr; section(); if (st.yr >= ly) { clearInterval(timer); timer = null; $("#play").textContent = t("play"); } }, 160); };
let secW = 0; new ResizeObserver(() => { const w = $("#section").clientWidth; if (secW && (w > 640) !== (secW > 640)) section(); secW = w; }).observe($("#section"));

/* ---------- helpers for charts ---------- */
const wc = d => d[1] < 0 ? "var(--warm)" : "var(--cool)", tt = (y, s) => `<b>${yr(y)}</b><br>${s}`, tab = (n, h, f) => TABLES[n] = () => [h, ...f()];
const bars = (el, d, o = {}) => plot(el, { x: [d[0][0] - .8, last(d)[0] + .8], y: o.y, h: o.h, fx: yr, fy: o.fy || (v => num(v, v % 1 ? 1 : 0)), m: o.m, label: o.label, marks: [{ t: "bars", d, c: o.c || "var(--cool)", err: o.err }, { t: "rule", y: Math.max(0, o.y[0]) }, ...(o.extra || [])], tip: y => tt(y, o.tip(at(d, y), y)) });
const hb = (el, rows, fmt) => { const mx = Math.max(...rows.map(r => Math.abs(r[1]))); el.innerHTML = rows.map(r => `<div><span>${esc(r[0])}</span><span class="t"><i style="width:${Math.max(.5, (rows[0][3] ? 48 : 70) * Math.abs(r[1]) / mx)}%;${r[2] ? `--c:${r[2]}` : ""}"></i><em>${fmt(r[1], r)}</em></span></div>`).join(""); };

function charts() {
  const s = st.lens === "s";
  bars($("#c-ice"), zip(G.years, G.mwe), { y: s ? [-1.9, .9] : [-1.4, .4], h: 320, c: wc, err: s ? d => G.sigma[G.years.indexOf(d[0])] : null, tip: (v, y) => `${num(v, 2, true)} m w.e. (±${num(G.sigma[G.years.indexOf(y)], 2)})`, label: t("ice_c1") }); tab("ice", [t("year"), "m w.e.", "1 sigma"], () => G.years.map((y, i) => [y, G.mwe[i], G.sigma[i]]));
  const fd = Object.entries(G.field).filter(([, f]) => f.s.length >= 10).map(([n, f]) => [n, mean(f.s.map(d => d[1])), "var(--warm)", f.s.length]).sort((a, b) => a[1] - b[1]); hb($("#c-field"), fd, (v, r) => `${num(v, 2)} <span class="note">${esc(t("yrs", { n: num(r[3]) }))}</span>`);
  tab("field", ["Glacier", t("year"), "m w.e."], () => Object.entries(G.field).flatMap(([n, f]) => f.s.map(d => [n, ...d])));
  bars($("#c-snow"), SN.winter.map(d => [d[0], d[2]]), { y: [-40, 45], h: 280, c: wc, fy: v => num(v, 0, true) + "%", m: { l: 48 }, tip: (v, y) => `${num(v, 0, true)}%, ${num(SN.winter.find(d => d[0] === y)[1])} km²`, label: t("snow_c") }); tab("snow", [t("year"), "km²", "% vs mean"], () => SN.winter.map(d => d.slice(0, 3)));
  const old = zip(FO.primary.years, FO.primary.loss_km2), wb = EM.forest_pct, sv = FO.surveys.map(d => d.slice(0, 2));
  plot($("#c-cover"), { x: [1989, 2026], y: [36, 48], h: 230, fx: yr, fy: v => num(v) + "%", m: { l: 42 }, marks: [{ t: "line", d: wb, c: "var(--grow)" }, { t: "dots", d: sv, c: "var(--ink)" }, { t: "text", em: 1, x: last(sv)[0], y: last(sv)[1], s: num(last(sv)[1], 1) + "%", a: "end", dy: -10 }, { t: "text", x: last(wb)[0], y: last(wb)[1], s: "FAO", a: "end", dy: 18 }], pts: [...new Set([...wb, ...sv].map(d => d[0]))], tip: y => { const q = FO.surveys.find(d => d[0] === y); return tt(y, [q && `${esc(q[2])}: ${num(q[1], 1)}%`, at(wb, y) != null && `FAO: ${num(at(wb, y), 1)}%`].filter(Boolean).join("<br>")); }, label: t("f1") }); tab("cover", [t("year"), "%", "Source"], () => [...FO.surveys.map(d => [d[0], d[1], `${d[2]} (${d[3]})`]), ...wb.map(d => [d[0], +d[1].toFixed(2), "FAO / World Bank"])]);
  bars($("#c-loss"), zip(FO.years, FO.loss_km2), { y: [0, 60], h: 230, c: "var(--earth)", extra: [{ t: "bars", d: old, c: "var(--old)" }], tip: (v, y) => `${num(v, 1)} km²${at(old, y) == null ? "" : `<br>${esc(t("old"))}: ${num(at(old, y), 1)} km²`}`, label: t("f2") }); tab("loss", [t("year"), "km²", t("old")], () => FO.years.map((y, i) => [y, FO.loss_km2[i], at(old, y) ?? ""]));
  bars($("#c-fire"), FI.annual, { y: [0, 8000], h: 230, c: "var(--earth)", m: { l: 48 }, tip: v => num(v), label: t("f3") }); tab("fire", [t("year"), "n"], () => FI.annual);
  sq($("#sq-p"), EM.pop_share * 100, "--cool"); sq($("#sq-c"), EM.share * 100, "--warm"); $("#sq-pt").innerHTML = t("sqp", { n: num(EM.pop_share * 100) }); $("#sq-ct").innerHTML = t("sqc", { n: num(EM.share * 100) });
  const pn = { Nepal: "नेपाल", India: "भारत", Bhutan: "भुटान", Bangladesh: "बङ्गलादेश", Pakistan: "पाकिस्तान", China: "चीन", "United Kingdom": "बेलायत", "United States": "अमेरिका", World: "विश्व" }, pe = Object.entries(EM.peers).sort((a, b) => b[1] - a[1]); hb($("#c-peer"), pe.map(([n, v]) => [lang() === "ne" ? pn[n] : n, v, n === "Nepal" ? "var(--warm)" : n === "World" ? "var(--cool)" : ""]), v => num(v, 1)); tab("peer", ["", "t CO2"], () => pe);
  const co = EM.co2.filter(d => d[0] >= 1970); bars($("#c-co2"), co, { y: [0, 20], h: 220, tip: v => `${num(v, 1)} Mt`, label: t("co3") }); tab("co2", [t("year"), "Mt CO2"], () => EM.co2);
  bars($("#c-cook"), EM.clean_cook, { y: [0, 60], h: 220, fy: v => num(v) + "%", tip: v => num(v) + "%", label: t("co4") }); tab("cook", [t("year"), "%"], () => EM.clean_cook);
  const pmv = EM.pm25; plot($("#c-pm"), { x: [pmv[0][0], last(pmv)[0]], y: [0, 65], h: 220, fx: yr, fy: v => num(v), marks: [{ t: "line", d: pmv, c: "var(--earth)" }, { t: "rule", y: 5, c: "var(--ink)" }, { t: "text", x: last(pmv)[0], y: 5, s: t("who"), a: "end", dy: -7 }], tip: y => tt(y, `${num(at(pmv, y), 0)} µg/m³`), label: t("co5") }); tab("pm", [t("year"), "ug/m3"], () => pmv);
  bars($("#c-rain"), zip(RA.monsoon_years, RA.monsoon), { y: [0, 1600], h: 280, m: { l: 50 }, tip: v => `${num(v)} mm`, label: t("pl1") }); tab("rain", [t("year"), "mm Jun-Sep"], () => zip(RA.monsoon_years, RA.monsoon));
  const hn = zip(Y, T.warmnight_low), hd = zip(Y, T.hot35_low); plot($("#c-hot"), { x: [y0, ly + 8], y: [0, 150], h: 280, fx: yr, fy: v => num(v), xt: [1950, 1975, 2000, 2025], marks: [{ t: "line", d: hd, c: "var(--cool)" }, { t: "line", d: hn, c: "var(--warm)", w: 2.5 }, { t: "text", em: 1, x: ly, y: last(hn)[1], s: t("nights"), a: "end", dx: 40, dy: -20 }, { t: "text", em: 1, x: ly, y: last(hd)[1], s: t("days"), a: "end", dx: 40, dy: 26 }], pts: Y, tip: y => tt(y, `${esc(t("nights"))}: ${num(at(hn, y))}<br>${esc(t("days"))}: ${num(at(hd, y))}`), label: t("pl2") }); tab("hot", [t("year"), "nights >=25C", "days >=35C"], () => Y.map((y, i) => [y, T.warmnight_low[i], T.hot35_low[i]]));
  const bn = [0, 1, 2, 3, 4], eb = T.belts.map(b => b.tx7114.dec), db = RE.dhm_belts.map(b => b.dec); plot($("#c-belt"), { x: [-.45, 4.45], y: [0, 1], yt: [0, .2, .4, .6, .8, 1], h: 300, fy: v => num(v, 1), xt: bn, fx: v => t("bn" + v), marks: [...bn.map(i => ({ t: "line", d: [[i, eb[i]], [i + 1e-6, db[i]]], c: "var(--rule)", w: 4 })), { t: "dots", d: zip(bn, eb), c: "var(--cool)", r: 7 }, { t: "dots", d: zip(bn, db), c: "var(--warm)", r: 7 }, { t: "text", em: 1, x: 3, y: db[3], s: t("dhm"), a: "end", dx: -13, dy: 4 }, { t: "text", em: 1, x: 4, y: eb[4], s: t("era"), a: "middle", dy: 24 }], pts: bn, tip: i => `<b>${esc(t("bn" + i))}</b><br>${esc(t("dhm"))}: ${num(db[i], 2)}<br>${esc(t("era"))}: ${num(eb[i], 2)}`, label: t("th1") }); tab("belt", ["", "DHM", "ERA5"], () => bn.map(i => [t("bn" + i), db[i], eb[i]]));
  const p = RE.pyramid, L = [["Tmax", "hi", "var(--warm)"], ["Tmean", "me", "var(--ink)"], ["Tmin", "lo", "var(--cool)"]]; plot($("#c-pyr"), { x: [1994, 2023], y: [-8, 4], h: 300, fx: yr, fy: v => num(v), marks: L.flatMap(([k, n, c]) => [{ t: "line", d: zip(p.years, p[k]), c }, { t: "text", em: 1, x: 2023, y: last(p[k]), s: t(n), a: "end", dy: k === "Tmin" ? 26 : -13 }]), pts: p.years, tip: y => tt(y, L.map(([k, n]) => `${esc(t(n))}: ${num(at(zip(p.years, p[k]), y), 1)} °C`).join("<br>")), label: t("th2") }); tab("pyr", [t("year"), "Tmax", "Tmean", "Tmin"], () => p.years.map((y, i) => [y, p.Tmax[i], p.Tmean[i], p.Tmin[i]]));
  $("#knots").innerHTML = [1, 2, 3, 4].map(i => `<div><h3>${esc(t("k" + i))}</h3><p>${esc(t(`k${i}t`, { a: num(p.t_Tmin.dec, 2, true), b: num(p.t_Tmax.dec, 2, true), k: num(RE.kathmandu.TMAX.trend.dec, 2) }))}</p></div>`).join("");
}
function sq(cv, n, col) { const W = cv.clientWidth || 300, q = Math.min(3, devicePixelRatio || 1); cv.width = cv.height = W * q; cv.style.height = W + "px"; const g = cv.getContext("2d"), s = getComputedStyle(cv), c = W * q / 100; g.fillStyle = s.getPropertyValue("--rule"); for (let i = 0; i < 1e4; i++) g.fillRect((i % 100) * c, Math.floor(i / 100) * c, c * .72, c * .72);
  const k = Math.round(n), w = Math.ceil(Math.sqrt(k)); g.fillStyle = s.getPropertyValue(col); for (let i = 0; i < k; i++) g.fillRect((47 + i % w) * c - c * .12, (47 + Math.floor(i / w)) * c - c * .12, c * 1.0, c * 1.0); }

/* ---------- lake and wind maps ---------- */
const outline = f => D.map(d => `<path data-k="${d.id}" d="${d.g.map(r => "M" + r.map(px).join("L") + "z").join("")}"${f ? ` fill="${f(d.id)}"` : ""}/>`).join("");
const LS = { 1: ["wa_up", "var(--cool)"], 0: ["wa_no", "var(--faint)"], "-1": ["wa_dn", "var(--earth)"] };
function water() {
  const el = $("#lakemap"), big = innerWidth < 600 ? 1.6 : 1, dots = [0, -1, 1].flatMap(s => LA.dots.map((d, i) => [d, i]).filter(([d]) => d[3] === s));
  el.innerHTML = `<svg viewBox="0 0 ${MW} ${MH}" role="img" aria-label="${esc(t("wa1", vars()))}">${outline()}${dots.map(([d, i]) => { const [x, y] = px(d).split(","); return `<circle data-i="${i}" cx="${x}" cy="${y}" r="${((1.7 + 4.4 * Math.sqrt(d[2])) * big).toFixed(1)}" fill="${LS[d[3]][1]}"/>`; }).join("")}</svg>`;
  el.onpointermove = el.onpointerdown = e => { const i = e.target.dataset?.i, k = e.target.dataset?.k; if (i != null) { const d = LA.dots[i]; tip(`<b>${num(d[2], d[2] < .1 ? 3 : 2)} km²</b><br>${esc(t(LS[d[3]][0]))}`, e.clientX, e.clientY); } else if (k != null) tip(esc(dn(+k)), e.clientX, e.clientY); else tip(); }; el.onpointerleave = () => tip();
  $("#lakekeys").innerHTML = [1, 0, -1].map(s => `<span><i style="background:${LS[s][1]}"></i>${esc(t(LS[s][0]))} (${num(LA.dots.filter(d => d[3] === s).length)})</span>`).join("");
  TABLES.lakes = () => [["lon", "lat", "km²", ""], ...LA.dots.map(d => [d[0], d[1], d[2], t(LS[d[3]][0])])];
  const pc = q => q.km2.map((v, i) => [LA.years[i], 100 * (v / q.km2[0] - 1)]), ser = [["Gandaki", LA.basins.Gandaki, "var(--mute)"], ["Karnali", LA.basins.Karnali, "var(--earth)"], ["wa_nf", LA.not_fed, "var(--mute)"], ["Koshi", LA.basins.Koshi, "var(--cool)"]];
  plot($("#c-lakes"), { x: [LA.years[0], last(LA.years)], y: [-16, 14], yt: [-15, -10, -5, 0, 5, 10], h: 330, fx: yr, fy: v => num(v, 0, true) + "%", m: { l: 48, r: 16, t: 26 }, xt: [2017, 2019, 2021, 2023], marks: [{ t: "rule", y: 0, c: "var(--rule)" }, ...ser.map(([k, q, c]) => ({ t: "line", d: pc(q), c, w: k === "Koshi" ? 3.4 : 2, dash: k === "wa_nf" ? "5 5" : "" })), { t: "text", em: 1, x: last(LA.years), y: last(pc(ser[3][1]))[1], s: `${t("Koshi")} ${num(last(pc(ser[3][1]))[1], 0, true)}%`, a: "end", dy: -10 }], pts: LA.years, tip: y => tt(y, [3, 0, 1, 2].map(i => ser[i]).map(([k, q]) => `${esc(t(k))}: ${num(at(pc(q), y), 1, true)}%`).join("<br>")), label: t("wa2", vars()) });
  $("#chgkeys").innerHTML = [3, 0, 1, 2].map(i => ser[i]).map(([k, q, c]) => `<span><i${k === "wa_nf" ? ' class="d"' : ""} style="--c:${c}"></i>${esc(t(k))} ${num(q.pct, 0, true)}%</span>`).join("");
  TABLES.lakechg = () => [[t("year"), ...[3, 0, 1, 2].map(i => `${t(ser[i][0])} km²`)], ...LA.years.map((y, i) => [y, ...[3, 0, 1, 2].map(j => ser[j][1].km2[i])])];
}
function wind() {
  const v = WI.district, c = x => seq([10, 44, 134], [222, 232, 250])((x - 1.5) / 5.7), el = $("#windmap"), rk = v.map((x, k) => [k, x]).sort((a, b) => b[1] - a[1]);
  el.innerHTML = `<svg viewBox="0 0 ${MW} ${MH}" role="img" aria-label="${esc(t("wi_h"))}">${outline(k => c(v[k]))}</svg>`;
  el.onpointermove = el.onpointerdown = e => { const k = e.target.dataset?.k; k == null ? tip() : tip(`<b>${esc(dn(+k))}</b><br>${num(v[k], 1)} m/s`, e.clientX, e.clientY); }; el.onpointerleave = () => tip();
  $("#windlegend").innerHTML = [2, 3, 4, 5, 6, 7].map(x => `<i style="background:${c(x)}"></i><span>${num(x)}</span>`).join("") + "<span>m/s</span>";
  hb($("#c-wind"), rk.slice(0, 8).map(([k, x], i) => [dn(k), x, i ? "" : "var(--cool)"]), x => num(x, 1)); TABLES.wind = () => [[t("district"), "m/s"], ...D.map((_, k) => [dn(k), v[k]])];
}

/* ---------- lakes and sky ---------- */
const LK = { barun: "2025-11-14", imja: "2026-10-23", tsho: "2026-10-13", thulagi: "2025-11-10" };
function lake() { $("#lakes").innerHTML = Object.keys(LK).map(k => `<button data-lake="${k}" aria-pressed="${k === st.lake}"><span>${esc(t("l_" + k))}</span></button>`).join(""); const [n, o] = $$("#swipe img").map(i => i); n.src = `assets/img/${st.lake}_now.jpg`; o.src = `assets/img/${st.lake}_then.jpg`; n.alt = `${t("l_" + st.lake)} ${LK[st.lake]}`; o.alt = `${t("l_" + st.lake)} 2000`; $("#swipe .r").textContent = yr(LK[st.lake].slice(0, 4)); $("#swipe .l").textContent = yr(2000); { const q = LA.named[st.lake]; $("#laketext").innerHTML = `${t(`l_${st.lake}t`)} ${esc(t("l_grow", { w0: yr(LA.years[0]), w1: yr(last(LA.years)), a: num(q[0], 2), b: num(last(q), 2) }))}`; } }
$("#lakes").onclick = e => { const b = e.target.closest("button"); if (b) { st.lake = b.dataset.lake; lake(); } }; $("#swipex").oninput = e => $("#swipe").style.setProperty("--x", e.target.value + "%");
{ const d = $("#skyday"), y = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10); d.max = y; d.value = "2025-12-05"; /* a clear day */ }
$("#skygo").onclick = () => { const l = $("#skylayer").value, d = $("#skyday").value, box = $("#sky"); if (!d) return; box.innerHTML = `<p>${esc(t("sky_load"))}</p>`; const i = new Image(), base = l.includes("True") ? l : `MODIS_Terra_CorrectedReflectance_TrueColor,${l}`; let ok = 0; const no = () => { if (!ok) box.innerHTML = `<p>${esc(t("sky_no"))}</p>`; };
  i.onload = () => { ok = 1; box.replaceChildren(i); }; i.onerror = no; setTimeout(no, 25000); i.alt = `Nepal, ${d}`; i.src = `https://wvs.earthdata.nasa.gov/api/v1/snapshot?REQUEST=GetSnapshot&TIME=${d}&BBOX=26.3,80,30.5,88.3&CRS=EPSG:4326&LAYERS=${base},Coastlines_15m,Reference_Features_15m&FORMAT=image/jpeg&WIDTH=1245&HEIGHT=630`; };

/* ---------- future ---------- */
const SSP = ["ssp126", "ssp245", "ssp370", "ssp585"];
function future() {
  $("#ssp").innerHTML = SSP.map(k => `<button data-s="${k}" aria-pressed="${k === st.ssp}"><span>${esc(t(k))}</span></button>`).join(""); $("#ssptext").textContent = t(st.ssp + "t");
  const H = PR.tas.historical, b = mean(H.median.slice(45, 65)), hy = H.median.map((v, i) => [1950 + i, v - b]), ser = s => PR.tas[s].median.map((v, i) => [2015 + i, v - b]), bd = PR.tas[st.ssp], bl = mean(H.p10.slice(45, 65)), bh = mean(H.p90.slice(45, 65)), end = s => last(ser(s))[1];
  plot($("#c-fut"), { x: [1950, 2100], y: [-1.5, 8.5], yt: [0, 2, 4, 6, 8], h: 340, fx: yr, fy: v => num(v, 0, true) + "°", m: { l: 44, r: 78 }, xt: [1950, 2000, 2050, 2100], marks: [{ t: "band", d: bd.p10.map((v, i) => [2015 + i, v - bl, bd.p90[i] - bh]), c: "#fff", op: .2 }, { t: "line", d: hy, c: "var(--mute)", w: 1.5 }, ...SSP.filter(s => s !== st.ssp).map(s => ({ t: "line", d: ser(s), c: "var(--faint)", w: 1.6 })), { t: "line", d: ser(st.ssp), c: "#fff", w: 3 }, { t: "rule", y: 0, c: "var(--rule)" }, ...["ssp126", "ssp585"].filter(s => s !== st.ssp).map(s => ({ t: "text", x: 2100, y: end(s), s: t(s), dx: 7, dy: 4 })), { t: "text", em: 1, x: 2100, y: end(st.ssp), s: num(end(st.ssp), 1, true) + "°", dx: 7, dy: 5 }], pts: [...Array(86)].map((_, i) => 2015 + i), tip: y => tt(y, SSP.map(s => `${esc(t(s))}: ${num(at(ser(s), y), 1, true)} °C`).join("<br>")), label: t("fu1") });
  const ice = s => G.proj[s].mass.median.map((v, i) => [2000 + i, v]), q = G.proj[st.ssp].mass; plot($("#c-futice"), { x: [2000, 2100], y: [0, 100], h: 340, fx: yr, fy: v => num(v) + "%", m: { l: 48, r: 78 }, xt: [2000, 2025, 2050, 2075, 2100], marks: [{ t: "band", d: q.p10.map((v, i) => [2000 + i, v, q.p90[i]]), c: "#fff", op: .2 }, ...SSP.filter(s => s !== st.ssp).map(s => ({ t: "line", d: ice(s), c: "var(--faint)", w: 1.6 })), { t: "line", d: ice(st.ssp), c: "#fff", w: 3 }, ...["ssp126", "ssp585"].filter(s => s !== st.ssp).map(s => ({ t: "text", x: 2100, y: last(ice(s))[1], s: t(s), dx: 7, dy: s === "ssp126" ? 2 : 10 })), { t: "text", em: 1, x: 2100, y: q.median[100], s: num(q.median[100]) + "%", dx: 7, dy: 5 }, { t: "dots", d: [[2050, q.median[50]]], c: "#fff" }, { t: "text", em: 1, x: 2050, y: q.median[50], s: `${yr(2050)}: ${num(q.median[50])}%`, dx: 12, dy: -8 }], pts: [...Array(101)].map((_, i) => 2000 + i), tip: y => tt(y, SSP.map(s => `${esc(t(s))}: ${num(at(ice(s), y))}%`).join("<br>")), label: t("fu2") });
  tab("fut", [t("year"), ...SSP.map(s => t(s))], () => [...Array(86)].map((_, i) => [2015 + i, ...SSP.map(s => +(PR.tas[s].median[i] - b).toFixed(2))])); tab("futice", [t("year"), ...SSP.map(s => t(s))], () => [...Array(101)].map((_, i) => [2000 + i, ...SSP.map(s => G.proj[s].mass.median[i])]));
  const c = (a, d) => `<td class="n"><b>${num(a[0], d)}</b><br><span class="note">${t("range", { a: num(a[1], d), b: num(a[2], d) })}</span></td>`; $("#t-fut").innerHTML = `<thead><tr><th>${esc(t("ft_h"))}</th><th class="n">${t("ft_base")}</th><th class="n">${t("ft_mid")}</th><th class="n">${t("ft_end")}</th></tr></thead><tbody>${["hd35", "tr26", "fd", "rx1day", "pr"].map(k => { const o = PR.idx[k]; return `<tr><td>${esc(t("x_" + k))}</td>${c(o.base, 0)}${c(o[st.ssp + "_2040"], 0)}${c(o[st.ssp + "_2080"], 0)}</tr>`; }).join("")}</tbody>`;
}
$("#ssp").onclick = e => { const b = e.target.closest("button"); if (b) { st.ssp = b.dataset.s; future(); } };

/* ---------- policy ---------- */
function policy() {
  const rail = (mx, now, marks, d = 0, u = "") => `<div class="rail"><i style="width:${100 * now / mx}%"></i><span class="u ${now / mx > .85 ? "end" : now / mx < .12 ? "start" : ""}" style="left:${100 * now / mx}%"><b>${num(now, d)}${u}</b></span>${marks.map(([y, v]) => `<u style="left:${100 * v / mx}%"></u><span class="d ${v / mx > .85 ? "end" : ""}" style="left:${100 * v / mx}%">${y ? yr(y) + ": " : ""}${num(v)}${u}</span>`).join("")}</div>`;
  $("#track").innerHTML = [["t1", rail(28500, 4120, [[2030, 14031], [2035, 28500]]), { need: num(F.need), pace: num(F.pace) }], ["t2", rail(100, 68.6, [["", 90], [2035, 95]].slice(1), 1, "%")], ["t3", rail(60, 46.08, [[2035, 46]], 1, "%")], ["t4", rail(2100000, 400000, [[2035, 2100000]])]].map(([k, r, v]) => `<div class="t"><h3 style="font-size:18px">${esc(t(k))}</h3>${r}<p>${esc(t(k + "n", v))}</p></div>`).join("");
  $("#money").innerHTML = `<p>${t("mit")}</p><div style="display:flex;height:26px;margin:10px 0 8px;gap:2px"><i style="width:14.7%;background:var(--cool)"></i><i style="flex:1;background:var(--faint)"></i></div><p class="note">${esc(t("mit2", { a: num(15), b: num(85) }))}</p><p style="margin-top:14px">${t("ada")}</p><p style="margin-top:10px">${t("red")}</p>`;
  $("#ledger").innerHTML = `<thead><tr><th>${t("ev")}</th><th>${t("loss")}</th></tr></thead><tbody>${[1, 2, 3, 4].map(i => `<tr><td>${esc(t("e" + i))}</td><td>${esc(t(`e${i}l`))}</td></tr>`).join("")}</tbody>`; brief();
}
function briefData() {
  const v = $("#brfor").value, k = v === "" ? null : +v, RY = RA.monsoon_years, RL = last(RY), a = k == null ? T.nat_anom : DT.anom[k], tr = k == null ? T.nat_trend["1975"] : DT.trend[k], rn = k == null ? RA.monsoon : RA.d_monsoon[k], A = [], hy = yr(last(FO.years));
  A.push(t("b_w", { v: num(span(a, ly - 9, ly), 1), r: num(tr.dec, 2), lo: num(tr.lo, 2), hi: num(tr.hi, 2) }), t("b_r", { r: num(span(rn, RL - 9, RL, RY)), r0: num(span(rn, 1981, 2010, RY)), tr: rainTrend(rn) }));
  const g = k == null ? { mwe: G.mwe.slice(G.years.indexOf(2001)).reduce((p, q) => p + q, 0), km2: 99 } : gl[D[k].n]; if (g && g.km2 > 3) A.push(t("b_g", { g: num(-g.mwe, 1) }));
  const lo = k == null ? FO.loss_km2.reduce((p, q) => p + q, 0) : FO.d_loss[k], ca = k == null ? FO.canopy2000_km2 : FO.d_canopy[k]; if (ca > 25) A.push(t("b_t", { t: num(lo, lo < 10 ? 1 : 0), p: num(100 * lo / ca, 1), hy }));
  if (k != null && span(DT.hot35[k], 1961, 1990) > 2) A.push(t("b_h", { h1: num(span(DT.hot35[k], ly - 9, ly)), h0: num(span(DT.hot35[k], 1961, 1990)) }));
  const H = mean(PR.tas.historical.median.slice(45, 65)), w = SSP.map(s => mean(PR.tas[s].median.slice(25, 45)) - H);
  return { h: t("bt", { d: k == null ? t("nepal") : dn(k) }), a: A, b: [t("b_f", { a: num(Math.min(...w), 1), b: num(Math.max(...w), 1) }), t("b_i")], c: [t("q1"), t("q2"), t("q3")], s: t("b_src") };
}
function brief() { const b = briefData(), u = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`; $("#brief").innerHTML = `<h3>${esc(b.h)}</h3><h4>${esc(t("bs1"))}</h4>${u(b.a)}<h4>${esc(t("bs2"))}</h4>${u(b.b)}<h4>${esc(t("bs3"))}</h4>${u(b.c)}<small>${esc(b.s)} prazg.github.io/Nepal_Climate_Watch</small>`; }
$("#brfor").onchange = brief; $("#brprint").onclick = () => print();
const toast = s => { const e = Object.assign(document.createElement("div"), { className: "toast", textContent: s }); e.setAttribute("role", "status"); ($("dialog[open]") || document.body).append(e); setTimeout(() => e.remove(), 2600); };
const copy = async s => { try { await navigator.clipboard.writeText(s); toast(t("copied")); } catch { toast(t("nocopy")); } };
$("#brcopy").onclick = () => { const b = briefData(), u = a => a.map(x => "- " + x).join("\n"); copy(`${b.h}\n\n${t("bs1")}\n${u(b.a)}\n\n${t("bs2")}\n${u(b.b)}\n\n${t("bs3")}\n${u(b.c)}\n\n${b.s}\nhttps://prazg.github.io/Nepal_Climate_Watch/`); };

/* ---------- lab ---------- */
const LAB = () => { const n = t("nepal"), A = [["nat", `${n}: ${t("r_mean")}`, "°C", zip(Y, T.nat_anom), 2], ["natx", `${n}: ${t("r_max")}`, "°C", zip(Y, T.nat_tx_anom), 2], ["natn", `${n}: ${t("lo")}`, "°C", zip(Y, T.nat_tn_anom), 2], ...T.belts.map((b, i) => ["b" + i, `${t("bn" + i)}: ${t("r_mean")}`, "°C", zip(Y, b.anom), 2]), ["fz", t("line_h"), "m", zip(Y, T.freeze), 0], ["ice", t("ice_c1"), "m w.e.", zip(G.years, G.mwe), 3], ["snow", t("snow_c"), "%", SN.winter.map(d => [d[0], d[2]]), 1], ["mon", t("pl1"), "mm", zip(RA.monsoon_years, RA.monsoon), 0], ["wn", t("nights"), t("u_day"), zip(Y, T.warmnight_low), 1], ["hd", t("days"), t("u_day"), zip(Y, T.hot35_low), 1], ["fire", t("f3"), t("u_det"), FI.annual, 0], ["co2", t("co3"), "Mt", EM.co2, 2], ["pyr", t("th2"), "°C", zip(RE.pyramid.years, RE.pyramid.Tmean), 2]]; D.forEach((_, k) => A.push(["d" + k, `${dn(k)}: ${t("r_mean")}`, "°C", zip(Y, DT.anom[k]), 2])); return A; };
let labs;
function lab(init) {
  labs = LAB(); const cur = $("#labs").value || "nat"; $("#labs").innerHTML = labs.map(l => `<option value="${l[0]}"${l[0] === cur ? " selected" : ""}>${esc(l[1])}</option>`).join(""); const q = labs.find(l => l[0] === cur), a0 = q[3][0][0], b0 = last(q[3])[0], A = $("#laba"), B = $("#labb"); A.min = B.min = a0; A.max = B.max = b0;
  if (init || !A.value) { A.value = Math.max(a0, 1975); B.value = b0; } const a = Math.max(a0, Math.min(b0, +A.value || a0)), b = Math.max(a0, Math.min(b0, +B.value || b0)), d = q[3].filter(p => p[0] >= a && p[0] <= b), r = trend(d), all = q[3].map(p => p[1]).filter(v => v != null), mn = Math.min(...all), mx = Math.max(...all), pd = (mx - mn) * .08 || 1, f = v => num(v, Math.abs(mx - mn) < 5 ? 1 : 0), ln = r && (x => r.mid + r.slope * (x - r.midx));
  plot($("#c-lab"), { x: [a0, b0], y: [mn - pd, mx + pd], h: 320, fx: yr, fy: f, m: { l: 52 }, marks: [{ t: "line", d: q[3], c: "var(--faint)", w: 1.4 }, { t: "line", d, c: "var(--cool)", w: 2.2 }, ...(r ? [{ t: "line", d: [[r.first, ln(r.first)], [r.last, ln(r.last)]], c: "var(--warm)", w: 3 }] : [])], tip: y => tt(y, `${num(at(q[3], y), q[4])} ${q[2]}`), label: q[1] });
  const dg = Math.abs(r?.slope * 10) < 10 ? 2 : 0; $("#labout").innerHTML = r ? `${t("lab_out", { s: num(r.slope * 10, dg, true), u: q[2], lo: num(r.lo * 10, dg), hi: num(r.hi * 10, dg), n: num(r.n) })}<br>${esc(t(r.p < .05 ? "lab_y" : "lab_n", { p: pv(r.p) }))}` : esc(t("lab_few"));
  $("#labcsv").onclick = () => copy(`year,${q[2]}\n${d.map(p => p.join(",")).join("\n")}`);
}
$("#labs").onchange = () => lab(true); $("#laba").oninput = $("#labb").oninput = () => lab();
$("#labcite").onclick = () => copy(`Ghimire, P. (2026). Jalvayu Nepal: Nepal climate watch. https://prazg.github.io/Nepal_Climate_Watch/ (data to ${F.lm[0]}-${String(F.lm[1] + 1).padStart(2, "0")}). Please also cite the original data source.`);
function records() {
  const w = r => r.win.replace(/\d+/g, m => yr(m)).replace("-", "–"); $("#t-rec").innerHTML = `<thead><tr><th>${t("r_n")}</th><th>${t("r_k")}</th><th>${t("r_w")}</th><th class="n">${t("r_d")}</th></tr></thead><tbody>${[...RE.records].sort((a, b) => a.win.localeCompare(b.win) || b.dec - a.dec).map(r => `<tr><td>${esc(r.name)}</td><td>${t("r_" + r.kind)}</td><td>${w(r)}</td><td class="n"><b>${num(r.dec, 2)}</b><br><span class="note" style="white-space:nowrap">${r.lo == null ? t("r_pub") : `${num(r.lo, 2)} – ${num(r.hi, 2)}`}</span></td></tr>`).join("")}</tbody>`;
  const SRC = [["ERA5, Copernicus / ECMWF", "https://doi.org/10.24381/cds.adbb2d47", t("u_era"), "CC BY 4.0"], ["Open-Meteo archive", "https://open-meteo.com/", t("u_om"), "CC BY 4.0"], ["WGMS amce 2026-02-10", "https://doi.org/10.5904/wgms-amce-2026-02-10", t("ice_c1"), "CC BY 4.0"], ["WGMS Fluctuations of Glaciers", "https://doi.org/10.5904/wgms-fog-2026-02-10", t("ice_c2"), "CC BY 4.0"], ["Rounce et al. (2023), Science", "https://doi.org/10.1126/science.abo1324", t("fu2"), "World Bank CCKP, CC BY 4.0"], ["NASA MOD10CM via GIBS", "https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api", t("snow_c"), "NASA open data"], ["Hansen et al. (2013), v1.13", "https://doi.org/10.1126/science.1244693", t("f2"), "CC BY 4.0"], ["NASA FIRMS", "https://firms.modaps.eosdis.nasa.gov/", t("f3"), "NASA open data"], ["CHIRPS / WFP / HDX", "https://data.humdata.org/dataset/npl-rainfall-subnational", t("pl1"), "CC BY 4.0"], ["OCHA COD-AB Nepal", "https://data.humdata.org/dataset/cod-ab-npl", t("district"), "CC BY-IGO"], ["Global Carbon Project / Our World in Data", "https://github.com/owid/co2-data", t("co3"), "CC BY 4.0"], ["World Bank Open Data", "https://data.worldbank.org/country/nepal", `${t("co4")}; ${t("co5")}`, "CC BY 4.0"], ["World Bank CCKP, CMIP6", "https://climateknowledgeportal.worldbank.org/country/nepal", t("fu1"), "CC BY 4.0"], ["DHM (2017)", "https://www.dhm.gov.np/uploads/dhm/climateService/Observed_Climate_Trend_Analysis_Report_2017.pdf", t("th1"), "Government of Nepal"], ["Pyramid network, Salerno et al. (2025)", "https://doi.org/10.5194/essd-17-4293-2025", t("th2"), "CC BY 4.0"], ["NDC 3.0, Government of Nepal", "https://unfccc.int/sites/default/files/2025-05/Nepal%20NDC3.pdf", t("po_t"), "UNFCCC"]];
  $("#t-src").innerHTML = `<thead><tr><th>${t("s_n")}</th><th>${t("s_w")}</th><th>${t("s_l")}</th></tr></thead><tbody>${SRC.map(([n, u, w2, l]) => `<tr><td><a href="${u}">${esc(n)}</a></td><td>${esc(w2)}</td><td>${esc(l)}</td></tr>`).join("")}</tbody>`;
}

/* ---------- numbers dialog ---------- */
const dlg = $("#dlg"); let rows;
document.addEventListener("click", e => { const b = e.target.closest("[data-table]"); if (!b) return; rows = TABLES[b.dataset.table](); $("#dlgh").textContent = (b.dataset.title && t(b.dataset.title)) || b.closest("figure")?.querySelector("h3")?.textContent || b.closest("section").querySelector("h2,h1").textContent; const v = rows.slice(0, 130), n = rows[0].length; $("#dlgt").innerHTML = `<table><thead><tr>${v[0].map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${v.slice(1).map(r => `<tr>${r.map(c => `<td>${esc(c ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table>`; dlg.showModal(); });
$("#dlgx").onclick = () => dlg.close(); dlg.onclick = e => { if (e.target === dlg) dlg.close(); }; $("#dlgcopy").onclick = () => copy(rows.map(r => r.map(c => /[",]/.test(c) ? `"${c}"` : c ?? "").join(",")).join("\n"));

/* ---------- start ---------- */
function all() { text(); cloth.sel = st.k; cloth.draw(); map(); card(); section(); lake(); water(); charts(); wind(); future(); policy(); lab(); records(); }
$("#lang-en").onclick = () => { setLang("en"); all(); }; $("#lang-ne").onclick = () => { setLang("ne"); all(); document.fonts.ready.then(() => cloth.draw()); };
document.addEventListener("click", e => { const b = e.target.closest("[data-lens]"); if (!b) return; const id = b.closest("[data-read]")?.dataset.read, top = b.getBoundingClientRect().top; st.lens = b.dataset.lens; save(); text(); charts(); const n = id && $(`[data-read="${id}"] [data-lens="${st.lens}"]`); if (n) { scrollBy({ top: n.getBoundingClientRect().top - top, behavior: "instant" }); n.focus({ preventScroll: true }); } });
ramp($("#ramp")); all(); cloth.weave(); border($("#dhaka"), "#c8143c"); document.fonts.ready.then(() => cloth.draw());
let sw = innerWidth; addEventListener("resize", () => { if (innerWidth !== sw) { sw = innerWidth; sq($("#sq-p"), EM.pop_share * 100, "--cool"); sq($("#sq-c"), EM.share * 100, "--warm"); } }); matchMedia("(prefers-color-scheme:dark)").addEventListener("change", () => charts());
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) $$(".bar nav a").forEach(a => a.getAttribute("href") === "#" + e.target.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")); }), { rootMargin: "-30% 0px -65%" });
$$("main section").forEach(s => io.observe(s));
if ("serviceWorker" in navigator && location.hostname.endsWith("github.io")) navigator.serviceWorker.register("sw.js").catch(() => {});
