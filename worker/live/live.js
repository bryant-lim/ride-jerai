// Counts for Kayuh: how many people are here and riding right now, and totals per day. Every open game holds one quiet
// connection to /live. Of visits only sums are kept: no names, no IDs, no addresses. The technical logs of trainers (js/trace.js)
// are kept for 30 days, with the model, the kind of device and the browser. All of it is read through worker/account, which shows it
// to the owner alone; nothing is ever sent back to visitors.
import { DurableObject } from 'cloudflare:workers';
const PING = 45, GONE = 150, MOST = 5000, LOGS = 200, LOG = 60000, KEEP = 30 * 864e5; // the newest logs, characters in each, how long; seconds between a game's pings; silent this long: gone; connections at once
const day = (t = Date.now()) => new Date(t + 288e5).toISOString().slice(0, 10); // Malaysian time
// what someone is using, from the browser's own description of itself
export function device(ua) {
  const app = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|xhs|TikTok|BytedanceWebview/i.test(ua), os = /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android phone' : 'Android tablet') : /CrOS/.test(ua) ? 'Chromebook' : /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Other';
  return [os, app ? 'Inside another app' : /Edg/.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Other'];
}
export default {
  async fetch(q, env) {
    const u = new URL(q.url); if (u.pathname === '/live/ant') return q.headers.get('Sec-Fetch-Site') === 'same-origin' && env.ANT_KEY ? new Response(env.ANT_KEY, { headers: { 'Cache-Control': 'no-store' } }) : new Response('Not found', { status: 404 }); // js/ant.js
    if (q.headers.get('Upgrade') !== 'websocket') return new Response('Not found', { status: 404 });
    if (q.headers.get('Origin') !== u.origin || /bot|crawl|spider|headless|preview/i.test(q.headers.get('User-Agent') || 'bot')) return new Response('No', { status: 403 });
    return env.LIVE.getByName('kayuh').fetch(q);
  }
};
export class Live extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.sql.exec('CREATE TABLE IF NOT EXISTS n (day TEXT, k TEXT, v INTEGER NOT NULL, PRIMARY KEY (day, k)) WITHOUT ROWID'); this.sql.exec('CREATE TABLE IF NOT EXISTS log (id TEXT PRIMARY KEY, at INTEGER NOT NULL, till INTEGER NOT NULL, model TEXT NOT NULL, dev TEXT NOT NULL, body TEXT NOT NULL)');
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // answered without waking this up
  }
  add(k, v = 1) { if (v > 0) this.sql.exec('INSERT INTO n VALUES (?, ?, ?) ON CONFLICT (day, k) DO UPDATE SET v = v + excluded.v', day(), k, Math.round(v)); }
  top(k, v) { this.sql.exec('INSERT INTO n VALUES (?, ?, ?) ON CONFLICT (day, k) DO UPDATE SET v = MAX(v, excluded.v)', day(), k, v); }
  heard(ws, a) { return Math.max(a.at, +this.ctx.getWebSocketAutoResponseTimestamp(ws) || 0); }
  here() { // everyone connected; those who went silent are let go
    const L = []; for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (!a || a.done) continue; if (Date.now() - this.heard(ws, a) > GONE * 1000) { this.bye(ws); try { ws.close(1001, 'silent'); } catch { } } else L.push(a); } return L;
  }
  fetch(q) {
    if (this.here().length >= MOST) return new Response('Full', { status: 503 }); const [a, b] = Object.values(new WebSocketPair()), ua = q.headers.get('User-Agent') || '', [d, w] = device(ua), v = ua.match(/(?:Edg|OPR|SamsungBrowser|CriOS|Chrome|FxiOS|Firefox|Version)\/(\d{1,4})/)?.[1] || '';
    this.ctx.acceptWebSocket(b); b.serializeAttachment({ at: Date.now(), d, w, v, l: 0, hi: 0, ride: 0, t: 0, n: 0 }); return new Response(null, { status: 101, webSocket: a });
  }
  webSocketMessage(ws, s) {
    let m; try { m = typeof s === 'string' && s.length < (s.startsWith('{"k":"log"') ? 5000 : 300) ? JSON.parse(s) : null; } catch { } const a = ws.deserializeAttachment(); if (!m || !a || a.done) return; if (m.k === 'log') { if (a.hi && ++a.l <= 1500) { this.log(m, a); ws.serializeAttachment(a); } return; } if (++a.n > 400) return; const now = Date.now(); // n: nobody has that much to say
    if (m.k === 'hi' && !a.hi) { a.hi = 1; if (!m.again) { this.add('visit'); this.add('d:' + a.d); this.add('b:' + a.w); if (m.day) this.add('person'); if (m.first) this.add('new'); } this.top('peak', this.here().length); }
    else if (m.k === 'ride' && a.hi && !a.ride) { // t: with a trainer or a power meter
      a.t = m.t ? 1 : 0; a.ride = now - (m.again ? 0 : Math.min(600, Math.max(0, +m.since || 0)) * 1000);
      if (!m.again) { this.add(a.t ? 'ride' : 'look'); if (a.t && m.first) this.add('rider'); if (a.t && /^[a-z]{2,16}$/.test(m.r || '')) this.add('r:' + m.r); }
    } else if (m.k === 'stop') this.stop(a, now);
    else if (m.k === 'room' && a.hi) this.add('room');
    else if (m.k === 'group' && a.hi && m.n >= 2) { this.add('group'); this.add('grouped', Math.min(6, Math.round(m.n))); }
    else if (m.k === 'trainer' && a.hi && ['on', 'no', 'up', 'flat'].includes(m.r) && /^[A-Za-z0-9 -]{2,30}$/.test(m.n || '')) this.add(`t:${m.r}:${this.sql.exec("SELECT COUNT(DISTINCT k) c FROM n WHERE k LIKE 't:%'").one().c < 300 ? m.n : 'Other'}`); // brand and model; connected, failed, takes the slope or not
    ws.serializeAttachment(a);
  }
  log(m, a) { // a piece of a trainer's log; the first one opens it
    if (!/^[a-z0-9]{12}$/.test(m.id || '') || typeof m.t !== 'string' || !m.t || !/^[A-Za-z0-9 -]{2,30}$/.test(m.n || '')) return; const now = Date.now(), t = m.t.replace(/[^\x20-\x7e\n]/g, '').slice(0, 2500), old = this.sql.exec('SELECT LENGTH(body) n FROM log WHERE id = ?', m.id).toArray()[0];
    if (old) { if (old.n < LOG) this.sql.exec('UPDATE log SET body = body || ?, till = ? WHERE id = ?', t, now, m.id); return; }
    this.sql.exec('INSERT INTO log VALUES (?, ?, ?, ?, ?, ?)', m.id, now, now, m.n, `${a.w}${a.v ? ' ' + a.v : ''}, ${a.d}`, t); this.old(now);
  }
  old(now) { this.sql.exec('DELETE FROM log WHERE at < ? OR id NOT IN (SELECT id FROM log ORDER BY at DESC LIMIT ?)', now - KEEP, LOGS); }
  logs() { this.old(Date.now()); return this.sql.exec('SELECT id, at, till, model, dev, LENGTH(body) size FROM log ORDER BY at DESC').toArray(); } // these two are for the owner's page
  oneLog(id) { return this.sql.exec('SELECT id, at, till, model, dev, body FROM log WHERE id = ?', id).toArray()[0] || null; }
  stop(a, t) { if (a.ride) { this.add(a.t ? 'secs' : 'looked', (t - a.ride) / 1000); a.ride = 0; } }
  bye(ws) { const a = ws.deserializeAttachment(); if (!a || a.done) return; const t = Math.min(Date.now(), this.heard(ws, a) + (PING + 15) * 1000); this.stop(a, t); if (a.hi) this.add('stay', (t - a.at) / 1000); a.done = 1; ws.serializeAttachment(a); }
  webSocketClose(ws) { this.bye(ws); }
  webSocketError(ws) { this.bye(ws); }
  stats() { // for the owner's page
    const L = this.here().filter(a => a.hi), t = Date.now(), rows = this.sql.exec('SELECT day, k, v FROM n').toArray(), now = { here: L.length, riding: L.filter(a => a.ride && a.t).length, looking: L.filter(a => a.ride && !a.t).length, devices: {} };
    for (const a of L) now.devices[a.d] = (now.devices[a.d] || 0) + 1; const D = {}; for (const r of rows) (D[r.day] ||= {})[r.k] = r.v; const T = D[day()] ||= {}; // the time of those still here counts too
    for (const a of L) { T.stay = (T.stay || 0) + Math.round((t - a.at) / 1000); if (a.ride) { const k = a.t ? 'secs' : 'looked'; T[k] = (T[k] || 0) + Math.round((t - a.ride) / 1000); } } return { now, today: day(), days: D };
  }
}
