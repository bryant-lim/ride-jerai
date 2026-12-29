// The climbs of a ride, and the strip that shows the next stretch of one: blocks of 100 m, coloured and numbered by slope, with that climb's own totals.
import { t as tl } from './i18n.js';

const STEP = 10, AHEAD = 800, BACK = 40, SOON = 250;
// A climb is where the road gains on a steady 1.5 % line. It ends once it has lost 5 to 8 m on that line: a dip, or some 500 m of flat.
// a, b: from and to in metres of road, a > b when ridden backwards; feet: places where a new climb starts whatever came before.
// Each climb: from, to, metres gained from foot to top, length in metres, average slope in %
export function climbs(road, a, b, feet = []) {
  const u = b > a ? 1 : -1, n = Math.floor(Math.abs(b - a) / STEP), o = {}, Y = Array.from({ length: n + 1 }, (_, i) => road.at(a + i * STEP * u, o).y), L = Y.map((v, i) => v - i * STEP * .015), cut = new Set(feet.map(f => Math.round((f - a) * u / STEP))), out = []; let lo = 0, hi = 0;
  const end = i => { const up = Y[hi] - Y[lo], m = (hi - lo) * STEP; if (up >= 12 && up / m >= .025) out.push({ a: a + lo * STEP * u, b: a + hi * STEP * u, up, m, g: up / m * 100 }); lo = hi = i; };
  for (let i = 1; i <= n; i++) {
    if (L[hi] - L[i] > Math.min(8, 5 + (L[hi] - L[lo]) * .1)) end(i); if (L[i] > L[hi]) hi = i; if (cut.has(i) && i - lo > 30) end(i); if (L[i] <= L[lo]) lo = hi = i;
  }
  end(n); return out;
}

