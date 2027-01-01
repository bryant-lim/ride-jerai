// Tells worker/live that someone is here, riding or hosting, so the maker knows how much Kayuh is used. It sends no name and no ID:
// the server only adds up. It also passes on the technical log of the trainer (js/trace.js), unless the rider turned that off. Nothing in the game waits for this, and it runs only on the real address.
import { RT } from './routes.js';
import { trace } from './trace.js';
const get = k => { try { return localStorage.getItem(k); } catch { return '1'; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
const tab = (k, v) => { try { return v === undefined ? sessionStorage.getItem(k) : sessionStorage.setItem(k, v); } catch { return null; } };
// brand and model from a trainer's Bluetooth name. Only names on this list are passed on, without the serial number many carry; any other is 'Other'
const MODELS = [
  ['Magene', /^magene/i, /T\d{3}/i], ['Magene', /^T\d{3}\b/i, /T\d{3}/i], ['Wahoo', /^(wahoo )?kickr/i, /kickr( (core 2|core|snap|bike shift|bike pro|bike|move|rollr|run))?/i], ['Tacx', /^tacx/i, /(neo( (2t|3m|2))?|flux( (s|2))?|flow|vortex|bushido|genius|satori|boost)(?= smart| bike|\b)/i],
  ['Elite', /^dr$/i, /dr/i], ['Elite', /^(elite )?(direto|suito|justo|avanti|zumo|turno|tuo|rivo|rizer|drivo|rampa|novo|qubo|square)/i, /direto( (xr-t|xr|x))?|suito(-t)?|justo( 2)?|avanti|zumo|turno|tuo|rivo|rizer|drivo( ii)?|rampa|novo|qubo|square/i], ['Saris', /^(saris|cycleops|hammer|h3\b|m2\b)/i, /hammer|h3|m2|magnus/i], ['JetBlack', /^(jetblack|volt\b|victory\b|whisperdrive)/i, /volt( v2)?|victory|whisperdrive/i],
  ['Zwift', /^zwift/i, /hub( one)?|ride|cog/i], ['Thinkrider', /^think/i, /x\d( ?(pro|max))?|xx( ?pro)?|a1|power/i], ['Van Rysel', /^van ?rysel|^(d100|d500|d900)\b/i, /d\d{3}|ht/i], ['CYCPLUS', /^cycplus/i, /[tr]\d\b/i], ['Xplova', /^(xplova|noza)/i, /noza( s)?/i], ['Wattbike', /^wattbike/i, /atom|pro|proton/i], ['BKOOL', /^bkool/i], ['Kinetic', /^kinetic/i], ['Minoura', /^minoura/i], ['STAC', /^stac/i], ['iGPSPORT', /^igps/i], ['Stages', /^stages/i], ['Keiser', /^keiser|^m3i?\b/i], ['Echelon', /^echelon/i]];
export function model(name) { const s = String(name || '').replace(/[_\s]+/g, ' ').trim(), A = s.match(/^(\w+) trainer \(ANT\+\)$/); if (A || s === 'ANT+ trainer') return `${A ? A[1] : 'Other'} via ANT`; const M = MODELS.find(m => m[1].test(s)); if (!M) return 'Other'; const m = M[2] && s.match(M[2])?.[0].trim(); return `${M[0]} ${m ? m.toUpperCase() : 'other model'}`; }
export class Live {
  constructor(app) {
    const t = location.hostname === 'localhost' && new URLSearchParams(location.search).get('live'); this.url = location.hostname === 'kayuh.aidaya.my' ? 'wss://kayuh.aidaya.my/live' : t ? `ws://localhost:${+t}/live` : '';
    this.app = app; if (!this.url || get('kayuh.nocount') === '1') return; this.m = 0; this.fresh = true; this.on = false; this.race = 0; this.idle = 0; this.next = 0; this.tries = 0; this.news = []; this.told = new Set(); app.trainer.tell = r => { const n = model(app.trainer.name); if (!this.told.has(r + n)) { this.told.add(r + n); this.news.push({ k: 'trainer', n, r }); } }; /* once each while the page is open */ this.logged = 0; this.slope = ''; trace.on = () => app.ui.s.tlog !== false; this.open(); setInterval(() => this.tick(), 5000); addEventListener('pagehide', () => { this.logs(true); this.ws?.close(); }); addEventListener('pageshow', e => { if (e.persisted) this.next = 0; });
  }
  open() {
    let w; this.next = Infinity; try { w = this.ws = new WebSocket(this.url); } catch { return; }
    w.onopen = () => { this.tries = 0; this.ping = Date.now(); const d = new Date().toDateString(), again = tab('kayuh.here') === '1'; this.say({ k: 'hi', again, day: !again && get('kayuh.day') !== d, first: !again && !get('kayuh.day') }); tab('kayuh.here', '1'); put('kayuh.day', d); this.on = false; };
    w.onclose = () => { if (this.ws === w) { this.ws = null; this.next = Date.now() + Math.min(600, 10 * 2 ** this.tries++) * 1000; } };
  }
  say(o) { if (this.ws?.readyState === 1) { this.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); return true; } }
  logs(all) { // the trainer's log, in pieces: soon after something happened, otherwise every 20 seconds
    if (!trace.on()) { trace.out = []; trace.cur = null; return; } const now = Date.now(); if (!all && !trace.hot && now - this.logged < 20000) return; trace.hot = false; this.logged = now;
    for (const l of [...trace.out]) { while (l.text) { const t = l.text.slice(0, 2000); if (!this.say({ k: 'log', id: l.id, n: model(l.name), t })) return; l.text = l.text.slice(t.length); } if (l !== trace.cur) trace.out = trace.out.filter(x => x !== l); }
  }
  tick() {
    const A = this.app, now = Date.now(), go = A.state === 'drive' && (A.phase === 'race' || A.phase === 'free') && !A.paused, m = A.rider?.m || 0; if (A.state === 'drive') { if (m < this.m) this.fresh = true; this.m = m; } // metres start at 0 again: another ride
    this.idle = document.hidden && !go ? this.idle + 1 : 0; if (this.idle > 24) { if (this.ws) { const w = this.ws; this.ws = null; w.close(); this.next = 0; } return; } // a forgotten tab is not a visitor
    if (!this.ws && now >= this.next) return this.open(); if (this.ws?.readyState !== 1) return; while (this.news.length && this.say(this.news[0])) this.news.shift(); const f = trace.cur && trace.cur.id + A.ui.s.feel; if (f && f !== this.slope) { this.slope = f; trace.add(`Kayuh ${A.ui.version}, set to feel ${A.ui.s.feel}% of the slope`); } this.logs(); if (now - this.ping > 44000) { this.ping = now; this.say('ping'); }
    if (go && !this.on && m > 100) { const t = A.source.st === 'on'; this.on = this.say({ k: 'ride', r: RT.id, t, again: !this.fresh, since: Math.round(A.clk || 0), first: t && !get('kayuh.rode') }); this.fresh = false; trace.add('riding ' + RT.id); if (t) put('kayuh.rode', '1'); const T = A.trainer; if (T.st === 'on') T.tell(T.control && T.sent != null ? 'up' : 'flat'); /* does it take the slope of the road? */ } else if (!go && this.on) { this.say({ k: 'stop' }); this.on = false; trace.add('ride stopped or paused'); }
    const r = A.room; if (r?.host && r.code && tab('kayuh.room') !== r.code) { this.say({ k: 'room' }); tab('kayuh.room', r.code); this.race = 0; }
    if (go && r?.host && A.grp != null && r.race.n !== this.race) { this.race = r.race.n; this.say({ k: 'group', n: r.players.length }); }
  }
}
