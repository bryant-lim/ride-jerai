// Sensors over Web Bluetooth, by their standard services: heart rate, cadence and power.
import { sleep } from './clock.js';
const HR = 0x180d, HR_MEASURE = 0x2a37, CSC = 0x1816, CSC_MEASURE = 0x2a5b;
export const CPS = 0x1818, CP_MEASURE = 0x2a63;

export function parseHeart(d) { // bit 0: two-byte value. Bits 1-2: 2 means the strap can feel for skin and finds none
  const f = d.getUint8(0), n = f & 1 ? d.getUint16(1, true) : d.getUint8(1); return (f >> 1 & 3) === 2 || !n ? null : n;
}
export function parseCsc(d) { // bit 0: wheel turns come first (6 bytes). Bit 1: crank turns and the time of the last one
  const f = d.getUint8(0), i = f & 1 ? 7 : 1; return f & 2 && d.byteLength >= i + 4 ? { n: d.getUint16(i, true), t: d.getUint16(i + 2, true) } : null;
}
export function parsePower(d) { // watts, then optional fields in bit order: balance, torque, wheel turns, crank turns
  const f = d.getUint16(0, true), i = 4 + (f & 1 ? 1 : 0) + (f & 4 ? 2 : 0) + (f & 16 ? 6 : 0); return { w: d.getInt16(2, true), crank: f & 32 && d.byteLength >= i + 4 ? { n: d.getUint16(i, true), t: d.getUint16(i + 2, true) } : null };
}
const STILL = 2500; // ms without a crank turn that count as not pedalling
export class Crank { // cadence from a running count of turns and the time of the last one, in 1/1024 s. Both wrap round at 65536
  constructor() { this.last = null; this.rpm = 0; this.turn = this.since = -1e9; }
  add(c, now = performance.now()) {
    const p = this.last; this.last = c; if (!p) this.since = now; if (!p || c.n === p.n) return; const dn = c.n - p.n & 0xffff, dt = c.t - p.t & 0xffff, idle = now - this.turn > STILL; this.turn = now;
    if (idle) this.rpm = 0; // the first turn after a rest: its time span covers the rest too
    if (idle || !dt) return; const r = dn * 61440 / dt; if (r < 250) this.rpm = r;
  }
  still(now = performance.now()) { return !!this.last && now - Math.max(this.turn, this.since) > STILL; } // give a sensor just heard for the first time a moment too
  at(now = performance.now()) { return this.last ? this.still(now) ? 0 : this.rpm : null; } // null: it has never sent any
}

// Apple gives web pages no Bluetooth. On an iPhone or iPad only a browser that brings its own, such as Bluefy, can reach a sensor. Its Bluetooth
// is home-made: it refuses short service numbers, and may know only one of the two ways to listen. Elsewhere nothing changes.
export const BLUEFY = 'https://apps.apple.com/app/id1492822055', IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
export const uuid = n => typeof n === 'string' ? n : IOS ? `0000${n.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb` : n;
export const why = e => IOS ? ` [${[e?.name, e?.message || (e?.name ? '' : String(e))].filter(Boolean).join(': ').slice(0, 90)}]` : ''; // shown, so that a rider can tell us
export function hear(o, ev, f) { if (!IOS || !o.addEventListener) { o['on' + ev] = f; return; } let last; const g = e => { if (e && e === last) return; last = e; f(e); }; o['on' + ev] = g; o.addEventListener(ev, g); }
const links = new Set(); // everything that can hold a device, so that none is picked twice
export const enlist = l => links.add(l);
export const taken = (dev, me) => [...links].some(l => l !== me && l.st !== 'off' && l.dev && (l.dev === dev || l.dev.id && l.dev.id === dev.id));
export const NO_BT = 'Bluetooth did not start. Check that it is on and that the browser may use it.', TAKEN = 'That device is already connected here. Pick another one.';

