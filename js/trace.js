// A technical log of the trainer's connection: what it offers, what it was told and what it answered. It is there to find out why one
// model or another does not follow the hills. js/live.js sends it on, unless the rider turned it off. This file only takes notes: it never
// talks to the trainer, so it cannot change how one behaves. Left out: the trainer's name (it may be a person's) and serial number, and the rider's weight and heart rate.
const CODES = ['no answer', 'ok', 'not supported', 'bad value', 'refused', 'no control'], FULL = 20000; // characters that may wait to be sent
const hex = b => b.toString(16).padStart(2, '0');
export function shown(v) { // the bytes of a message, with the private ones as ..
  const b = Array.from(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)), h = b.map(hex); if (b.length < 13 || b[0] !== 0xa4) return h; // from here on: ANT+ FE-C, a page of 8 bytes from 4 on
  const hide = { 0x10: [6] /* heart rate */, 0x51: [4, 5, 6, 7] /* serial number */, 0x37: [1, 2, 4, 5] /* weights */, 0x47: b[5] === 0x37 ? [4, 5, 6, 7] : [] }[b[4]] || []; for (const i of hide) h[4 + i] = '..';
  if (hide.length) h[12] = b.slice(0, 12).reduce((x, y) => x ^ y, 0) === b[12] ? 'ok' : 'bad'; return h; // the checksum would give a hidden byte away
}
function bike(v, h) { // standard bike data: the heart rate comes after the watts, so nothing from there on is noted when it is in it
  const f = v.getUint16(0, true); if (!(f & 0x200)) return h; return [...h.slice(0, 2 + (f & 1 ? 0 : 2) + (f & 2 ? 2 : 0) + (f & 4 ? 2 : 0) + (f & 8 ? 2 : 0) + (f & 16 ? 3 : 0) + (f & 32 ? 2 : 0) + (f & 64 ? 2 : 0)), '..'];
}
const calm = f => function (...a) { if (!this.on?.() || !this.cur) return; try { f.apply(this, a); } catch { } }; // a note that fails must never disturb the trainer
export const trace = {
  on: null, cur: null, out: [], hot: false, seen: new Map(), // on: set by js/live.js. out: logs with text still to be sent. hot: something worth sending soon
  start(name, how) {
    this.cur = null; if (!this.on?.()) return; const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(''); this.cur = { id, name, text: '', t0: performance.now(), last: '', again: 0 }; this.out.push(this.cur); if (this.out.length > 5) this.out.shift(); this.seen.clear(); this.add(how, true);
  },
  add: calm(function (s, hot) {
    const c = this.cur; if (hot) this.hot = true; if (s === c.last) { c.again++; return; } if (c.again) c.text += `  (${c.again} more like that)\n`; c.again = 0; c.last = s; if (c.text.length > FULL) return; if (!this.out.includes(c)) this.out.push(c);
    c.text += `${((performance.now() - c.t0) / 1000).toFixed(1).padStart(7)}  ${String(s).replace(/[^\x20-\x7e]/g, '?').slice(0, 300)}\n`;
  }),
  err: calm(function (what, e) { trace.add(`${what}: ${e?.name || 'Error'} ${String(e?.message || '').replace(/[A-Za-z0-9+/=]{20,}/g, '..')}`, true); }),
  // the first few of each kind, then one every 30 seconds
  rx: calm(function (what, v) {
    const b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength), fec = b[0] === 0xa4 && b.length > 7, k = what + (fec ? [b[4], ...b[4] === 0x47 ? [b[5], b[7]] : []] : what === 'control' ? [b[1], b[2]] : ''), t = performance.now(), o = this.seen.get(k) || { n: 0, t: 0 }; if (o.n > 3 && t - o.t < 30000) return; this.seen.set(k, { n: o.n + 1, t });
    trace.add(`< ${what}  ${(what === 'bike data' ? bike(v, shown(v)) : shown(v)).join(' ')}`);
  }),
  // the first 20 of each kind, every change of answer, then one every 10 seconds
  tx: calm(function (what, b, r, ms, T) {
    const k = '>' + what.split(' ')[0], t = performance.now(), o = this.seen.get(k) || { n: 0, t: 0 }; if (o.n > 19 && o.r === r && t - o.t < 10000) return; const turn = o.n && o.r !== r; this.seen.set(k, { n: o.n + 1, t, r });
    trace.add(`> ${what}  ${(b[0] === 0x43 && b.length === 7 ? shown(b).fill('..', 1, 3) /* the weight, as Wahoo takes it */ : shown(b)).join(' ')}  = ${CODES[r] || r} in ${Math.round(ms)} ms | ${Math.round(T.w)} W, ${T.rpm == null ? '-' : Math.round(T.rpm)} rpm, ${T.kmh.toFixed(1)} km/h`, turn);
  })
};
