// A smart trainer over ANT+, through an ANT+ USB stick and WebUSB, for trainers that take slopes over ANT+ only (FE-C).
// To js/trainer.js it looks like a Bluetooth device with Tacx's service, because that service carries the very same messages.
// ANT+ needs a network key, which its licence does not let us publish. It is not in this code: worker/live hands it out when
// the maker has set one there. Without it everything here stays hidden.
import { sleep } from './clock.js';
import { FEC, FEC_IN } from './fec.js';
import { trace } from './trace.js';
const MAKER = 0x0fcf, CH = 0, TYPE = 17 /* fitness equipment */, PERIOD = 8192, FREQ = 57;
const M = { event: 0x40, unassign: 0x41, assign: 0x42, period: 0x43, timeout: 0x44, freq: 0x45, key: 0x46, reset: 0x4a, open: 0x4b, close: 0x4c, ask: 0x4d, data: 0x4e, ack: 0x4f, id: 0x51, up: 0x6f };
const TAKEN = 5, FAILED = 6, LOST = 8; // what became of a message of ours; and: the trainer has gone silent
const NAMES = { 9: 'Saris', 32: 'Wahoo', 67: 'BKOOL', 86: 'Elite', 89: 'Tacx', 107: 'Magene' };
const NAME = 'ANT+ trainer', say = (s, e) => Object.assign(new Error(e ? `${e.name} ${e.message}` : s), { name: e?.name || 'Error', say: s });
export const WIN = /Windows/.test(navigator.userAgent);
let key = null;
export const antOn = () => !!key && !!navigator.usb;
export async function antKey(url) { // url: where the key is kept. Resolves to whether ANT+ can be used
  if (!navigator.usb || !url) return false; try { const r = await fetch(url), k = r.ok && (await r.text()).trim(); if (/^([0-9a-f]{2}){8}$/i.test(k || '')) key = k.match(/../g).map(h => parseInt(h, 16)); } catch { } return antOn();
}
const sticks = async () => (await navigator.usb.getDevices()).filter(d => d.vendorId === MAKER);
export async function pickStick() { // straight from a tap. Resolves to a trainer yet to be found, or null when the list was closed
  let u = (await sticks())[0]; if (!u) try { u = await navigator.usb.requestDevice({ filters: [{ vendorId: MAKER }] }); } catch { return null; } return new AntTrainer(u, 0);
}
export async function lastStick(m) { const u = antOn() && (await sticks().catch(() => []))[0]; return u ? new AntTrainer(u, m.num || 0, m.name) : null; } // after a reload, when the stick is still there

