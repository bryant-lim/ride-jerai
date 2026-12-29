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
  // the one that matters at s, riding towards u with the ride ending at end: under way (the nearest to finish), or the next to start. n is empty when none is left. m: metres to its end or its start
  near(s, u, end) {
    const fits = b => (end - b) * u > -15, by = (x, y) => x.m - y.m, on = this.on.filter(e => fits(e.b) && (e.b - s) * u > 0).map(e => ({ on: true, n: e.n, m: Math.abs(e.b - s) })).sort(by)[0]; if (on) return on;
    return this.list.filter(([, , a, b]) => (b - a) * u > 0 && (a - s) * u > 0 && fits(b)).map(([, n, a, b]) => ({ on: false, n, m: Math.abs(a - s), len: Math.abs(b - a) })).sort((x, y) => by(x, y) || x.len - y.len)[0] || { on: false, n: '', m: 0 };
  }
}
