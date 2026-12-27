// Strava's segments along the road, timed while riding. Each is [number on Strava, name, from, to] in metres of road; from > to is ridden backwards.
export class Segs {
  constructor(list) { this.list = list; this.reset(); }
  reset() { this.on = []; this.done = []; this.s = null; this.t = 0; } // under way, finished on this ride, and where the rider was a moment ago
  turned() { this.on = []; this.s = null; } // turning round gives up what was under way
  // s: where the rider is, t: the ride's clock. Lines are crossed between two steps, so the time is taken from in between. Returns those just finished
  tick(s, t) {
    const a = this.s, t0 = this.t; this.s = s; this.t = t; if (a == null || a === s) return []; if (Math.abs(s - a) > 60) { this.on = []; return []; } /* put somewhere else, not ridden there */ const u = s > a ? 1 : -1, over = x => (a - x) * u < 0 && (s - x) * u >= 0, at = x => t0 + (t - t0) * (x - a) / (s - a), out = [];
    for (const e of [...this.on]) if (over(e.b)) { this.on.splice(this.on.indexOf(e), 1); const r = { id: e.id, n: e.n, m: Math.abs(e.b - e.a), t: at(e.b) - e.at }; this.done.push(r); out.push(r); }
    for (const [id, n, x, y] of this.list) if ((y - x) * u > 0 && over(x) && !this.on.some(e => e.id === id)) this.on.push({ id, n, a: x, b: y, at: at(x) });
    return out;
  }
  now(k = 2) { return this.on.map(e => ({ n: e.n, t: this.t - e.at, left: Math.abs(e.b - this.s) })).sort((x, y) => x.left - y.left).slice(0, k); } // the nearest finishes first
}