export class AntTrainer {
  constructor(usb, num, name) { // num: the trainer's ANT+ number, 0 for the first one heard
    this.usb = usb; this.num = num; this.name = name || NAME; this.ant = true; this.got = new Map(); this.up = false; this.q = Promise.resolve(); const me = this;
    this.in = { startNotifications: async () => { } }; this.out = { properties: { write: true }, writeValueWithResponse: b => this.write(b) };
    this.gatt = { get connected() { return me.up; }, connect: () => me.connect(), disconnect: () => me.close() };
  }
  get id() { return `ant:${this.num}`; }
  async getPrimaryService(u) { if (u !== FEC) throw Object.assign(new Error('not over ANT+'), { name: 'NotFoundError' }); return { getCharacteristic: async c => c === FEC_IN ? this.in : this.out }; }
  async connect() {
    await this.close(); const run = this.run = {}, still = () => { if (run !== this.run) throw new Error('cancelled'); };
    this.usb = (await sticks().catch(() => [])).find(d => d.productId === this.usb.productId) || this.usb; // pulled out and put back: the old one is dead
    try { const u = this.usb; await u.open(); if (!u.configuration) await u.selectConfiguration(1); await u.claimInterface(0); const E = u.configuration.interfaces[0].alternate.endpoints; this.ei = E.find(e => e.direction === 'in').endpointNumber; this.size = E.find(e => e.direction === 'in').packetSize || 64; this.eo = E.find(e => e.direction === 'out').endpointNumber; } catch (e) {
      await this.close(); throw say(WIN ? 'The ANT+ stick did not open. Close other cycling apps. On Windows the stick also needs the WinUSB driver.' : 'The ANT+ stick did not open. Close other cycling apps, plug the stick in again and try once more.', e);
    }
    try {
      still(); this.read(run); const up = this.wait('up', 1500).catch(() => { }); await this.tell(M.reset, [0]); await up; await sleep(100); still(); // it may still be busy with what was open before
      for (const [id, b] of [[M.key, [0, ...key]], [M.assign, [CH, 0, 0]], [M.id, [CH, this.num & 255, this.num >> 8, TYPE, 0]], [M.period, [CH, PERIOD & 255, PERIOD >> 8]], [M.freq, [CH, FREQ]], [M.timeout, [CH, 255]], [M.open, [CH]]]) { await this.set(id, b); still(); } trace.add('ANT+ stick ready, looking for a trainer');
    } catch (e) { await this.close(run); throw say('The ANT+ stick did not answer. Plug it in again and try once more.', e); }
    const heard = this.wait('data', 30000); try { await heard; still(); } catch (e) { await this.close(run); throw say('No ANT+ trainer was heard. Turn the pedals, close other cycling apps and keep the stick close to the trainer.', e); }
    this.up = true; try { const id = this.wait('id', 1500); id.catch(() => { }); await this.tell(M.ask, [CH, M.id]); const b = await id; this.num = b[1] | b[2] << 8; } catch { } still();
    try { const m = this.wait('maker', 2500); m.catch(() => { }); this.want(0x50).catch(() => { }); const b = await m; this.name = `${NAMES[b[4] | b[5] << 8] || 'Other'} trainer (ANT+)`; } catch { } still(); this.want(0x36).catch(() => { }); /* what it can do: for the log */ return this;
  }
  // ---- the stick ----
  tell(id, b) { const a = [0xa4, b.length, id, ...b]; a.push(a.reduce((x, y) => x ^ y, 0)); return this.usb.transferOut(this.eo, Uint8Array.from(a)); }
  wait(k, ms) { return new Promise((ok, no) => { const t = setTimeout(() => { if (this.got.get(k)?.no === no) this.got.delete(k); no(new Error('no answer: ' + k)); }, ms); this.got.set(k, { no, f: v => { clearTimeout(t); this.got.delete(k); ok(v); }, stop: () => { clearTimeout(t); no(new Error('closed')); } }); }); }
  hit(k, v) { this.got.get(k)?.f(v); }
  async set(id, b) { const r = this.wait('set' + id, 1500); r.catch(() => { }); await this.tell(id, b); const c = await r; if (c) throw new Error(`setting ${id.toString(16)}: ${c}`); }
  async read(run) {
    let B = []; try {
      while (run === this.run) {
        const r = await this.usb.transferIn(this.ei, this.size); if (run !== this.run) return; if (r.status === 'stall') { await this.usb.clearHalt('in', this.ei); continue; } if (r.data) B.push(...new Uint8Array(r.data.buffer, r.data.byteOffset, r.data.byteLength));
        for (;;) { const i = B.indexOf(0xa4); if (i < 0) { B = []; break; } if (i) B = B.slice(i); if (B.length < 2 || B.length < B[1] + 4) break; const n = B[1] + 4, m = B.slice(0, n); if (B[1] > 40 || m.reduce((x, y) => x ^ y, 0)) { B = B.slice(1); continue; } B = B.slice(n); this.heard(m); } // a message may come in pieces, or several at once
      }
    } catch (e) { if (run === this.run) { trace.err('ANT+ stick', e); this.lost(); } }
  }
  heard(m) {
    const id = m[2], b = m.slice(3, -1);
    if (id === M.up) this.hit('up'); else if (id === M.id) this.hit('id', b);
    else if (id === M.event) { if (b[1] !== 1) this.hit('set' + b[1], b[2]); else if (b[2] === TAKEN || b[2] === FAILED) this.hit('sent', b[2] === TAKEN); else if (b[2] === LOST && this.up) this.lost(); }
    else if ((id === M.data || id === M.ack) && b.length >= 9 && b[0] === CH) { this.hit('data'); if (b[1] === 0x50) this.hit('maker', b.slice(1)); this.in.oncharacteristicvaluechanged?.({ target: { value: new DataView(Uint8Array.from(m).buffer) } }); }
  }
  // ---- to the trainer: each message is sent again until it says it has it ----
  send(page) {
    const r = this.q.then(async () => { for (let i = 0; i < 4; i++) { if (!this.up) throw new Error('closed'); const ok = this.wait('sent', 600); ok.catch(() => { }); await this.tell(M.ack, [CH, ...page]); if (await ok.catch(() => false)) return; } throw new Error('the trainer did not take it'); }); this.q = r.catch(() => { }); return r;
  }
  want(page) { return this.send([0x46, 255, 255, 255, 255, 0x80, page, 1]); } // ask for a page
  async write(f) { const p = [...f].slice(4, 12), t = performance.now(); await this.send(p); if (p[0] === 0x33 && !(t - this.askedAt < 8000)) { this.askedAt = t; this.want(0x47).catch(() => { }); } } // now and then: what did it do with the slope?
  lost() { this.close(this.run).then(() => this.ongattserverdisconnected?.()); }
  async close(run) { // run: only if it is still this attempt
    if (run && run !== this.run) return; const u = this.usb, was = this.up; this.run = null; this.up = false; this.askedAt = NaN; for (const w of this.got.values()) w.stop(); this.got.clear(); if (!u.opened) return;
    try { if (was) await Promise.race([this.tell(M.close, [CH]), sleep(300)]); } catch { } try { await u.close(); } catch { }
  }
}
