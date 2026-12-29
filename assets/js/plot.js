// One small SVG chart engine: bars, lines, bands, dots, rules and labels, with a hover readout.
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tipEl = Object.assign(document.createElement("div"), { className: "tip" }); tipEl.setAttribute("role", "status");
document.body.append(tipEl);
export function tip(html, x, y) {
  if (!html) { tipEl.classList.remove("on"); return; }
  tipEl.innerHTML = html; tipEl.classList.add("on");
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  tipEl.style.left = Math.max(6, Math.min(innerWidth - w - 6, x - w / 2)) + "px"; tipEl.style.top = (y - h - 14 < 4 ? y + 18 : y - h - 14) + "px";
}
addEventListener("scroll", () => tip(), { passive: true });

const ro = new ResizeObserver(es => es.forEach(e => { const p = e.target._p; if (p && Math.abs(e.contentRect.width - p.w) > 1) draw(e.target); }));
export function plot(el, spec) { el.classList.add("plot"); const first = !el._p; el._p = { ...spec, w: 0 }; draw(el); if (first) ro.observe(el); }

export function ticks(a, b, n = 4) {
  const s = (b - a) / n, m = 10 ** Math.floor(Math.log10(s)), k = [1, 2, 2.5, 5, 10].map(v => v * m).find(v => v >= s), o = [];
  for (let v = Math.ceil(a / k - 1e-9) * k; v <= b + k * 1e-6; v += k) o.push(+v.toFixed(10)); return o;
}

function draw(el) {
  const s = el._p, W = s.w = el.clientWidth; if (!W) return;
  const H = s.h || Math.max(200, Math.min(330, W * .5)), m = { t: 18, r: 14, b: 26, l: 40, ...s.m };
  const [x0, x1] = s.x, [y0, y1] = s.y, X = v => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r), Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
  const fy = s.fy || (v => v), fx = s.fx || (v => v), o = [];
  for (const v of s.yt || ticks(y0, y1)) o.push(`<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)" stroke-width="1"/><text x="${m.l - 7}" y="${Y(v) + 4}" text-anchor="end">${esc(fy(v))}</text>`);
  let xt = s.xt || ticks(x0, x1, Math.max(2, Math.floor(W / 95))).filter(Number.isInteger);
  for (const v of xt) o.push(`<text x="${X(v)}" y="${H - 7}" text-anchor="middle">${esc(fx(v))}</text>`);
  for (const k of s.marks) {
    if (k.t === "bars") { const n = k.d.length, bw = Math.max(1.5, (X(k.d[n - 1][0]) - X(k.d[0][0])) / Math.max(1, n - 1) * .74), z = Y(Math.max(y0, k.base ?? 0));
      for (const d of k.d) { if (d[1] == null) continue; const y = Y(d[1]), h = Math.abs(y - z), r = Math.min(3, bw / 3, h), up = y < z, x = X(d[0]) - bw / 2;
        o.push(`<path fill="${typeof k.c === "function" ? k.c(d) : k.c}" ${k.o ? `opacity="${k.o(d)}"` : ""} d="${up ? `M${x},${z}V${y + r}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}V${z}z` : `M${x},${z}V${y - r}q0,${r} ${r},${r}h${bw - 2 * r}q${r},0 ${r},${-r}V${z}z`}"/>`);
        if (k.err) { const e = k.err(d); if (e) o.push(`<line x1="${X(d[0])}" x2="${X(d[0])}" y1="${Y(d[1] - e)}" y2="${Y(d[1] + e)}" stroke="var(--ink)" stroke-width="1" opacity=".55"/>`); } } }
    if (k.t === "band") o.push(`<path fill="${k.c}" opacity="${k.op ?? .18}" d="M${k.d.map(d => `${X(d[0])},${Y(d[1])}`).join("L")}L${[...k.d].reverse().map(d => `${X(d[0])},${Y(d[2])}`).join("L")}z"/>`);
    if (k.t === "line") { let p = "", pen = false; for (const d of k.d) { if (d[1] == null) { pen = false; continue; } p += `${pen ? "L" : "M"}${X(d[0]).toFixed(1)},${Y(d[1]).toFixed(1)}`; pen = true; } o.push(`<path fill="none" stroke="${k.c}" stroke-width="${k.w ?? 2}" stroke-linejoin="round" ${k.dash ? `stroke-dasharray="${k.dash}"` : ""} opacity="${k.op ?? 1}" d="${p}"/>`); }
    if (k.t === "dots") for (const d of k.d) o.push(`<circle cx="${X(d[0])}" cy="${Y(d[1])}" r="${k.r ?? 5}" fill="${k.c}" stroke="var(--bg)" stroke-width="2"/>`);
    if (k.t === "rule") o.push(k.x != null ? `<line x1="${X(k.x)}" x2="${X(k.x)}" y1="${m.t}" y2="${H - m.b}" stroke="${k.c || "var(--ink)"}" stroke-width="1.5"/>` : `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(k.y)}" y2="${Y(k.y)}" stroke="${k.c || "var(--ink)"}" stroke-width="1.2"/>`);
    if (k.t === "text") { const a = k.a || "start"; o.push(`<text class="${k.em ? "em" : ""}" x="${X(k.x) + (k.dx || 0)}" y="${Y(k.y) + (k.dy || 0)}" text-anchor="${a}"${k.f ? ` style="fill:${k.f}"` : ""}>${esc(k.s)}</text>`); }
  }
  const pts = s.pts || s.marks.find(k => k.t === "bars" || k.t === "line")?.d.map(d => d[0]) || [];
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(s.label || "")}">${o.join("")}<line class="x" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink)" stroke-width="1" opacity="0"/><rect x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent"/></svg>`;
  if (!s.tip) return;
  const svg = el.firstChild, cur = svg.querySelector(".x"), hit = svg.lastChild;
  const mv = e => { const b = svg.getBoundingClientRect(), v = x0 + (e.clientX - b.left - m.l) / (W - m.l - m.r) * (x1 - x0); const n = pts.reduce((p, q) => Math.abs(q - v) < Math.abs(p - v) ? q : p, pts[0]); cur.setAttribute("x1", X(n)); cur.setAttribute("x2", X(n)); cur.setAttribute("opacity", .5); tip(s.tip(n), b.left + X(n), e.clientY); };
  hit.addEventListener("pointermove", mv); hit.addEventListener("pointerdown", mv); hit.addEventListener("pointerleave", () => { cur.setAttribute("opacity", 0); tip(); });
}
