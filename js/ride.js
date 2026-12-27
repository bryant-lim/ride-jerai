// A cyclist's motion along the road: watts in, speed out. The bike keeps to its lane by itself, so hands stay on the bars.
import { clamp, damp } from './util.js';
const g = 9.81, RHO = 1.12, CDA = .36, CRR = .005, DRIVE = .97; // a rider on the hoods, ordinary road tyres, a clean chain
export const READY = 1.3; // crank angle with the right pedal forward, a little above level: ready to push
export const LANE = -2;
const HALT = 5 / 3.6; // coasting slower than this without pedalling, the rider brakes at once and steps down while the bike stops
const LEAN = .35, BRAKE = 3; // sideways g the rider accepts in bends; m/s² on the brakes. LANE: metres left of the centre line
export class Ride {
  constructor(road) { this.lane = LANE; this.road = road; this.o = {}; this.reset(); }
  reset(dir = 1) { this.dir = dir; this.crank = READY; this.rpm = 0; this.seat = 0; this.still = 1; this.gone = 0; this.out = 0; this.up = this.low = this.climb = false; this.hill = this.push = this.pace = this.idle = this.dip = 0; this.halt = true; this.heard = false; this.wf = this.base = this.hard = this.held = this.rest = 0; this.m = 0; this.roll = 0; this.kJ = 0; this.t = 0; this.w = 0; this.gain = 0; this.ref = null; }
  // the speed that still lets the rider slow down for every bend ahead
  limit(s, v) { const R = this.road, end = Math.max(0, this.dir > 0 ? R.len - 3 - s : s - R.s0 - 2); let m = Math.sqrt(2 * BRAKE * end); const far = v * v / (2 * BRAKE) + 6; for (let d = 0; d <= far; d += 3) { const k = Math.abs(this.road.at(clamp(s + this.dir * d, this.road.s0, this.road.len), this.o).k); m = Math.min(m, Math.sqrt(LEAN * g / Math.max(k, 1e-4) + 2 * BRAKE * d)); } return m; }
  // r: { w: watts, rpm: cadence or null, kg: rider plus bike, turning: the trainer's wheel is being driven, stop: brake to a halt }
  step(dt, v, r) {
    if (!(dt > 0)) return;
    const R = this.road, n = Math.max(1, Math.ceil(dt / .02)), h = dt / n, lim = this.limit(v.s, v.vx); let u = Math.max(0, v.vx), s = v.s; const D = this.dir, gr = R.at(s, this.o).g * D, a = Math.atan(gr);
    this.idle = r.w > 5 || (r.rpm ?? 0) > 5 || r.turning ? 0 : this.idle + dt; if (!this.idle) this.halt = false; else if (u < .05) this.halt = true; // stopped, also on a slope: the brakes stay on until the next pedal stroke
    for (let i = 0; i < n; i++) {
      const push = r.stop ? 0 : r.w * DRIVE / Math.max(u, .4), hold = r.kg * g * (Math.sin(a) + CRR * Math.cos(a)) + .5 * RHO * CDA * u * u; let f = (push - hold) / r.kg; if (r.stop) f = Math.min(f, -2.5); else { if (this.idle > .5 && u < HALT && f < 0) this.halt = true; if (this.halt) f = Math.min(f, -2); }
      u = Math.max(0, u + f * h); if (u > lim) u = Math.max(lim, u - (BRAKE + Math.max(0, f)) * h); s += D * u * h; this.m += u * h;
    }
    s = clamp(s, R.s0 + 2, R.len - 3); v.ax = (u - v.vx) / dt; v.vx = u; v.s = s; v.d = damp(v.d, this.lane * D, .8, dt); const p = R.at(s, this.o); v.x = p.x - p.tz * v.d; v.z = p.z + p.tx * v.d; v.yaw = Math.atan2(p.tx * D, p.tz * D); v.y = R.height(s, v.d); this.climbed(R.height(s, 0));
    v.along = D; v.gradF = p.g * D; v.gradL = 0; v.gp = Math.atan(p.g * D); v.pitch = -v.gp; v.steer = -p.k * D; this.roll = damp(this.roll, Math.atan(u * u * p.k * D / g), 5, dt); v.roll = this.roll;
    // The legs turn at the measured cadence. A trainer's cadence can read 0 for seconds after setting off, and the first T200 sends none: until one is heard, power or a wheel picking up speed
    // turns them at a believable rate. Once heard, 0 means coasting, even if some watts linger, unless the power climbs again
    const c = r.rpm ?? 0; if (c > 5) { this.heard = true; this.dip = r.w; } else if (r.w <= 5 || r.w > this.dip + 15) this.heard = false; else this.dip = Math.min(this.dip, r.w);
    const want = r.stop ? 0 : c > 5 ? c : r.rpm != null && this.heard ? 0 : r.w > 5 ? clamp(50 + r.w * .12, 55, 92) : r.turning ? 50 : 0, turn = 2 * Math.PI; this.rpm = damp(this.rpm, want, want > this.rpm ? 5 : 8, dt);
    // standing (0) or in the saddle (1): on the bike as soon as it is pushed, off the saddle and a foot down as it stops
    const go = !r.stop && (r.w > 5 || want > 5); this.still = u < .05 && !go ? this.still + dt : 0; this.gone = this.halt ? damp(this.gone, 0, 8, dt) : this.seat ? this.gone + u * dt : 0; this.seat = clamp(this.seat + (this.halt || this.still > .5 ? -dt / 1.1 : u > .05 || go ? dt / 1.3 : 0));
    // pushing hard shows. Uphill the rider gets out of the saddle (up): for a lasting jump above the usual effort, a sprint, or a slow grind on a steep ramp, taken in turns with sitting.
    // On the flat and downhill they get low instead (low), and stay so for as long as the pace is kept up. out eases between the two: 1 standing, 0 seated, -1 low
    this.wf = damp(this.wf, r.w, .9, dt); this.base = this.seat < 1 ? this.wf : damp(this.base, this.wf, .035, dt); this.hill = damp(this.hill, gr, 1.2, dt); const was = this.climb; this.climb = this.hill > (was ? .02 : .035); if (this.climb && !was && this.low) this.base = Math.min(this.base, this.pace); /* a hard pace carried into a climb is a push there too */ this.held += dt;
    const k = this.up ? .85 : 1, w = this.wf, kg = r.kg, ready = this.seat === 1 && !r.stop, jump = this.climb && (w > Math.max(this.base * 1.35, 2.8 * kg) * k || w > 5.5 * kg * k), grind = gr > .085 && this.rpm > 20 && this.rpm < 68 && w > 2.1 * kg * k;
    if (!this.up) { this.hard = jump || grind && this.held > 25 ? this.hard + dt : 0; if (this.hard > .7 && ready) { this.up = true; this.held = this.hard = 0; } } else { this.hard = jump || grind && this.held < 12 ? 0 : this.hard + dt; if (r.stop || r.w < 20 && this.hard > .3 || this.held > 3 && this.hard > .8) { this.up = false; this.held = this.hard = 0; } }
    const fast = !this.climb && !this.up && ready && (this.low ? u > 4 && (w > Math.max(this.pace * 1.1, 2.1 * kg) || w > 2.7 * kg) : u > 5 && (w > Math.max(this.base * 1.25, 2.4 * kg) || w > 3.2 * kg)); this.push = fast === this.low ? 0 : this.push + dt; if (this.push > (this.climb || r.stop ? .1 : fast ? 1.3 : 1.5)) { this.low = fast; this.pace = this.base; this.push = 0; }
    const to = this.up ? 1 : this.low ? -1 : 0; this.out += clamp(to - this.out, -dt / .8, dt / .8);
    this.crank += this.rpm / 60 * turn * Math.min(1, .6 + .8 * this.seat) * dt; if (want < 5) { const lap = this.still ? turn : turn / 2, d = (((READY - this.crank) % lap) + lap) % lap; if (d < lap - .02) this.crank += Math.min(d, Math.min(d * 3 + .1, 4) * dt); } // freewheeling: the pedals come level
     if (!r.stop) { this.kJ += r.w * dt / 1000; this.t += dt; } this.w = damp(this.w, r.w, 2.5, dt);
  }
  climbed(y) { if (this.ref == null || y < this.ref) this.ref = y; else if (y > this.ref + .5) { this.gain += y - this.ref; this.ref = y; } } // metres climbed so far. Ripples under half a metre are not a climb
  get avg() { return this.t ? this.kJ * 1000 / this.t : 0; }
}
