// The cloth: one row per district (highest at the top), one column per year.
import { tip, esc } from "./plot.js";
const COOL = [[255, 255, 255], [190, 210, 250], [116, 158, 240], [47, 103, 214], [6, 44, 130]];
const WARM = [[255, 255, 255], [255, 205, 214], [247, 134, 156], [218, 41, 82], [140, 4, 40]];
export const LIM = 2;
export function colour(v, lim = LIM) {
  if (v == null) return "rgba(255,255,255,.12)";
  const r = v < 0 ? COOL : WARM, t = Math.min(1, Math.abs(v) / lim) * (r.length - 1), i = Math.min(r.length - 2, Math.floor(t)), f = t - i;
  return `rgb(${[0, 1, 2].map(k => Math.round(r[i][k] + (r[i + 1][k] - r[i][k]) * f)).join()})`;
}
export function ramp(el) { el.style.background = `linear-gradient(90deg,${[-2, -1.5, -1, -.5, 0, .5, 1, 1.5, 2].map(v => colour(v)).join()})`; }

// Thread texture: the same light and shade on every row, so the data colours stay exact and comparable.
export function thread(g, x, y, w, h) { g.fillStyle = "rgba(255,255,255,.20)"; g.fillRect(x, y, w, h * .2); g.fillStyle = "rgba(6,20,70,.11)"; g.fillRect(x, y + h * .8, w, h * .2); }

