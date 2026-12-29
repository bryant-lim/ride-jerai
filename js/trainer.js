// Smart trainer over Web Bluetooth, using the standard Fitness Machine Service (FTMS), which the Magene T200 speaks.
// In: power, cadence and speed. Out: the gradient of the road, sent as "indoor bike simulation parameters".
import { clamp } from './util.js';
import { every, stop, sleep } from './clock.js';
import { CPS, CP_MEASURE, Crank, parsePower, enlist, taken, TAKEN, choose, reach, known, remember } from './sensors.js';
const FTMS = 0x1826, BIKE_DATA = 0x2ad2, CONTROL = 0x2ad9;
const OP = { request: 0x00, start: 0x07, sim: 0x11, reply: 0x80 }, OK = 1, NO_CONTROL = 5;
export const MAX_GRADE = 15, MIN_GRADE = -10; // per cent. 15 is the steepest slope the T200 can simulate
const CRR = .005, CWA = .42; // rolling and air resistance the trainer is told to imitate

export function parseBikeData(d) { // each flag bit adds a field; bit 0 is the odd one out: speed is there when it is 0
  const f = d.getUint16(0, true), o = {}; let i = 2;
  if (!(f & 1)) { o.kmh = d.getUint16(i, true) / 100; i += 2; }
  if (f & 2) i += 2;
  if (f & 4) { o.rpm = d.getUint16(i, true) / 2; i += 2; }
  if (f & 8) i += 2;
  if (f & 16) i += 3;
  if (f & 32) i += 2;
  if (f & 64) { o.w = d.getInt16(i, true); i += 2; }
  return o;
}
export function simBytes(grade) {
  const b = new DataView(new ArrayBuffer(7)); b.setUint8(0, OP.sim); b.setInt16(1, 0, true); // no wind
  b.setInt16(3, Math.round(clamp(grade, MIN_GRADE, MAX_GRADE) * 100), true); b.setUint8(5, Math.round(CRR * 1e4)); b.setUint8(6, Math.round(CWA * 100)); return b.buffer;
}

