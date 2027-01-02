// Elite's own Bluetooth control, for a Drivo of the first generation. It calls itself "DR", sends its watts as a power meter does, and has no
// standard trainer service. It takes a brake level, not a slope: 01, then half per cents. The level does not know the weight or the speed, so
// the scale below is a starting point: nobody has measured yet how steep each level feels.
const id = n => `347b00${n}-7635-408b-8918-8ff3949ce592`;
export const ELITE = id('01'), ELITE_OUT = id('10');
export const isDrivo = name => /^(dr|(elite )?drivo( 1)?)$/i.test(String(name || '').trim()); // the Drivo II and other Elites have the standard service
const FLAT = 5, EACH = 1.5; // per cent of the brake on a flat road, and for each per cent of slope
export const brakeLevel = grade => Math.min(100, Math.max(0, FLAT + EACH * grade));
export const brakeBytes = grade => Uint8Array.from([1, Math.round(brakeLevel(grade) * 2)]);
// the speed of the wheel, only for the log. In a power message: a running count of turns (4 bytes) and the time of the last one in 1/2048 s
export class Wheel {
  constructor() { this.last = null; this.kmh = 0; this.turn = -1e9; }
  add(d, now = performance.now()) {
    const f = d.getUint16(0, true), i = 4 + (f & 1 ? 1 : 0) + (f & 4 ? 2 : 0); if (!(f & 16) || d.byteLength < i + 6) return 0; const c = { n: d.getUint32(i, true), t: d.getUint16(i + 4, true) }, p = this.last; this.last = c;
    if (p && c.n !== p.n) { const dn = c.n - p.n >>> 0, dt = c.t - p.t & 0xffff, v = dt ? dn * 2.1 * 2048 / dt * 3.6 : 0; if (v > 0 && v < 130) this.kmh = v; this.turn = now; } else if (now - this.turn > 2500) this.kmh = 0; return this.kmh;
  }
}
