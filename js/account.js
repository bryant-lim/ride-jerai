// Optional sign-in with Google. A signed-in rider's settings, best times and rides are also kept online (worker/account), so they
// follow the rider to another device. Guests, and a site without that server, keep everything in this browser as before.
import { GEAR, hex } from './colours.js';
import { rides, rideRaw, noteRide } from './log.js';
import { madeUp } from './names.js';
const KEY = 'kayuh.account', MINE = ['nick', 'kg', 'bkg', 'ftp', 'color', ...GEAR.map(g => g[0]), 'metal', 'finish', 'feel', 'cd', 'coach', 'music', 'fx', 'vol', 'mph', 'gold', 'told'], BEST = ['best', 'segs']; // settings that belong to the rider, not to the device
const wait = ms => new Promise(r => setTimeout(r, ms)), mark = r => [r.t, r.done ? 1 : 0, r.sent ?? ''].join(), time = v => typeof v === 'number' ? v : v?.t;
const plain = o => o && typeof o === 'object' && !Array.isArray(o);
export class Account {
  constructor(app) { this.app = app; this.st = 'none'; this.name = this.id = this.note = ''; this.list = []; this.early = null; this.left = 0; this.passes = new Map(); this.mem = {}; try { this.mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } addEventListener('online', () => this.sync()); document.addEventListener('visibilitychange', () => { if (!document.hidden && this.st === 'on' && Date.now() - this.seen > 60000) this.sync(); }); this.ready = Promise.race([this.look(), wait(6000)]); }
  keep(o) { try { Object.assign(this.mem, JSON.parse(localStorage.getItem(KEY))); } catch { } /* another tab may have written since */ Object.assign(this.mem, o); try { localStorage.setItem(KEY, JSON.stringify(this.mem)); } catch { } }
  async ask(path, o = {}) {
    const r = await fetch('/account/' + path, { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(30000), ...o, ...(o.json ? { body: JSON.stringify(o.json), headers: { 'Content-Type': 'application/json' } } : {}) }), b = (r.headers.get('Content-Type') || '').includes('json') ? await r.json() : null;
    if (r.status === 401 && b?.error === 'sign in') { this.st = 'off'; this.note = 'again'; this.list = []; this.nonce = ''; } return { ok: r.ok && !!b, status: r.status, b: b || {} };
  }
  async look() { try { const r = await this.ask('me'); if (r.ok && r.b.ready) { this.client = r.b.client; this.nonce = r.b.nonce; this.st = r.b.on ? 'on' : 'off'; this.name = r.b.name || ''; this.id = r.b.id || ''; this.owner = !!r.b.owner; this.left = r.b.left || 0; this.badge(r.b.early); } } catch { } this.changed(); this.sync(); /* what other devices added since */ }
  changed() { const A = this.app, k = `${this.early?.no || 0} ${this.st}`; if (k !== this.was) { this.was = k; if (A.bike) A.plate(); A.tellRoom?.(); } A.ui?.account(); A.ui?.cheer(); }
  // ---- early adopters: the first riders to sign in and ride. The server gives the numbers ----
  badge(e) { this.early = e && e.no > 0 && e.at > 0 ? { no: Math.round(e.no), at: +e.at } : null; }
  get gold() { return this.st === 'on' && this.early && this.app.ui.s.gold ? this.early.no : 0; } // the number on our jersey, 0: another jersey
  // our proof for the others in a room, and whether theirs is real: '' and 0 until the server has answered
  once(key, path, get) { const P = this.passes; if (P.has(key)) return P.get(key); P.set(key, get({})); this.ask(path).then(r => { if (!r.ok && r.status !== 404) throw 0; P.set(key, get(r.b)); this.app.tellRoom(); this.app.dressed(); }).catch(() => setTimeout(() => P.delete(key), 20000)); return P.get(key); }
  pass(room) { return this.gold && room ? this.once(`${this.early.no} ${room}`, 'pass?room=' + room, b => String(b.pass || '')) : ''; }
  proof(room, pass) { return pass && room && this.st !== 'none' ? this.once(`${pass} ${room}`, `proof?room=${room}&pass=${pass}`, b => b.no > 0 ? Math.round(b.no) : 0) : 0; }
  // Google draws its own button; its window opens beside this page, so the trainer stays connected
  async button(el) {
    if (!el || this.st !== 'off') return; try {
      if (!this.nonce) { const r = await this.ask('me'); if (!r.ok) throw 0; this.client = r.b.client; this.nonce = r.b.nonce; }
      await (this.lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = () => { this.lib = null; s.remove(); no(); }; document.head.append(s); })); if (!el.isConnected || this.st !== 'off') return; const G = google.accounts.id;
      if (this.made !== this.nonce) { G.initialize({ client_id: this.client, nonce: this.nonce, callback: r => this.login(r.credential), ux_mode: 'popup' }); this.made = this.nonce; }
      G.renderButton(el, { type: 'standard', theme: document.documentElement.classList.contains('dark') ? 'filled_black' : 'outline', size: 'medium' /* a large one shows the name and email of whoever uses this browser, as if still signed in here */, text: 'continue_with', shape: 'rectangular', logo_alignment: 'center', width: Math.min(400, Math.max(200, Math.floor(el.clientWidth))), locale: this.app.ui.s.lang === 'ms' ? 'ms' : 'en' });
    } catch { if (el.isConnected) el.innerHTML = `<p class="note" role="status">${this.app.ui.say('Google sign-in did not load. Check your connection. You can ride without it.')}</p>`; }
  }
  async login(credential) {
    if (this.busy) return; this.busy = 'in'; this.note = ''; this.changed(); let r; try { r = await this.ask('login', { method: 'POST', json: { credential } }); } catch { }
    this.busy = ''; this.nonce = ''; if (!r?.ok) { this.note = 'failed'; this.changed(); return; } this.st = 'on'; this.id = r.b.id; this.name = r.b.name; this.seen = 0; try { const m = await this.ask('me'); if (m.ok) { this.left = m.b.left || 0; this.owner = !!m.b.owner; this.badge(m.b.early); } } catch { } this.changed(); await this.sync();
  }
  async logout(erase) { // the copy in this browser stays either way
    if (this.busy) return; this.busy = erase ? 'erase' : 'out'; this.note = ''; this.changed(); let ok = false; try { await this.going; ok = (await this.ask(erase ? 'erase' : 'logout', { method: 'POST' })).ok; } catch { }
    this.busy = ''; if (ok) { try { window.google?.accounts.id.disableAutoSelect?.(); } catch { } this.st = 'off'; this.name = this.id = this.nonce = ''; this.list = []; this.early = null; this.note = erase ? 'erased' : 'bye'; if (erase) this.keep({ user: '', at: 0, was: '', gone: [] }); if (erase) for (const x of rides()) noteRide(x.id, { cloud: undefined, by: undefined }); } else if (this.st === 'on') this.note = 'stuck'; this.changed();
  }
  // ---- keeping both sides the same ----
  mine() { const S = { ...this.app.ui.s, ...this.app.ui.own }, o = {}; for (const k of [...MINE, ...BEST]) o[k] = S[k]; return o; }
  touch() { // called on every save: a real change is sent a moment later
    if (this.st !== 'on' || this.mixing || this.mem.user !== this.id) return; const j = JSON.stringify(this.mine()); if (j === this.mem.was) return; this.keep({ was: j, at: Date.now(), due: true }); clearTimeout(this.tm); this.tm = setTimeout(() => this.push(), 2500);
  }
  async push() { if (this.st !== 'on' || !this.mem.due) return; const at = this.mem.at; try { const r = await this.ask('prefs', { method: 'PUT', keepalive: true, json: { prefs: this.mine(), at } }); if (r.ok && this.mem.at === at) this.keep({ due: false }); } catch { } }
  sync() { if (this.st !== 'on') return; if (this.going) { this.more = true; return this.going; } return this.going = this.run().catch(e => console.warn('account', e)).finally(() => { this.going = null; this.changed(); if (this.more) { this.more = false; this.sync(); } }); }
  async run() {
    for (const id of [...this.mem.gone || []]) { const r = await this.ask('ride/' + id, { method: 'DELETE' }); if (r.ok) this.keep({ gone: this.mem.gone.filter(x => x !== id) }); }
    const id = this.id, r = await this.ask('data'); if (!r.ok || this.id !== id) return; this.seen = Date.now(); const gone = new Set(this.mem.gone || []), there = r.b.rides.filter(x => !gone.has(x.id)), S = this.app.ui.s, P = plain(r.b.prefs) ? r.b.prefs : null, known = this.mem.user === id, other = !!this.mem.user && !known; this.list = there;
    this.mixing = true; try {
      if (P && (!known || r.b.at > (this.mem.at || 0))) for (const k of MINE) if (typeof P[k] === typeof S[k] && (typeof P[k] !== 'number' || Number.isFinite(P[k])) && (k !== 'color' || hex(P[k])) && (!GEAR.some(g => g[0] === k) || !P[k] || hex(P[k]))) S[k] = typeof P[k] === 'string' ? P[k].slice(0, 16) : P[k];
      if (other) { for (const k of BEST) S[k] = {}; if (!P) S.nick = ''; } // another rider's times and name stay theirs
      if (P) for (const k of BEST) if (plain(P[k])) for (const [n, v] of Object.entries(P[k])) if (!(k === 'segs' && /^\d+$/.test(n)) && time(v) > 0 && !(time(S[k][n]) <= time(v)) && Object.keys(S[k]).length < 2000) S[k][n] = v; // the faster of the two
      if ((!S.nick || madeUp(S.nick)) && this.name) S.nick = this.name.replace(/[^\p{L}\p{N} _.\-]/gu, '').slice(0, 16).trim() || S.nick;
      this.app.ui.save(); const j = JSON.stringify(this.mine()), same = P && [...MINE, ...BEST].every(k => JSON.stringify(P[k]) === JSON.stringify(S[k])); this.keep({ user: id, was: j, at: same ? r.b.at : Math.max(Date.now(), r.b.at + 1), due: !same });
    } finally { this.mixing = false; } this.app.ui.mixed(); await this.push();
    const on = new Map(there.map(x => [x.id, x])), live = this.app.log && !this.app.log.done ? this.app.log.info.id : '';
    for (const x of rides()) { const far = on.get(x.id); if (x.id === live || x.by && x.by !== id || far && far.t > x.t || x.cloud && !far || x.cloud === mark(x)) /* gone online: deleted on another device, so not sent up again */ continue; const data = rideRaw(x.id); if (!data) continue; const { cloud, by, q, up, saved, ...info } = x, r = await this.ask('ride/' + x.id, { method: 'PUT', json: { info: info.sent == null ? info : { ...info, sent: 0 }, data } }); if (!r.ok) { if (r.status === 400) noteRide(x.id, { cloud: mark(x), by: id }); if (this.st !== 'on') return; continue; } noteRide(x.id, { cloud: mark(x), by: id }); if (r.b.early && !this.early) { this.badge(r.b.early); this.left = Math.max(0, this.left - 1); } this.list = [{ ...info }, ...this.list.filter(y => y.id !== x.id)].sort((a, b) => b.id - a.id); }
  }
  drop(id) { if (this.st !== 'on') return; this.list = this.list.filter(x => x.id !== id); this.keep({ gone: [...new Set([...this.mem.gone || [], id])].slice(-200) }); this.sync(); }
  async raw(id) { const r = await this.ask('ride/' + id); return r.ok ? r.b.data : null; }
}
