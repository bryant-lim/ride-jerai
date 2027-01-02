// The ride, noted once a second and kept in this browser while you ride, then written as a FIT file for Strava, Garmin Connect and others.
// The file says "virtual ride": the track lies on the real road, and trainer times must not land on the real road's leaderboards.
import { POWER, zoneOf } from './util.js';
const LIST = 'ridejerai.rides', DATA = 'ridejerai.ride.', DIARY = 'ridejerai.days', DAYS = 500, KEEP = 5, SHORTEST = 30, SAVE = 10; // lines in the diary, rides kept whole, seconds a ride must last, seconds between saves
const COLS = 6, GAP = 3; // time, distance along the road, speed, watts, cadence, heart rate (-1 for none). A longer silence than GAP seconds is a pause

const b64 = a => { const b = new Uint8Array(a.buffer), p = []; for (let i = 0; i < b.length; i += 8190) p.push(btoa(String.fromCharCode(...b.subarray(i, i + 8190)))); return p.join(''); };
const un64 = s => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < b.length; i++) b[i] = t.charCodeAt(i); return new Float32Array(b.buffer); };

export const rides = () => { try { return JSON.parse(localStorage.getItem(LIST)) || []; } catch { return []; } };
// the diary: one short line for each ride, long after the ride itself has made way for a newer one
const line = ({ id, stage, route, t, m, w, done }) => ({ id, stage, route, t, m, w, done });
export const diary = () => { let l = []; try { l = JSON.parse(localStorage.getItem(DIARY)) || []; } catch { } const r = rides(), ids = new Set(r.map(x => x.id)); return [...r.map(line), ...l.filter(x => !ids.has(x.id))].sort((a, b) => b.id - a.id).slice(0, DAYS); };
const note = l => { try { localStorage.setItem(DIARY, JSON.stringify(l)); } catch { } };
const setRides = l => { const was = diary(); localStorage.setItem(LIST, JSON.stringify(l)); const ids = new Set(l.map(x => x.id)); note([...l.map(line), ...was.filter(x => !ids.has(x.id))].sort((a, b) => b.id - a.id).slice(0, DAYS)); };
export const rideRaw = id => { try { return localStorage.getItem(DATA + id); } catch { return null; } }; // as kept
export const rowsOf = s => { try { const a = un64(s); return a.length && a.length % COLS === 0 ? a : null; } catch { return null; } };
export const rideRows = id => { const s = rideRaw(id); return s ? rowsOf(s) : null; };
export function dropRide(id) { try { setRides(rides().filter(r => r.id !== id)); localStorage.removeItem(DATA + id); note(diary().filter(r => r.id !== id)); } catch { } }
export function noteRide(id, o) { try { setRides(rides().map(r => r.id === id ? { ...r, ...o } : r)); } catch { } }
export const markSaved = id => noteRide(id, { saved: true });