// Apple gives web pages no Bluetooth. On an iPhone or iPad only a browser that brings its own can reach a trainer
export const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1, BLUEFY = 'https://apps.apple.com/app/id1492822055';
export class Trainer {
  // st: off, linking, on, lost (dropped out, trying to get back). control: whether the trainer accepts gradients
  constructor(onState) { this.onState = onState; this.st = 'off'; this.err = ''; this.name = ''; this.control = false; this.want = 0; this.run = 0; this.clear(); enlist(this); }
  static get supported() { return !!navigator.bluetooth?.requestDevice; }
  clear() { this.w = 0; this.kmh = this.low = this.peak = 0; this.driven = false; this.rpm = null; this.at = 0; this.sent = null; this.sentAt = 0; }
  // the trainer falls silent when the wheel stops: old numbers must not keep the rider moving
  get fresh() { return this.st === 'on' && performance.now() - this.at < 3000; }
  get power() { return this.fresh ? Math.max(0, this.w) : 0; }
  get cadence() { return this.fresh ? this.rpm : null; }
  get turning() { return this.fresh && this.driven; }
  wheel(k) { // a wheel only gains speed when someone pedals. The first watts and cadence can come seconds later
    this.low = Math.min(this.low, k); if (k > this.low + .8) { this.driven = true; this.low = this.peak = k; } this.peak = Math.max(this.peak, k); if (this.w > 5 || this.rpm > 5) this.low = k; /* they are here now: from then on they decide */ if (this.w > 5 || this.rpm > 5 || k < 1 || k < this.peak - 1) { this.driven = false; this.peak = k; } this.kmh = k;
  }
  state(st, err = '') { this.st = st; this.err = err; this.onState(st); }
  async connect(old) { // must be called straight from a tap: browsers insist. old: a device from an earlier visit
    if (this.st !== 'off') return; const dev = old || await choose(this, 'trainer', [{ services: [FTMS] }, { services: [CPS] }, { namePrefix: 'Magene' }, { namePrefix: 'MAGENE' }, { namePrefix: 'T200' }], [FTMS, CPS]); if (!dev || this.st !== 'off') return;
    if (taken(dev, this)) return this.state('off', TAKEN);
    const run = ++this.run; this.dev = dev; this.name = dev.name || 'Trainer'; this.state('linking');
    dev.ongattserverdisconnected = () => this.dropped();
    try { await this.open(run); remember('trainer', { id: dev.id, name: dev.name || '', auto: true }); this.tell?.('on'); } catch (e) { console.warn('trainer', e); if (run !== this.run) return; /* cancelled: a newer attempt decides */ if (!old) this.tell?.('no'); /* one from an earlier visit may just be asleep */ this.disconnect(true); this.state('off', 'The trainer did not answer. Close other apps that use it, spin the pedals and try again.'); }
  }
  async open(run) {
    const S = await reach(this.dev); if (run !== this.run) throw new Error('cancelled'); this.clear(); this.ctl = null; this.control = false; this.q = Promise.resolve();
    let f = null; try { f = await S.getPrimaryService(FTMS); } catch { }
    if (f) {
      await this.listen(await f.getCharacteristic(BIKE_DATA), d => { const o = parseBikeData(d); if (o.w != null) { this.w = o.w; this.at = performance.now(); } if (o.rpm != null) this.rpm = o.rpm; if (o.kmh != null) this.wheel(o.kmh); });
      try { const c = await f.getCharacteristic(CONTROL); await this.listen(c, d => { if (d.getUint8(0) === OP.reply) this.reply?.(d.getUint8(1), d.getUint8(2)); }); this.ctl = c; await this.take(); } catch (e) { console.warn('trainer control', e); }
    } else { // no trainer service, only a power meter's
      const k = new Crank(), p = await S.getPrimaryService(CPS); await this.listen(await p.getCharacteristic(CP_MEASURE), d => { const o = parsePower(d); this.w = o.w; this.at = performance.now(); if (o.crank) { k.add(o.crank); this.rpm = k.at(); } });
    }
    if (run !== this.run || !this.dev.gatt.connected) throw new Error('disconnected'); stop(this.iv); this.iv = every(1000, () => this.push()); this.state('on');
  }
  async listen(c, f) { c.oncharacteristicvaluechanged = e => f(e.target.value); await c.startNotifications(); }
  async take() { this.control = await this.send([OP.request]) === OK; if (this.control) await this.send([OP.start]); }
  // one command at a time: the trainer answers each before it takes the next. Resolves to its result code, or 0 for no answer
  send(bytes) {
    const b = bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : Uint8Array.from(bytes), c = this.ctl;
    return this.q = this.q.then(() => new Promise(done => {
      const end = r => { clearTimeout(t); this.reply = null; done(r); }, t = setTimeout(() => end(0), 2500); this.reply = (op, r) => { if (op === b[0]) end(r); };
      (c.writeValueWithResponse ? c.writeValueWithResponse(b) : c.writeValue(b)).catch(() => end(0));
    }));
  }
  async push() { // once a second: send the gradient when it has changed, and now and then anyway
    if (this.st !== 'on' || !this.ctl || this.busy) return; const g = Math.round(clamp(this.want, MIN_GRADE, MAX_GRADE) * 10) / 10, now = performance.now(); if (g === this.sent && now - this.sentAt < 10000) return;
    this.busy = true; try { const r = await this.send(simBytes(g)), was = this.control; if (r === OK) { this.sent = g; this.sentAt = now; } else if (r === NO_CONTROL) await this.take(); this.control = r === OK || r === NO_CONTROL && this.control; if (was !== this.control) this.onState(this.st); } finally { this.busy = false; }
  }
  async dropped() {
    if (this.st !== 'on') return; const run = this.run; stop(this.iv); this.reply?.(-1, 0); this.state('lost');
    while (run === this.run && this.st === 'lost') { try { await this.open(run); } catch { await sleep(2000); } }
  }
  disconnect(keep) { this.run++; const m = known('trainer'); if (m && !keep) remember('trainer', { ...m, auto: false }); /* let go on purpose: leave it so next time */ stop(this.iv); this.control = false; try { this.dev?.gatt.disconnect(); } catch { } this.clear(); this.state('off'); }
}
