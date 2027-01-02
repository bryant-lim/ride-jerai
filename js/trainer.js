// Smart trainer over Web Bluetooth, using the standard Fitness Machine Service (FTMS), which the Magene T200 speaks.
// Tacx's NEO and other older Tacx trainers do not have it: they speak ANT+ FE-C messages through a Bluetooth service of their own (js/fec.js).
// The first Elite Drivo has neither, only a brake level of Elite's own (js/elite.js).
// Older Wahoo KICKRs send their watts as a power meter does and take the slope through a message of Wahoo's own (js/wahoo.js).
// Trainers that take slopes over ANT+ only are reached through an ANT+ USB stick (js/ant.js), with those same messages.
// In: power, cadence and speed. Out: the gradient of the road, sent as "indoor bike simulation parameters".
import { clamp } from './util.js';
import { every, stop, sleep } from './clock.js';
import { FEC, FEC_IN, FEC_OUT, slopeFrame, riderFrame, parseFec } from './fec.js';
import { ELITE, ELITE_OUT, isDrivo, brakeBytes, brakeLevel, Wheel } from './elite.js';
import { WAHOO, UNLOCK, unlockBytes, loadBytes, gradeBytes, parseWahoo } from './wahoo.js';
import { trace } from './trace.js';
import { pickStick } from './ant.js';
import { CPS, CP_MEASURE, Crank, parsePower, enlist, taken, TAKEN, choose, reach, known, remember, uuid, hear, why } from './sensors.js';
const FTMS = 0x1826, BIKE_DATA = 0x2ad2, CONTROL = 0x2ad9;
const OP = { request: 0x00, start: 0x07, sim: 0x11, reply: 0x80 }, OK = 1, NO_CONTROL = 5, REFUSED = 4;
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