export class RideLog {
  constructor(stage, route = 'jerai') { this.stage = stage; this.route = route; this.a = []; this.at = 0; this.W = this.H = 0; this.done = false; this.failed = false; this.kept = 0; }
  get info() { return { id: String(this.at), stage: this.stage, route: this.route }; }
  get rows() { return new Float32Array(this.a); }
  get n() { return this.a.length / COLS; }
  // called every frame while the clock runs
  tick(dt, v, w, rpm, bpm) {
    this.W += w * dt; this.H += dt; const now = Math.floor(Date.now() / 1000); if (!this.at) this.at = now; const t = now - this.at; if (this.a.length && t <= this.a[this.a.length - COLS]) return;
    this.a.push(t, v.s, v.vx, this.H ? this.W / this.H : w, rpm ?? -1, bpm ?? -1); this.W = this.H = 0; if (t - this.kept >= SAVE) { this.kept = t; this.save(); }
  }
  finish(v) { this.done = true; if (this.a.length) this.a[this.a.length - COLS + 1] = v.s; this.save(); }
  save() { // false if the browser had no room
    if (this.n < SHORTEST) return false; const a = this.a, id = String(this.at); let w = 0, m = 0, far = 0; for (let k = 0; k < a.length; k += COLS) { w += a[k + 3]; if (k) { m += span(a[k] - a[k - COLS]); far += Math.abs(a[k + 1] - a[k + 1 - COLS]); } }
    const old = rides(), me = { ...old.find(r => r.id === id), id, stage: this.stage, route: this.route, t: m, m: Math.round(far), w: Math.round(w / this.n), done: this.done }; const l = [me, ...old.filter(r => r.id !== id)], gone = [];
    const drop = k => { gone.push(l[k].id); l.splice(k, 1); }, free = () => { for (const g of gone.splice(0)) localStorage.removeItem(DATA + g); }, data = b64(new Float32Array(a));
    while (l.length > KEEP) { const k = l.findLastIndex(r => r.saved); drop(k < 1 ? l.length - 1 : k); } // rides already saved as a file go first
    try {
      try { localStorage.setItem(DATA + id, data); } catch { for (let k = l.length - 1; k > 0; k--) if (l[k].saved) drop(k); if (localStorage.getItem(DATA + id) == null) setRides(l.filter(r => r !== me)); else setRides(l); free(); localStorage.setItem(DATA + id, data); } // no room: only rides already saved as a file make way
      setRides(l); free(); this.failed = false; return true;
    } catch (e) { console.warn('ride not kept', e); this.failed = true; return false; }
  }
}
const span = d => d > GAP ? 0 : d;
// seconds in each power zone and their share in whole per cent, which add up to 100. null: nothing to share out
export function zoneTimes(a, ftp) {
  const t = POWER.map(() => 0); if (!ftp) return null; for (let k = 0; k < a.length; k += COLS) t[zoneOf(a[k + 3], ftp) - 1] += k ? span(a[k] - a[k - COLS]) : 1;
  const all = t.reduce((x, y) => x + y, 0); if (!all) return null; const f = t.map(x => x / all * 100), p = f.map(Math.floor), by = f.map((x, i) => [x - p[i], i]).sort((x, y) => y[0] - x[0]); for (let n = 100 - p.reduce((x, y) => x + y, 0), i = 0; n > 0; n--, i++) p[by[i][1]]++; return t.map((x, i) => ({ t: x, p: p[i] }));
}

// ---- FIT ----
const EPOCH = 631065600, SEMI = 2 ** 31 / 180, M = 111320; // FIT counts from the end of 1989; positions are in half-turns / 2^31; metres per degree, as the road was made
const T = { u8: [0x02, 1, 'setUint8', 0xff], en: [0x00, 1, 'setUint8', 0xff], u16: [0x84, 2, 'setUint16', 0xffff], s16: [0x83, 2, 'setInt16', 0x7fff], u32: [0x86, 4, 'setUint32', 0xffffffff], s32: [0x85, 4, 'setInt32', 0x7fffffff], z32: [0x8c, 4, 'setUint32', 0] };
const CRC = [0, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400];
const crc = b => { let c = 0; for (const x of b) for (const n of [x & 15, x >> 4]) c = c >> 4 & 0xfff ^ CRC[c & 15] ^ CRC[n]; return c; };
// message kinds: [global number, [field number, type, scale, offset]...]
const K = {
  file: [0, [0, 'en'], [1, 'u16'], [2, 'u16'], [3, 'z32'], [4, 'u32']],
  event: [21, [253, 'u32'], [0, 'en'], [1, 'en']],
  record: [20, [253, 'u32'], [0, 's32'], [1, 's32'], [2, 'u16', 5, 500], [5, 'u32', 100], [6, 'u16', 1000], [7, 'u16'], [4, 'u8'], [9, 's16', 100], [3, 'u8']],
  lap: [19, [253, 'u32'], [2, 'u32'], [7, 'u32', 1000], [8, 'u32', 1000], [9, 'u32', 100], [21, 'u16'], [13, 'u16', 1000], [14, 'u16', 1000], [19, 'u16'], [20, 'u16'], [17, 'u8'], [15, 'u8'], [16, 'u8'], [41, 'u32'], [11, 'u16'], [0, 'en'], [1, 'en'], [25, 'en'], [39, 'en']],
  session: [18, [253, 'u32'], [2, 'u32'], [7, 'u32', 1000], [8, 'u32', 1000], [9, 'u32', 100], [22, 'u16'], [14, 'u16', 1000], [15, 'u16', 1000], [20, 'u16'], [21, 'u16'], [18, 'u8'], [16, 'u8'], [17, 'u8'], [48, 'u32'], [11, 'u16'], [0, 'en'], [1, 'en'], [5, 'en'], [6, 'en'], [25, 'u16'], [26, 'u16']],
  activity: [34, [253, 'u32'], [0, 'u32', 1000], [1, 'u16'], [2, 'en'], [3, 'en'], [4, 'en'], [5, 'u32']],
};
const CYCLING = 2, VIRTUAL = 58, TIMER = 0, START = 0, STOP = 4, OWN = 255; // OWN: the maker's number set aside for software without one

