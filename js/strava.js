// Sends finished rides to Strava through the small server in worker/. Without that server the game simply has no Strava button.
import { rides, noteRide } from './log.js';
const wait = ms => new Promise(r => setTimeout(r, ms)), LINK = 2 * 86400 /* seconds a ride's number is kept: Strava wants a deleted activity gone within 48 hours, and nothing held over 7 days */, PAUSE = [4, 6, 10, 15, 25, 40, 60]; // seconds between asking whether Strava has read a ride. After that it is asked on the next visit
const why = w => w === 'ok' ? '' : ['denied', 'scope', 'limit'].includes(w) ? w : 'error';
export class Strava {
  constructor(o) { this.o = o; this.st = 'none'; this.note = ''; this.now = new Map(); addEventListener('online', () => this.sweep()); try { new BroadcastChannel('kayuh-strava').onmessage = e => this.back(String(e.data)); } catch { } document.addEventListener('visibilitychange', () => { if (!document.hidden && this.note === 'wait') this.look(); }); }
  async ask(path, o) { const r = await fetch('/strava/' + path, { cache: 'no-store', credentials: 'same-origin', ...o }), b = (r.headers.get('Content-Type') || '').includes('json') ? await r.json() : null; if (r.status === 401 && b) { this.st = 'off'; this.note = 'again'; this.forget(); } return { ok: r.ok && !!b, status: r.status, b: b || {} }; }
  forget(t = Infinity) { for (const r of rides()) if (+r.sent && r.id < t) noteRide(r.id, { sent: 0, up: undefined }); } // keeps that a ride was sent, not its number on Strava: all of them once the rider leaves, else those of rides older than t
  async init() {
    this.forget(Date.now() / 1000 - LINK);
    const q = new URLSearchParams(location.search), back = q.get('strava'); if (back) { q.delete('strava'); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '') + location.hash); this.note = why(back); }
    return this.look();
  }
  back(w) { this.note = why(w); return this.look(); } // the sign-in tab is done
  async look() {
    try { const r = await this.ask('me'); if (r.ok && r.b.ready) { this.st = r.b.on ? 'on' : 'off'; if (r.b.on) this.note = ''; } } catch { } this.o.change(); if (this.st === 'on' && this.after) { this.queue(this.after); this.after = null; } this.sweep();
  }
  connect(id) { // in a tab of its own: leaving this page would drop the trainer and the ride. id: a ride to send once connected
    this.after = id || null; if (!window.open('strava.html', 'kayuh-strava')) { location.href = '/strava/login'; return; } this.note = 'wait'; this.o.change();
  }
  async disconnect() { // says so at once, then how it went
    if (this.busy) return; this.busy = true; this.note = ''; this.o.change(); let ok = false; try { ok = (await this.ask('logout', { method: 'POST', signal: AbortSignal.timeout(15000) })).ok; } catch { }
    this.busy = false; if (ok || this.st === 'off') { this.forget(); this.st = 'off'; this.note = 'bye'; } else this.note = 'stuck'; this.o.change();
  }
  state(r) { return r.sent != null ? 'sent' : this.now.get(r.id) || ''; }
  queue(id) { noteRide(id, { q: 1 }); return this.send(id); }
  sweep() { this.forget(Date.now() / 1000 - LINK); if (this.st === 'on') for (const r of rides()) if (r.q && r.sent == null) this.send(r.id); } // rides that could not go before
  async send(id) {
    if (this.st !== 'on' || this.now.get(id) === 'sending') return; const ride = rides().find(r => r.id === id); if (!ride || ride.sent != null) return; const say = s => { this.now.set(id, s); this.o.change(); }; say('sending');
    try {
      let up = ride.up, b; if (!up) { const f = await this.o.file(ride); if (!f) return say('refused'); const r = await this.ask('upload?' + new URLSearchParams({ ride: id, name: f.name }), { method: 'POST', body: f.bytes }); if (!r.ok) return say(r.b.error === 'limit' ? 'limit' : r.status === 400 ? 'refused' : 'later'); b = r.b; if (b.id && !b.error) noteRide(id, { up: up = b.id }); }
      for (let i = 0; !b?.activity && !b?.error;) { if (i >= PAUSE.length) return say('later'); await wait(b ? PAUSE[i++] * 1000 : 0); const r = await this.ask('upload/' + up); if (!r.ok) return say('later'); b = r.b; }
      if (b.activity) { this.now.delete(id); noteRide(id, { sent: b.activity, q: 0, saved: true }); this.o.change(); } else { noteRide(id, { up: undefined, q: 0 }); say('refused'); }
    } catch (e) { console.warn('strava', e); say('later'); }
  }
}
