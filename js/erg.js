// ERG: the trainer holds a number of watts, whatever the cadence. Road rides do not use this file: they go on sending slopes.
import { Trainer, simBytes } from './trainer.js';
import { uuid } from './sensors.js';
import { clamp } from './util.js';
const FTMS = 0x1826, FEATURES = 0x2acc, RANGE = 0x2ad8, POWER = 0x05, OK = 1, NO_CONTROL = 5;
export const EASY = 50, SLOW = 50, BACK = 60; // watts while resting; rpm under which it eases off, and from which it builds up again
export const ergBytes = w => { const b = new DataView(new ArrayBuffer(3)); b.setUint8(0, POWER); b.setInt16(1, Math.round(w), true); return b.buffer; };

export class Erg extends Trainer {
  // goal: watts asked for, or null for none. now: watts the trainer is told at this moment. phase: rest (not pedalling), hold, ease (cadence too low)
  // can: whether the trainer says it takes watts, null if it does not say. code: its last answer
  constructor(onState) { super(onState); this.goal = null; this.can = null; this.lo = 0; this.hi = 2000; this.by = 1; this.code = null; this.settle(); }
  settle() { this.phase = 'rest'; this.now = EASY; this.rate = 15; this.still = this.moving = this.slow = this.good = 0; }
  job(f) { return this.q = this.q.then(f).catch(() => null); } // the same queue as the commands: one thing at a time over Bluetooth
  async open(run) {
    this.can = null; this.lo = 0; this.hi = 2000; this.by = 1; this.settle(); await super.open(run); if (!this.ctl) return;
    const read = c => this.job(async () => (await (await this.dev.gatt.getPrimaryService(uuid(FTMS))).getCharacteristic(uuid(c))).readValue());
    const f = await read(FEATURES), r = await read(RANGE); if (run !== this.run) return;
    if (f?.byteLength >= 8) this.can = !!(f.getUint32(4, true) & 8); if (r?.byteLength >= 6) { const a = r.getInt16(0, true), b = r.getInt16(2, true); if (b > a && b > 0) { this.lo = Math.max(0, a); this.hi = b; this.by = Math.max(1, r.getUint16(4, true)); } }
    this.onState(this.st);
  }
  set(w) { // a new goal is reached in about 3 seconds, not in one jump. null: back to a flat road
    if (w == null) { this.goal = null; this.want = 0; this.sent = null; return; } if (this.goal == null) this.settle(); this.goal = w; this.rate = Math.max(15, Math.abs(w - this.now) / 3);
  }
  async leave() { // let the resistance go before letting the trainer go
    this.set(null); if (this.st === 'on' && this.ctl) await this.send(simBytes(0)); this.disconnect();
  }
  plan() { // once a second: what to ask of the trainer now
    const w = this.power, c = this.cadence, pedal = c > 5 || w > 30; this.still = pedal ? 0 : this.still + 1; this.moving = pedal ? this.moving + 1 : 0; const climb = () => { this.phase = 'hold'; this.slow = this.good = 0; this.rate = Math.max(15, Math.abs(this.goal - this.now) / 5); };
    if (this.still >= 2) { this.phase = 'rest'; this.now = Math.min(EASY, this.goal); this.slow = 0; return this.now; }
    if (this.phase === 'rest') { if (this.moving >= 2) climb(); return this.now; }
    // Resistance rises as cadence falls, which slows the legs further. So a slow cadence halves the watts until the legs are back. Without a cadence, watts far below the goal tell the same
    const known = c > 5, low = known ? c < SLOW : w < this.now * .5; this.slow = low ? this.slow + 1 : 0; this.good = (known ? c >= BACK : w >= this.now * .8) ? this.good + 1 : 0;
    if (this.phase === 'hold' && this.goal > EASY && this.slow >= (known ? 3 : 6)) { this.phase = 'ease'; this.now = Math.max(EASY, this.goal / 2); this.good = 0; return this.now; }
    if (this.phase === 'ease') { if (this.good >= 2) climb(); else return this.now = Math.max(EASY, Math.min(this.now, this.goal / 2)); }
    this.now += clamp(this.goal - this.now, -this.rate, this.rate); return this.now;
  }
  async push() {
    if (this.goal == null) return super.push(); if (this.st !== 'on' || !this.ctl || this.busy) return;
    const w = clamp(Math.round(this.plan() / this.by) * this.by, this.lo, this.hi), key = 'w' + w, t = performance.now(); if (key === this.sent && t - this.sentAt < 10000) return;
    this.busy = true; try { const r = this.code = await this.send(ergBytes(w)), was = this.control; if (r === OK) { if (this.goal != null) { this.sent = key; this.sentAt = t; } } else if (r === NO_CONTROL) await this.take(); this.control = r === OK || r === NO_CONTROL && this.control; if (was !== this.control) this.onState(this.st); } finally { this.busy = false; }
  }
}