// The last device of each kind. Where the browser can list the ones it was allowed before, it is connected again by itself after
// a reload. Most browsers cannot yet: there the list is narrowed to that device, so it is one tap and one choice.
const MEM = 'kayuh.devices', mem = () => { try { return JSON.parse(localStorage.getItem(MEM)) || {}; } catch { return {}; } };
export const known = k => { const m = mem()[k]; return m && typeof m.name === 'string' ? m : null; };
export const remember = (k, m) => { try { localStorage.setItem(MEM, JSON.stringify({ ...mem(), [k]: m })); } catch { } };
export async function choose(me, k, filters, services) { // resolves to a device, or null when the list was closed
  const m = known(k), all = IOS && me.wide, narrow = !IOS && m?.name && !m.ant && !me.wide; me.wide = false; services = services.map(uuid);
  if (IOS) filters = filters.map(f => f.services ? { services: f.services.map(uuid) } : f);
  try { return await navigator.bluetooth.requestDevice(all ? { acceptAllDevices: true, optionalServices: services } : narrow ? { filters: [{ name: m.name }], optionalServices: services } : { filters, optionalServices: services }); } catch (e) {
    if (IOS) { me.wide = !all; me.state('off', (all ? NO_BT : 'Nothing picked. Tap Connect again to see every device.') + why(e)); return null; } // what it says when the list is closed is not known
    me.wide = narrow; me.state('off', e.name !== 'NotFoundError' ? NO_BT : narrow ? 'Tap Connect again to see every device.' : ''); return null;
  }
}
export async function recall(links, stick) { // after a reload: [kind, link] pairs. stick: finds the trainer that was on an ANT+ stick
  for (const [k, l] of links) { const m = known(k); if (m?.ant && m.auto && stick) stick(m).then(d => d && l.st === 'off' && l.connect(d)); }
  if (!navigator.bluetooth?.getDevices) return; let L; try { L = await navigator.bluetooth.getDevices(); } catch { return; }
  for (const [k, l] of links) { const m = known(k), d = m?.auto && l.st === 'off' && L.find(d => d.id === m.id); if (d) l.connect(d); }
}
export async function reach(dev) { // a device from an earlier visit may have to be heard again before it can be reached
  try { return await dev.gatt.connect(); } catch (e) {
    if (!dev.watchAdvertisements) throw e; const c = new AbortController(), heard = new Promise(r => dev.addEventListener('advertisementreceived', r, { once: true })); try { await dev.watchAdvertisements({ signal: c.signal }); await Promise.race([heard, sleep(15000)]); } finally { c.abort(); } return dev.gatt.connect();
  }
}

class Sensor {
  constructor(onState) { this.onState = onState; this.st = 'off'; this.err = ''; this.name = ''; this.run = 0; this.clear(); enlist(this); } // run counts the attempts to connect. st: off, linking, on, lost
  clear() { this.at = -1e9; }
  get fresh() { return this.st === 'on' && performance.now() - this.at < this.constructor.hold; }
  state(st, err = '') { this.st = st; this.err = err; this.onState(st, this); }
  async connect(old) { // must be called straight from a tap, unless it is a device from an earlier visit
    if (this.st !== 'off') return; const K = this.constructor, dev = old || await choose(this, K.key, [{ services: [K.service] }], [K.service]); if (!dev || this.st !== 'off') return;
    if (taken(dev, this)) return this.state('off', TAKEN);
    const run = ++this.run; this.dev = dev; this.name = dev.name || K.label; this.state('linking'); hear(dev, 'gattserverdisconnected', () => this.dropped());
    try { await this.open(run); remember(K.key, { id: dev.id, name: dev.name || '', auto: true }); } catch (e) { console.warn(K.label, e); if (run !== this.run) return; this.disconnect(true); this.state('off', K.silent + why(e)); }
  }
  async open(run) {
    const K = this.constructor, S = await reach(this.dev), c = await (await S.getPrimaryService(uuid(K.service))).getCharacteristic(uuid(K.measure)); this.clear();
    hear(c, 'characteristicvaluechanged', e => { this.at = performance.now(); this.read(e?.target?.value || c.value); this.onData?.(this); }); await c.startNotifications();
    if (run !== this.run || this.dev.gatt.connected === false) throw new Error('disconnected'); this.state('on');
  }
  async dropped() { // the ride goes on without it
    if (this.st !== 'on') return; const run = this.run; this.state('lost'); while (run === this.run && this.st === 'lost') { try { await this.open(run); } catch { await sleep(2000); } }
  }
  disconnect(keep) { this.run++; const m = known(this.constructor.key); if (m && !keep) remember(this.constructor.key, { ...m, auto: false }); /* let go on purpose: leave it so next time */ try { this.dev?.gatt.disconnect(); } catch { } this.clear(); this.state('off'); }
}
export class Hrm extends Sensor {
  static key = 'hrm'; static service = HR; static measure = HR_MEASURE; static hold = 5000; static label = 'Heart rate'; static silent = 'The heart rate sensor did not answer. Wear it, close other apps that use it and try again.';
  clear() { super.clear(); this.n = null; }
  read(d) { this.n = parseHeart(d); }
  get bpm() { return this.fresh ? this.n : null; }
}
export class Cadence extends Sensor {
  static key = 'cad'; static service = CSC; static measure = CSC_MEASURE; static hold = 5000; static label = 'Cadence'; static silent = 'The cadence sensor did not answer. Turn the pedals, close other apps that use it and try again.';
  clear() { super.clear(); this.crank = new Crank(); this.speedOnly = false; }
  read(d) { const c = parseCsc(d); if (c) this.crank.add(c); this.speedOnly = !this.crank.last; }
  get cadence() { return this.fresh ? this.crank.at() : null; }
}
export class PowerMeter extends Sensor {
  static key = 'meter'; static service = CPS; static measure = CP_MEASURE; static hold = 3000; static label = 'Power meter'; static silent = 'The power meter did not answer. Turn the pedals, close other apps that use it and try again.';
  clear() { super.clear(); this.crank = new Crank(); this.w = 0; }
  read(d) { const o = parsePower(d); this.w = o.w; if (o.crank) this.crank.add(o.crank); }
  get cadence() { return this.fresh ? this.crank.at() : null; }
  get power() { return !this.fresh ? null : this.crank.still() ? 0 : Math.max(0, this.w); } // some meters repeat their last watts when the cranks stop
}