const FLAT = '#7f93a6', HUES = [[3, '#4fa866'], [6, '#e6bf2f'], [9, '#ee8a2b'], [12, '#d93f30'], [99, '#8c1d2f']], hue = g => g < -.5 ? FLAT : HUES.find(h => g < h[0])[1], far = m => m >= 995 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`;
export class Grade {
  constructor() { this.el = document.getElementById('grad'); this.cv = this.el.querySelector('canvas'); this.q = k => this.el.querySelector(k); this.list = []; }
  // a, b: the ride's ends in riding order. free: no numbers, as there is no first or last climb
  set(road, a, b, feet, free) { this.road = road; this.a = a; this.b = b; this.u = b > a ? 1 : -1; this.free = free; this.list = climbs(road, a, b, feet); this.i = -1; this.top = 0; this.el.hidden = true; }
  // climbs whose top is behind the rider, and all of the ride's. Nothing in free roam or on a ride without climbs
  tally(s) { const n = this.list.length; return this.free || !n ? null : [this.list.filter(c => (s - c.b) * this.u >= 0).length, n]; }
  ahead(s) { return this.list.find(c => (s - c.a) * this.u < 0)?.up || 0; } // metres gained by the next climb, 0 when none is left
  update(s, on) {
    const u = this.u, L = this.list; let i = on ? L.findIndex(c => (s - c.a) * u >= -SOON && (s - c.b) * u < 0) : -1; const was = L[this.i];
    if (i < 0 && on && was && (s - was.b) * u >= 0 && (s - was.b) * u < 60) i = this.i; // the top: stay a moment
    if (this.el.hidden !== i < 0) this.el.hidden = i < 0; if (i < 0) { this.i = -1; return; }
    const c = L[i], to = (c.a - s) * u, left = (c.b - s) * u;
    if (i !== this.i) { this.i = i; const st = getComputedStyle(this.el); this.ink = st.color; this.font = st.fontFamily; this.q('.k').textContent = this.free ? tl('Climb') : tl('Climb {i} of {n}', { i: i + 1, n: L.length }); this.q('.u').textContent = Math.round(c.up); this.q('.m').textContent = c.m < 995 ? Math.round(c.m / 10) * 10 : (c.m / 1000).toFixed(1); this.q('.mu').textContent = c.m < 995 ? 'm' : 'km'; this.q('.g').textContent = c.g.toFixed(1); }
    const l = to > 0 ? tl('starts in {d}', { d: far(to) }) : left > 0 ? tl('{d} to the top', { d: far(left) }) : this.free ? tl('Top of the climb') : i + 1 < L.length ? tl('Climb {i} done, {n} to go', { i: i + 1, n: L.length - i - 1 }) : tl('Last climb done!'); if (this.txt !== l) this.q('.l').textContent = this.txt = l; this.draw(s, c);
  }
  draw(s, c) {
    const cv = this.cv, w = cv.clientWidth, h = cv.clientHeight, r = Math.min(3, devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    const x = cv.getContext('2d'), u = this.u, R = this.road, o = this.o ||= {}, k = w / (AHEAD + BACK), Y = d => R.at(s + d * u, o).y, d0 = Math.max(-BACK, (this.a - s) * u), d1 = Math.min(AHEAD, (this.b - s) * u), X = d => (d + BACK) * k, N = 84; let lo = 1e9, hi = -1e9; const P = []; // d: metres ahead of the rider
    for (let i = 0; i <= N; i++) { const d = d0 + (d1 - d0) * i / N, y = Y(d); P.push([d, y]); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const mid = hi - lo < 40 ? (lo + hi - 40) / 2 : lo, span = Math.max(40, hi - lo), V = y => h - 22 - (y - mid) / span * (h - 34); // at least 40 m from bottom to top, so that a gentle hill looks gentle
    // blocks of 100 m counted from the foot, a new one from the top
    const F = (c.a - s) * u, T = (c.b - s) * u, cut = []; for (let d = F - 1000; d < T - 50; d += 100) cut.push(d); for (let d = T; d < AHEAD + 100; d += 100) cut.push(d);
    x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < cut.length - 1; i++) {
      const e0 = cut[i], e1 = cut[i + 1], a = Math.max(d0, e0), b = Math.min(d1, e1); if (b - a < 1) continue; const g = (Y(e1) - Y(e0)) / (e1 - e0) * 100, C = hue(g);
      x.beginPath(); x.moveTo(X(a), h); x.lineTo(X(a), V(Y(a))); for (const [d, y] of P) if (d > a && d < b) x.lineTo(X(d), V(y)); x.lineTo(X(b), V(Y(b))); x.lineTo(X(b), h); x.closePath(); x.fillStyle = C; x.fill();
      if (e0 > d0) { x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(X(e0) - .5, V(Y(e0)), 1, h); }
      const n = Math.round(g) || 0, W = (b - a) * k; x.font = `700 ${100 * k < 42 ? 12 : 13}px ${this.font}`; const m = [`${n < 0 ? '\u2212' : ''}${Math.abs(n)}%`, `${n < 0 ? "\u2212" : ""}${Math.abs(n)}`].find(m => x.measureText(m).width + 5 < W); if (m) { x.fillStyle = C === FLAT || g >= 9 ? '#fff' : '#171a20'; x.fillText(m, X((a + b) / 2), h - 11); }
    }
    x.strokeStyle = x.fillStyle = this.ink; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); for (const [d, y] of P) x.lineTo(X(d), V(y)); x.stroke();
    if (T > 0 && T < AHEAD - 12) { const p = X(T), q = V(Y(T)); x.beginPath(); x.moveTo(p, q); x.lineTo(p, q - 12); x.lineTo(p + 9, q - 8.5); x.lineTo(p, q - 5); x.fill(); x.stroke(); } // a flag on the top
    const q = V(Y(0)); x.beginPath(); x.arc(X(0), q, 5, 0, 7); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = '#3e6ae1'; x.lineWidth = 3; x.stroke(); // the rider
  }
}
