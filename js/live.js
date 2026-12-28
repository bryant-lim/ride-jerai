// Tells worker/live that someone is here, riding or hosting, so the maker knows how much Kayuh is used. It sends no name and no ID:
// the server only adds up. Nothing in the game waits for this, and it runs only on the real address.
import { RT } from './routes.js';
const get = k => { try { return localStorage.getItem(k); } catch { return '1'; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
const tab = (k, v) => { try { return v === undefined ? sessionStorage.getItem(k) : sessionStorage.setItem(k, v); } catch { return null; } };
export class Live {
  constructor(app) {
    const t = location.hostname === 'localhost' && new URLSearchParams(location.search).get('live'); this.url = location.hostname === 'kayuh.aidaya.my' ? 'wss://kayuh.aidaya.my/live' : t ? `ws://localhost:${+t}/live` : '';
    this.app = app; if (!this.url || get('kayuh.nocount') === '1') return; this.m = 0; this.fresh = true; this.on = false; this.race = 0; this.idle = 0; this.next = 0; this.tries = 0; this.open(); setInterval(() => this.tick(), 5000); addEventListener('pagehide', () => this.ws?.close()); addEventListener('pageshow', e => { if (e.persisted) this.next = 0; });
  }
  open() {
    let w; this.next = Infinity; try { w = this.ws = new WebSocket(this.url); } catch { return; }
    w.onopen = () => { this.tries = 0; this.ping = Date.now(); const d = new Date().toDateString(), again = tab('kayuh.here') === '1'; this.say({ k: 'hi', again, day: !again && get('kayuh.day') !== d, first: !again && !get('kayuh.day') }); tab('kayuh.here', '1'); put('kayuh.day', d); this.on = false; };
    w.onclose = () => { if (this.ws === w) { this.ws = null; this.next = Date.now() + Math.min(600, 10 * 2 ** this.tries++) * 1000; } };
  }
  say(o) { if (this.ws?.readyState === 1) { this.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); return true; } }
  tick() {
    const A = this.app, now = Date.now(), go = A.state === 'drive' && (A.phase === 'race' || A.phase === 'free') && !A.paused, m = A.rider?.m || 0; if (A.state === 'drive') { if (m < this.m) this.fresh = true; this.m = m; } // metres start at 0 again: another ride
    this.idle = document.hidden && !go ? this.idle + 1 : 0; if (this.idle > 24) { if (this.ws) { const w = this.ws; this.ws = null; w.close(); this.next = 0; } return; } // a forgotten tab is not a visitor
    if (!this.ws && now >= this.next) return this.open(); if (this.ws?.readyState !== 1) return; if (now - this.ping > 44000) { this.ping = now; this.say('ping'); }
    if (go && !this.on && m > 100) { const t = A.source.st === 'on'; this.on = this.say({ k: 'ride', r: RT.id, t, again: !this.fresh, since: Math.round(A.clk || 0), first: t && !get('kayuh.rode') }); this.fresh = false; if (t) put('kayuh.rode', '1'); } else if (!go && this.on) { this.say({ k: 'stop' }); this.on = false; }
    const r = A.room; if (r?.host && r.code && tab('kayuh.room') !== r.code) { this.say({ k: 'room' }); tab('kayuh.room', r.code); this.race = 0; }
    if (go && r?.host && A.grp != null && r.race.n !== this.race) { this.race = r.race.n; this.say({ k: 'group', n: r.players.length }); }
  }
}
