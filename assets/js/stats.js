// Theil-Sen slope and the Mann-Kendall test with the Hamed & Rao (1998) variance
// correction. Same algorithm as the Python pipeline; tests/stats.test.mjs checks they agree.
const erf = x => { // Numerical Recipes erfc, |error| < 1.2e-7
  const z = Math.abs(x), t = 1 / (1 + .5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (.37409196 + t * (.09678418 + t * (-.18628806 + t * (.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-.82215223 + t * .17087277)))))))));
  return x >= 0 ? 1 - r : r - 1;
};
export const median = a => { const s = [...a].sort((p, q) => p - q), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
export const mean = a => a.reduce((p, q) => p + q, 0) / a.length;

function ranks(a) {
  const ix = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = new Array(a.length);
  for (let i = 0; i < ix.length;) { let j = i; while (j + 1 < ix.length && ix[j + 1][0] === ix[i][0]) j++; for (let k = i; k <= j; k++) r[ix[k][1]] = (i + j) / 2 + 1; i = j + 1; }
  return r;
}

export function trend(points) {
  const p = points.filter(d => Number.isFinite(d[1])), n = p.length;
  if (n < 10) return null;
  const x = p.map(d => d[1]);
  let s = 0; const sl = [], idx = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { s += Math.sign(x[j] - x[i]); sl.push((x[j] - x[i]) / (p[j][0] - p[i][0])); idx.push((x[j] - x[i]) / (j - i)); }
  const ties = {}; x.forEach(v => ties[v] = (ties[v] || 0) + 1);
  const v0 = (n * (n - 1) * (2 * n + 5) - Object.values(ties).reduce((a, t) => a + t * (t - 1) * (2 * t + 5), 0)) / 18;
  // autocorrelation of the ranks of the detrended series, keeping only significant lags
  const m = median(idx), I = ranks(x.map((v, i) => v - (i + 1) * m)), mu = mean(I), y = I.map(v => v - mu), d = y.reduce((a, v) => a + v * v, 0);
  let sni = 0; const lim = 1.959963984540054 / Math.sqrt(n);
  for (let k = 1; k < n - 1; k++) { let c = 0; for (let i = 0; i < n - k; i++) c += y[i] * y[i + k]; c /= d; if (Math.abs(c) > lim) sni += (n - k) * (n - k - 1) * (n - k - 2) * c; }
  let v = v0 * (1 + 2 / (n * (n - 1) * (n - 2)) * sni); if (!(v > v0)) v = v0; // the correction may widen the uncertainty, never narrow it
  const z = s === 0 ? 0 : (s - Math.sign(s)) / Math.sqrt(v), C = 1.96 * Math.sqrt(v), N = sl.length, S = sl.sort((a, b) => a - b);
  const at = q => S[Math.max(0, Math.min(N - 1, Math.trunc(q)))];
  return { slope: median(S), lo: at((N - C) / 2), hi: at((N + C) / 2), p: 1 - erf(Math.abs(z) / Math.SQRT2), n, first: p[0][0], last: p[n - 1][0], mid: median(p.map(d => d[1])), midx: median(p.map(d => d[0])) };
}
