// A cyclist's motion along the road: watts in, speed out. The bike keeps to its lane by itself, so hands stay on the bars.
import { clamp, damp } from './util.js';
const g = 9.81, RHO = 1.12, CDA = .36, CRR = .005, DRIVE = .97; // a rider on the hoods, ordinary road tyres, a clean chain
const LEAN = .35, BRAKE = 3, LANE = -2; // sideways g the rider accepts in bends; m/s² on the brakes; metres left of the centre line
export class Ride {
  constructor(road) { this.road = road; this.o = {}; this.reset(); }
  reset(dir = 1) { this.dir = dir; this.crank = 0; this.m = 0; this.roll = 0; this.kJ = 0; this.t = 0; this.w = 0; }
  // the speed that still lets the rider slow down for every bend ahead
  limit(s, v) { const R = this.road, end = Math.max(0, this.dir > 0 ? R.len - 3 - s : s - R.s0 - 2); let m = Math.sqrt(2 * BRAKE * end); const far = v * v / (2 * BRAKE) + 6; for (let d = 0; d <= far; d += 3) { const k = Math.abs(this.road.at(clamp(s + this.dir * d, this.road.s0, this.road.len), this.o).k); m = Math.min(m, Math.sqrt(LEAN * g / Math.max(k, 1e-4) + 2 * BRAKE * d)); } return m; }
  // r: { w: watts, rpm: cadence or null, kg: rider plus bike, stop: brake to a halt }
  step(dt, v, r) {
    const R = this.road, n = Math.max(1, Math.ceil(dt / .02)), h = dt / n, lim = this.limit(v.s, v.vx); let u = Math.max(0, v.vx), s = v.s; const D = this.dir, gr = R.at(s, this.o).g * D, a = Math.atan(gr);
    for (let i = 0; i < n; i++) {
      const push = r.stop ? 0 : r.w * DRIVE / Math.max(u, .4), hold = r.kg * g * (Math.sin(a) + CRR * Math.cos(a)) + .5 * RHO * CDA * u * u; let f = (push - hold) / r.kg; if (r.stop) f = Math.min(f, -2.5);
      u = Math.max(0, u + f * h); if (u > lim) u = Math.max(lim, u - (BRAKE + Math.max(0, f)) * h); s += D * u * h; this.m += u * h;
    }
    s = clamp(s, R.s0 + 2, R.len - 3); v.ax = (u - v.vx) / dt; v.vx = u; v.s = s; v.d = damp(v.d, LANE * D, .8, dt); const p = R.at(s, this.o); v.x = p.x - p.tz * v.d; v.z = p.z + p.tx * v.d; v.yaw = Math.atan2(p.tx * D, p.tz * D); v.y = R.height(s, v.d);
    v.along = D; v.gradF = p.g * D; v.gradL = 0; v.gp = Math.atan(p.g * D); v.pitch = -v.gp; v.steer = -p.k * D; this.roll = damp(this.roll, Math.atan(u * u * p.k * D / g), 5, dt); v.roll = this.roll;
    // the first T200 sends no cadence: without one, turn the legs at a believable rate while there is power
    this.rpm = r.stop ? 0 : r.rpm ?? (r.w > 5 ? clamp(50 + r.w * .12, 55, 92) : 0); this.crank += this.rpm / 60 * 2 * Math.PI * dt; if (!r.stop) { this.kJ += r.w * dt / 1000; this.t += dt; } this.w = damp(this.w, r.w, 2.5, dt);
  }
  get avg() { return this.t ? this.kJ * 1000 / this.t : 0; }
}
