// A cyclist's motion along the road: watts in, speed out. The bike keeps to its lane by itself, so hands stay on the bars.
import { clamp, damp } from './util.js';
const g = 9.81, RHO = 1.12, CDA = .36, CRR = .005, DRIVE = .97; // a rider on the hoods, ordinary road tyres, a clean chain
export const READY = 1.3; // crank angle with the right pedal forward, a little above level: ready to push
export const LANE = -2;
const LEAN = .35, BRAKE = 3; // sideways g the rider accepts in bends; m/s² on the brakes. LANE: metres left of the centre line
export class Ride {
  constructor(road) { this.lane = LANE; this.road = road; this.o = {}; this.reset(); }
  reset(dir = 1) { this.dir = dir; this.crank = READY; this.rpm = 0; this.seat = 0; this.still = 1; this.gone = 0; this.out = 0; this.up = false; this.wf = this.base = this.hard = this.held = this.rest = 0; this.m = 0; this.roll = 0; this.kJ = 0; this.t = 0; this.w = 0; }
  // the speed that still lets the rider slow down for every bend ahead
  limit(s, v) { const R = this.road, end = Math.max(0, this.dir > 0 ? R.len - 3 - s : s - R.s0 - 2); let m = Math.sqrt(2 * BRAKE * end); const far = v * v / (2 * BRAKE) + 6; for (let d = 0; d <= far; d += 3) { const k = Math.abs(this.road.at(clamp(s + this.dir * d, this.road.s0, this.road.len), this.o).k); m = Math.min(m, Math.sqrt(LEAN * g / Math.max(k, 1e-4) + 2 * BRAKE * d)); } return m; }
  // r: { w: watts, rpm: cadence or null, kg: rider plus bike, stop: brake to a halt }
  step(dt, v, r) {
    const R = this.road, n = Math.max(1, Math.ceil(dt / .02)), h = dt / n, lim = this.limit(v.s, v.vx); let u = Math.max(0, v.vx), s = v.s; const D = this.dir, gr = R.at(s, this.o).g * D, a = Math.atan(gr);
    for (let i = 0; i < n; i++) {
      const push = r.stop ? 0 : r.w * DRIVE / Math.max(u, .4), hold = r.kg * g * (Math.sin(a) + CRR * Math.cos(a)) + .5 * RHO * CDA * u * u; let f = (push - hold) / r.kg; if (r.stop) f = Math.min(f, -2.5);
      u = Math.max(0, u + f * h); if (u > lim) u = Math.max(lim, u - (BRAKE + Math.max(0, f)) * h); s += D * u * h; this.m += u * h;
    }
    s = clamp(s, R.s0 + 2, R.len - 3); v.ax = (u - v.vx) / dt; v.vx = u; v.s = s; v.d = damp(v.d, this.lane * D, .8, dt); const p = R.at(s, this.o); v.x = p.x - p.tz * v.d; v.z = p.z + p.tx * v.d; v.yaw = Math.atan2(p.tx * D, p.tz * D); v.y = R.height(s, v.d);
    v.along = D; v.gradF = p.g * D; v.gradL = 0; v.gp = Math.atan(p.g * D); v.pitch = -v.gp; v.steer = -p.k * D; this.roll = damp(this.roll, Math.atan(u * u * p.k * D / g), 5, dt); v.roll = this.roll;
    // the first T200 sends no cadence: without one, turn the legs at a believable rate while there is power
    const want = r.stop ? 0 : r.rpm ?? (r.w > 5 ? clamp(50 + r.w * .12, 55, 92) : 0), turn = 2 * Math.PI; this.rpm = damp(this.rpm, want, want > this.rpm ? 5 : 8, dt);
    // standing (0) or in the saddle (1): on the bike as soon as it is pushed, a foot down once it has stopped for a moment
    const go = !r.stop && (r.w > 5 || want > 5); this.still = u < .05 && !go ? this.still + dt : 0; this.gone = this.seat ? this.gone + u * dt : 0; this.seat = clamp(this.seat + (this.still > .5 ? -dt / 1.1 : u > .05 || go ? dt / 1.6 : 0));
    // out of the saddle (up, eased by out): a lasting jump well above the usual effort, a sprint, or a slow grind on a steep ramp, which is taken in turns with sitting
    this.wf = damp(this.wf, r.w, .9, dt); this.base = this.seat < 1 ? this.wf : damp(this.base, this.wf, .035, dt); const k = this.up ? .85 : 1, jump = this.wf > Math.max(this.base * 1.35, 2.8 * r.kg) * k || this.wf > 5.5 * r.kg * k, grind = gr > .085 && this.rpm > 20 && this.rpm < 68 && this.wf > 2.1 * r.kg * k; this.held += dt;
    if (!this.up) { this.hard = jump || grind && this.held > 25 ? this.hard + dt : 0; if (this.hard > .7 && this.seat === 1 && !r.stop) { this.up = true; this.held = this.hard = 0; } } else { this.hard = jump || grind && this.held < 12 ? 0 : this.hard + dt; if (r.stop || r.w < 20 && this.hard > .3 || this.held > 3 && this.hard > .8) { this.up = false; this.held = this.hard = 0; } } this.out = clamp(this.out + (this.up ? dt / .8 : -dt / .7));
    this.crank += this.rpm / 60 * turn * (.45 + .55 * this.seat) * dt; if (want < 5) { const lap = this.still ? turn : turn / 2, d = (((READY - this.crank) % lap) + lap) % lap; if (d < lap - .02) this.crank += Math.min(d, Math.min(d * 3 + .1, 4) * dt); } // freewheeling: the pedals come level
     if (!r.stop) { this.kJ += r.w * dt / 1000; this.t += dt; } this.w = damp(this.w, r.w, 2.5, dt);
  }
  get avg() { return this.t ? this.kJ * 1000 / this.t : 0; }
}