export const kcal = J => J / 4184 / .24; // joules at the pedals to kilocalories burnt: the body turns about 24% of its energy into work
export function fitFile(a, at, road, lat0, lon0) {
  const out = [], kinds = Object.keys(K), put = (type, v) => { const [, size, set, none] = T[type], d = new DataView(new ArrayBuffer(size)); d[set](0, v == null ? none : v, true); for (let i = 0; i < size; i++) out.push(d.getUint8(i)); };
  const seen = new Set(), say = (kind, ...v) => {
    const l = kinds.indexOf(kind), [num, ...F] = K[kind]; if (!seen.has(l)) { seen.add(l); out.push(0x40 | l, 0, 0, num & 255, num >> 8, F.length); for (const [f, t] of F) out.push(f, T[t][1], T[t][0]); }
    out.push(l); F.forEach(([, t, k = 1, o = 0], i) => put(t, v[i] == null ? null : Math.round((v[i] + o) * k)));
  };
  const n = a.length / COLS, t0 = at - EPOCH, col = (i, c) => a[i * COLS + c], k = Math.cos(lat0 * Math.PI / 180), p = {}, end = t0 + col(n - 1, 0), away = i => { for (; i < n; i++) if (col(i, 1) !== col(i - 1, 1)) return Math.sign(col(i, 1) - col(i - 1, 1)); return 1; }; let dir = n > 1 ? away(1) : 1, far = 0, h = 0, hm = 0, hn = 0, up = 0, w = 0, wm = 0, vm = 0, c = 0, cn = 0, y0 = null, run = 0, J = 0;
  say('file', 4, OWN, 1, at >>> 0, t0); say('event', t0, TIMER, START);
  for (let i = 0; i < n; i++) {
    const [t, s, v, W, C, H] = [0, 1, 2, 3, 4, 5].map(x => col(i, x)), d = i ? t - col(i - 1, 0) : 0; if (d > GAP) { say('event', t0 + col(i - 1, 0), TIMER, STOP); say('event', t0 + t, TIMER, START); } else { run += d; J += W * d; }
    if (i && s !== col(i - 1, 1)) { dir = Math.sign(s - col(i - 1, 1)); far += Math.abs(s - col(i - 1, 1)); } if (H > 0) { h += H; hn++; hm = Math.max(hm, H); }
    road.at(s, p); if (y0 != null && p.y > y0) up += p.y - y0; y0 = p.y; w += W; wm = Math.max(wm, W); vm = Math.max(vm, v); if (C > 0) { c += C; cn++; } const x = p.x + p.tz * 2 * dir, z = p.z - p.tx * 2 * dir; // the rider keeps two metres left of the centre line
    say('record', t0 + t, (lat0 - z / (road.mlat || M)) * SEMI, (lon0 + x / (M * k)) * SEMI, p.y, far, v, W, C < 0 ? null : Math.min(254, C), p.g * dir * 100, H < 0 ? null : H);
  }
  say('event', end, TIMER, STOP); const all = [end, t0, end - t0, run, far, up, run ? far / run : 0, vm, w / n, wm, cn ? c / cn : null, hn ? h / hn : null, hn ? hm : null, J, kcal(J)];
  say('lap', ...all, 9, 1, CYCLING, VIRTUAL); say('session', ...all, 8, 1, CYCLING, VIRTUAL, 0, 1); say('activity', end, run, 1, 0, 26, 1, end - new Date(at * 1000).getTimezoneOffset() * 60);
  const f = new Uint8Array(14 + out.length + 2), d = new DataView(f.buffer); f[0] = 14; f[1] = 0x20; d.setUint16(2, 2100, true); d.setUint32(4, out.length, true); f.set([46, 70, 73, 84], 8); d.setUint16(12, crc(f.subarray(0, 12)), true); f.set(out, 14); d.setUint16(14 + out.length, crc(f.subarray(0, 14 + out.length)), true); return f;
}
export const rideName = r => { const d = new Date(r.id * 1000), z = n => String(n).padStart(2, '0'); return `kayuh-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}.fit`; };