export class Trainer {
  // st: off, linking, on, lost (dropped out, trying to get back). control: whether the trainer accepts gradients
  constructor(onState) { this.onState = onState; this.st = 'off'; this.err = ''; this.name = ''; this.control = false; this.fec = this.elite = this.wahoo = false; this.mass = null; /* () => [rider, bike] in kg */ this.want = 0; this.run = 0; this.clear(); enlist(this); }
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
  state(st, err = '') { this.st = st; this.err = err; trace.add(`state: ${st}${st === 'on' ? this.control ? ', takes slopes' : ', does not take slopes' : ''}${err ? '. ' + err : ''}`, true); this.onState(st); }
  async ant() { if (this.st !== 'off') return; const dev = await pickStick(); if (dev && this.st === 'off') return this.connect(dev, true); } // straight from a tap too
  async connect(old, now) { // must be called straight from a tap: browsers insist. old: a device from an earlier visit, or with now: one picked just now
    if (this.st !== 'off') return; const dev = old || await choose(this, 'trainer', [{ services: [FTMS] }, { services: [CPS] }, { services: [FEC] }, { namePrefix: 'Tacx' }, { namePrefix: 'Magene' }, { namePrefix: 'MAGENE' }, { namePrefix: 'T200' }], [FTMS, CPS, FEC, ELITE]); if (!dev || this.st !== 'off') return; if (now) old = null;
    if (taken(dev, this)) return this.state('off', TAKEN);
    const run = ++this.run; this.old = !!old; this.dev = dev; this.name = dev.name || 'Trainer'; trace.start(this.name, old ? 'connecting by itself, allowed before' : 'connecting, picked from the list'); this.state('linking');
    hear(dev, 'gattserverdisconnected', () => this.dropped());
    try { await this.open(run); remember('trainer', { id: dev.id, name: dev.name || '', auto: true, ...dev.ant && { ant: true, num: dev.num } }); this.tell?.('on'); } catch (e) { console.warn('trainer', e); trace.err('connect', e); if (run !== this.run) return; /* cancelled: a newer attempt decides */ if (!old) this.tell?.('no'); /* one from an earlier visit may just be asleep */ this.disconnect(true); this.state('off', e.say ? e.say : e.pick ? 'Tap Connect and pick your trainer again, so that its resistance can follow the road.' : 'The trainer did not answer. Close other apps that use it, spin the pedals and try again.' + why(e)); }
  }
  async open(run) {
    const S = await reach(this.dev); if (run !== this.run) throw new Error('cancelled'); if (this.dev.ant) { this.name = this.dev.name; if (trace.cur) trace.cur.name = this.name; } /* known once it is heard */ this.clear(); this.ctl = null; this.control = this.fec = this.elite = this.wahoo = false; this.q = Promise.resolve();
    let f = null; try { f = await S.getPrimaryService(uuid(FTMS)); trace.add('has the standard trainer service'); } catch (e) { trace.err('no standard trainer service', e); }
    if (f) {
      await this.listen(await f.getCharacteristic(uuid(BIKE_DATA)), d => { const o = parseBikeData(d); if (o.w != null) { this.w = o.w; this.at = performance.now(); } if (o.rpm != null) this.rpm = o.rpm; if (o.kmh != null) this.wheel(o.kmh); }, 'bike data');
      try { const c = await f.getCharacteristic(uuid(CONTROL)); await this.listen(c, d => { if (d.getUint8(0) === OP.reply) this.reply?.(d.getUint8(1), d.getUint8(2)); }, 'control'); this.ctl = c; await this.take(); } catch (e) { console.warn('trainer control', e); trace.err('no control', e); }
      if (!this.control) try { if (await this.tacx(S)) trace.add('the standard service takes no slopes: using the Tacx one'); } catch { } // a Tacx can have both
    } else if (await this.tacx(S)) { // done there
    } else { // no trainer service, only a power meter's
      const k = new Crank(), wh = new Wheel(), p = await S.getPrimaryService(uuid(CPS)); await this.listen(await p.getCharacteristic(uuid(CP_MEASURE)), d => { const o = parsePower(d); this.w = o.w; this.at = performance.now(); if (o.crank) { k.add(o.crank); this.rpm = k.at(); } this.kmh = wh.add(d); }, 'power');
      if (!await this.kickr(p) && !await this.drivo(S)) trace.add('only a power service: no slopes possible');
    }
    if (run !== this.run || this.dev.gatt.connected === false) throw new Error('disconnected'); stop(this.iv); this.iv = every(1000, () => this.push()); this.state('on');
  }
  async tacx(S) { // true when this trainer has Tacx's own service
    let f; try { f = await S.getPrimaryService(FEC); trace.add(this.dev.ant ? 'over ANT+' : 'has the Tacx service'); } catch (e) { trace.err('no Tacx service', e); if (this.old && e?.name === 'SecurityError') throw Object.assign(new Error('pick again'), { pick: true }); /* allowed on a visit when we did not ask for this service yet */ return false; }
    let at = -1e9; this.refused = false; this.told = '';
    await this.listen(await f.getCharacteristic(FEC_IN), d => {
      const o = parseFec(d), now = performance.now(); if (!o) return; if (o.kmh != null) this.wheel(o.kmh); if (o.rpm != null) this.rpm = o.rpm; if (o.w != null) { this.w = o.w; this.at = at = now; }
      if (o.cmd === 0x33 && o.res !== 255) this.refused = o.res > 0; // how it took the last slope
    }, this.dev.ant ? 'ant' : 'tacx');
    try { const p = await S.getPrimaryService(uuid(CPS)); await this.listen(await p.getCharacteristic(uuid(CP_MEASURE)), d => { const now = performance.now(); if (now - at < 2000) return; this.w = parsePower(d).w; this.at = now; }, 'power'); } catch { } // only while its own messages carry no watts
    try { this.ctl = await f.getCharacteristic(FEC_OUT); this.fec = this.control = true; trace.add(`writes: ${['write', 'writeWithoutResponse'].filter(k => this.ctl.properties?.[k]).join(', ')}`); } catch (e) { console.warn('trainer control', e); trace.err('no control', e); }
    return true;
  }
  async kickr(p) { // p: the power service. True when it also holds Wahoo's own control
    let c; try { c = await p.getCharacteristic(WAHOO); trace.add('has the Wahoo control'); } catch (e) { trace.err('no Wahoo control', e); return false; }
    this.ctl = c; this.wahoo = true; this.told = 'new'; this.quiet = false; // quiet: it takes commands without ever answering
    try { await this.listen(c, d => { const o = parseWahoo(d); if (o) this.reply?.(o.op, o.ok || o.op === UNLOCK /* some answer 2 here and work */ ? OK : REFUSED); }, 'wahoo'); } catch (e) { trace.err('no answers', e); this.quiet = true; }
    this.control = await this.send(unlockBytes(), 'unlock') === OK; return true;
  }
  async drivo(S) { // true when this is a first Drivo whose brake can be set
    let f; try { f = await S.getPrimaryService(ELITE); trace.add('has the Elite service'); } catch (e) { trace.err('no Elite service', e); if (this.old && e?.name === 'SecurityError' && isDrivo(this.name)) throw Object.assign(new Error('pick again'), { pick: true }); return false; }
    if (!isDrivo(this.name)) { trace.add('not a Drivo: its Elite service is left alone'); return false; } // other models want a start-up sequence that nobody could test here
    try { this.ctl = await f.getCharacteristic(ELITE_OUT); this.elite = this.control = true; trace.add(`writes: ${['write', 'writeWithoutResponse'].filter(k => this.ctl.properties?.[k]).join(', ')}`); return true; } catch (e) { console.warn('trainer control', e); trace.err('no control', e); return false; }
  }
  async slope(g) { // resolves to a result code
    if (this.elite) return this.send(brakeBytes(g), `slope ${g}% as brake ${brakeLevel(g).toFixed(1)}%`);
    if (this.wahoo) return this.kick(clamp(g, MIN_GRADE, MAX_GRADE)); if (!this.fec) return this.send(simBytes(g), `slope ${g}%`); const m = this.mass?.(), k = m ? m.join() : ''; if (m && k !== this.told && await this.send(riderFrame(...m), 'weights')) this.told = k; // it works out the push of a hill from the weight
    const r = await this.send(slopeFrame(clamp(g, MIN_GRADE, MAX_GRADE), CRR), `slope ${g}%`); return r === OK && this.refused ? REFUSED : r;
  }
  async kick(g) { // the weight only when it is new or something went wrong: then from the unlocking on. It can be too busy for a slope straight after another command
    const kg = (this.mass?.() || [75, 8]).reduce((a, b) => a + b), k = String(kg); let r;
    if (k !== this.told) { if (!this.told) await this.send(unlockBytes(), 'unlock'); await sleep(100); r = await this.send(loadBytes(kg, CRR, CWA), 'weights'); if (r !== OK) { this.told = ''; return r; } this.told = k; await sleep(100); }
    for (let i = 0; i < 2; i++) { r = await this.send(gradeBytes(g), `slope ${g}%`); if (r === OK) return r; await sleep(200); } this.told = ''; return r;
  }
  async listen(c, f, what) { hear(c, 'characteristicvaluechanged', e => { const v = e?.target?.value || c.value; trace.rx(what, v); f(v); }); await c.startNotifications(); }
  async take() { this.control = await this.send([OP.request], 'request') === OK; if (this.control) await this.send([OP.start], 'start'); }
  // one command at a time: the trainer answers each before it takes the next. Resolves to its result code, or 0 for no answer
  send(bytes, what) {
    const b = bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : Uint8Array.from(bytes), c = this.ctl;
    return this.q = this.q.then(() => new Promise(done => {
      const t0 = performance.now(), end = r => { clearTimeout(t); this.reply = null; trace.tx(what, b, r, performance.now() - t0, this); done(r); }, t = setTimeout(() => { if (this.wahoo && gone) { this.quiet = true; end(OK); } else end(0); }, 2500); let gone = false; const mute = this.fec || this.elite || this.wahoo && this.quiet; if (!mute) this.reply = (op, r) => { if (op === b[0]) end(r); };
      (mute && c.properties && !c.properties.write && c.writeValueWithoutResponse ? c.writeValueWithoutResponse(b) : c.writeValueWithResponse ? c.writeValueWithResponse(b) : c.writeValue(b)).then(() => { gone = true; if (mute) end(OK); }, e => { trace.err('write', e); end(0); }); // Tacx's and Elite's services have no answer of their own
    }));
  }
  async push() { // once a second: send the gradient when it has changed, and now and then anyway
    if (this.st !== 'on' || !this.ctl || this.busy) return; const g = Math.round(clamp(this.want, MIN_GRADE, MAX_GRADE) * 10) / 10, now = performance.now(); if (g === this.sent && now - this.sentAt < 10000) return;
    this.busy = true; try { const r = await this.slope(g), was = this.control; if (r === OK) { this.sent = g; this.sentAt = now; } else if (r === NO_CONTROL) await this.take(); this.control = r === OK || r === NO_CONTROL && this.control; if (was !== this.control) { trace.add(this.control ? 'takes slopes now' : 'no longer takes slopes', true); this.onState(this.st); } } finally { this.busy = false; }
  }
  async dropped() {
    if (this.st !== 'on') return; const run = this.run; stop(this.iv); this.reply?.(-1, 0); this.state('lost');
    while (run === this.run && this.st === 'lost') { try { await this.open(run); } catch (e) { trace.err('reconnect', e); await sleep(2000); } }
  }
  disconnect(keep) { this.run++; const m = known('trainer'); if (m && !keep) remember('trainer', { ...m, auto: false }); /* let go on purpose: leave it so next time */ stop(this.iv); this.control = false; try { this.dev?.gatt.disconnect(); } catch { } this.clear(); this.state('off'); }
}