export class Cloth {
  constructor(cv, D, T, on) {
    this.cv = cv; this.D = D; this.T = T; this.on = on; this.order = D.map((d, i) => i).sort((a, b) => D[b].z - D[a].z); this.sel = null; this.cur = null; this.shown = 0;
    new ResizeObserver(() => this.draw()).observe(cv.parentElement);
    const mv = e => { const h = this.hit(e); if (h) { this.cur = h; on.hover(h); this.draw(); } };
    cv.addEventListener("pointermove", mv); cv.addEventListener("pointerleave", () => { this.cur = null; on.hover(null); this.draw(); });
    cv.addEventListener("click", e => { const h = this.hit(e); if (h) on.pick(h.k); });
    cv.addEventListener("keydown", e => { const s = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; if (e.key === "Enter" && this.cur) return on.pick(this.cur.k); if (!s) return; e.preventDefault();
      const r = this.cur ? this.order.indexOf(this.cur.k) : 0, c = this.cur ? this.cur.c : T.years.length - 1, R = Math.max(0, Math.min(76, r + s[0])), C = Math.max(0, Math.min(T.years.length - 1, c + s[1])); this.cur = { k: this.order[R], c: C }; on.hover(this.cur); this.draw(); });
  }
  layout() {
    const W = this.cv.parentElement.clientWidth, wide = W > 700; this.L = wide ? 118 : 0; this.B = 26; this.rh = wide ? 6 : 5; this.big = wide ? 20 : 18;
    this.W = W; this.H = this.rh * 76 + (this.sel == null ? this.rh : this.big + 4) + this.B; this.cw = (W - this.L) / this.T.years.length; this.wide = wide;
  }
  rowY(r) { const s = this.sel == null ? -1 : this.order.indexOf(this.sel); return r * this.rh + (s >= 0 && r > s ? this.big + 4 - this.rh : 0) + (r === s ? 2 : 0); }
  hit(e) { const b = this.cv.getBoundingClientRect(), x = e.clientX - b.left - this.L, y = e.clientY - b.top; const c = Math.floor(x / this.cw); if (c < 0 || c >= this.T.years.length || y > this.H - this.B) return null;
    for (let r = 76; r >= 0; r--) if (y >= this.rowY(r)) return { k: this.order[r], c }; return null; }
  weave() { if (matchMedia("(prefers-reduced-motion:reduce)").matches) { this.shown = 1; return this.draw(); } const t0 = performance.now(), go = t => { this.shown = Math.min(1, (t - t0) / 1500); this.draw(); if (this.shown < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); setTimeout(() => { if (this.shown < 1) { this.shown = 1; this.draw(); } }, 2200); }
  draw() {
    this.layout(); const { cv, W, H, L, cw, rh, T } = this; if (!W) return; const q = Math.min(3, devicePixelRatio || 1), g = cv.getContext("2d");
    if (cv.width !== Math.round(W * q) || cv.height !== Math.round(H * q)) { cv.width = Math.round(W * q); cv.height = Math.round(H * q); cv.style.height = H + "px"; }
    g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H); const n = Math.ceil(T.years.length * this.shown);
    this.order.forEach((k, r) => { const y = this.rowY(r), h = k === this.sel ? this.big : rh;
      for (let c = 0; c < n; c++) { const x = L + c * cw; g.fillStyle = colour(T.anom[k][c]); g.fillRect(x, y, cw + .4, h + .3); }
      thread(g, L, y, n * cw, h); });
    if (this.sel != null) { const y = this.rowY(this.order.indexOf(this.sel)); g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(L - 1, y - 1.5, W - L + .5, this.big + 1.5); }
    if (this.cur) { const y = this.rowY(this.order.indexOf(this.cur.k)), h = this.cur.k === this.sel ? this.big : rh; g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(L + this.cur.c * cw - 2, y - 2, cw + 4, h + 3); }
    g.font = "400 13px Anek, sans-serif"; g.fillStyle = "#c9d6f8"; g.textBaseline = "alphabetic";
    const st = W > 700 ? 10 : 20; T.years.forEach((y, c) => { if (c === 0 || c === T.years.length - 1 || y % st === 0 && T.years.at(-1) - y > st * .35 && y - T.years[0] > st * .6) { g.textAlign = c === 0 ? "left" : c > T.years.length - 3 ? "right" : "center"; g.fillText(this.on.num(y), c === 0 ? L : c > T.years.length - 3 ? W : L + (c + .5) * cw, H - 6); } });
    if (this.wide) { g.textAlign = "right"; const z = this.order.map(k => this.D[k].z), lab = [[3000, "b1"], [1500, "b2"], [500, "b3"], [0, "b4"]]; let a = 0; for (const [m, key] of lab) { let b = a; while (b < 77 && z[b] >= m) b++; if (b > a) { const y0 = this.rowY(a), y1 = this.rowY(b - 1) + rh; g.fillStyle = "#fff"; g.font = "600 14px Anek, sans-serif"; g.fillText(this.on.t(key), L - 14, (y0 + y1) / 2); g.fillStyle = "#c9d6f8"; g.font = "400 13px Anek, sans-serif"; g.fillText(this.on.t(key + "z"), L - 14, (y0 + y1) / 2 + 16); g.fillStyle = "#7f9be0"; g.fillRect(L - 6, y0 + 1, 1.5, y1 - y0 - 3); } a = b; } }
  }
}
// Stepped-triangle border, as at the edge of a Dhaka shawl
export function border(cv, red) {
  const go = () => { const W = cv.clientWidth, H = 30, q = devicePixelRatio || 1, v = n => getComputedStyle(document.documentElement).getPropertyValue(n); cv.width = W * q; cv.height = H * q; const g = cv.getContext("2d"); g.scale(q, q);
    g.fillStyle = v("--bg"); g.fillRect(0, 0, W, H); const p = 36, k = 5; for (let x = -p / 2; x < W + p; x += p) for (let i = 0; i < 6; i++) { g.fillStyle = v("--f-blue"); g.fillRect(x + i * 3, i * k, p - i * 6 + .4, k + .5); if (i > 0 && i < 4) { g.fillStyle = red; const w = [0, 6, 14, 6][i]; g.fillRect(x + p / 2 - w / 2, i * k - 2, w, k); } } };
  go(); new ResizeObserver(go).observe(cv); matchMedia("(prefers-color-scheme:dark)").addEventListener("change", go);
}
