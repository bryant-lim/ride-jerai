// Accounts for Kayuh: signs a rider in with Google and keeps their settings, best times and rides, so they follow the rider
// to another device. It runs as a Cloudflare Worker on the game's own address, under /account/, with a D1 database.
// Google hands the page a signed note saying who the rider is; it is checked here. No client secret is needed, and no
// email address is stored. Settings: GOOGLE_CLIENT_ID (public) and DB (D1). Without them the game shows no sign-in.
const DAY = 86400, STAY = 180 * DAY, RIDES = 300, BIG = 1.8e6, PREFS = 65536, EARLY = 100, FAR = 10000; // how many early adopters there can be, and the metres they must have ridden, all saved rides together; how long a sign-in lasts; rides kept; largest ride and settings, in characters
const KEY = '__Secure-kayuh', NONCE = '__Secure-kayuh-nonce', enc = new TextEncoder(), dec = new TextDecoder();
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
const hash = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))), b => b.toString(16).padStart(2, '0')).join('');
const cookie = (q, n) => (q.headers.get('Cookie') || '').split(/;\s*/).find(c => c.startsWith(n + '='))?.slice(n.length + 1) || '';
const crumb = (n, v, age) => `${n}=${v}; Path=/account; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
const json = (o, status = 200, ...set) => { const r = new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }); for (const c of set) r.headers.append('Set-Cookie', c); return r; };
const badge = r => r?.no ? { no: r.no, at: r.since } : null, left = async D => Math.max(0, EARLY - (await D.prepare('SELECT COUNT(*) AS n FROM early').first()).n);
const now = () => Math.floor(Date.now() / 1000);

let keys = { at: 0, list: [] }; // Google's public keys, looked up again after an hour or when one is new
async function keyFor(env, kid) {
  const find = () => keys.list.find(k => k.kid === kid); if (now() - keys.at < 3600 && find()) return find(); if (now() - keys.at < 30) return null; // a made-up key must not make us ask Google every time
  const r = await fetch(env.GOOGLE_CERTS || 'https://www.googleapis.com/oauth2/v3/certs'); if (!r.ok) throw new Error('certs ' + r.status); keys = { at: now(), list: (await r.json()).keys || [] }; return find();
}
async function who(env, token, nonce) { // the rider a Google note is about, or null if anything about it is wrong
  try {
    const p = String(token).split('.'); if (p.length !== 3 || token.length > 8192) return null; const [h, b] = [p[0], p[1]].map(x => JSON.parse(dec.decode(un64(x)))); if (h.alg !== 'RS256') return null; const jwk = await keyFor(env, h.kid); if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']); if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, un64(p[2]), enc.encode(`${p[0]}.${p[1]}`))) return null;
    if (b.aud !== env.GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(b.iss) || !(b.exp > now() - 30) || !(b.iat < now() + 300) || !nonce || b.nonce !== nonce || !/^[\w-]{1,255}$/.test(b.sub || '')) return null;
    return { sub: b.sub, name: String(b.given_name || b.name || '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 40) };
  } catch (e) { if (/^certs/.test(e.message)) throw e; return null; }
}
const text = async (q, most) => { if (+q.headers.get('Content-Length') > most * 4) return null; const s = await q.text(); return s.length > most ? null : s; };
const obj = s => { try { const o = JSON.parse(s); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; } };

export default {
  async fetch(q, env) {
    const u = new URL(q.url), at = u.pathname.replace(/^\/account\/?/, ''), M = q.method, D = env.DB; if (!env.GOOGLE_CLIENT_ID || !D) return json({ ready: false }, 503);
    if (M !== 'GET' && q.headers.get('Origin') !== u.origin) return json({ error: 'origin' }, 403); // only the game itself may change anything
    try {
      const k = cookie(q, KEY), h = /^[0-9a-f]{64}$/.test(k) ? await hash(k) : '', me = h ? await D.prepare('SELECT u.id, u.name, s.until, e.no, e.at AS since, e.seal FROM sessions s JOIN users u ON u.id = s.user LEFT JOIN early e ON e.user = u.id WHERE s.hash = ? AND s.until > ?').bind(h, now()).first() : null;
      if (at === 'me' && M === 'GET') {
        if (!me) { const n = rand(16); return json({ ready: true, on: false, client: env.GOOGLE_CLIENT_ID, nonce: n, left: await left(D) }, 200, crumb(NONCE, n, DAY)); }
        const set = []; if (me.until < now() + STAY - 7 * DAY) { await D.prepare('UPDATE sessions SET until = ? WHERE hash = ?').bind(now() + STAY, h).run(); set.push(crumb(KEY, k, STAY)); } return json({ ready: true, on: true, id: me.id, name: me.name, owner: me.id === env.OWNER, early: badge(me), left: await left(D) }, 200, ...set);
      }
      if (at === 'login' && M === 'POST') {
        const b = obj(await text(q, 10000)), g = b && await who(env, b.credential, cookie(q, NONCE)); if (!g) return json({ error: 'refused' }, 401);
        await D.prepare('INSERT INTO users (id, sub, name, made) VALUES (?, ?, ?, ?) ON CONFLICT (sub) DO UPDATE SET name = excluded.name').bind(rand(12), g.sub, g.name, now()).run(); const { id } = await D.prepare('SELECT id FROM users WHERE sub = ?').bind(g.sub).first(), t = rand(32);
        await D.batch([D.prepare('DELETE FROM sessions WHERE user = ? AND until < ?').bind(id, now()), D.prepare('INSERT INTO sessions (hash, user, until) VALUES (?, ?, ?)').bind(await hash(t), id, now() + STAY)]);
        return json({ ok: true, id, name: g.name }, 200, crumb(KEY, t, STAY), crumb(NONCE, '', 0));
      }
      if (at === 'logout' && M === 'POST') { if (h) await D.prepare('DELETE FROM sessions WHERE hash = ?').bind(h).run(); return json({ ok: true }, 200, crumb(KEY, '', 0)); }
      if (at === 'live' && M === 'GET') return me && me.id === env.OWNER && env.LIVE ? json({ ...await env.LIVE.getByName('kayuh').stats(), early: [EARLY - await left(D), EARLY] }) : json({ error: 'not found' }, 404); // the visitor numbers, for the owner only
      // A rider in the gold jersey shows the others in the room a pass: their number, sealed for that room only. Anyone may ask if one is real
      const pass = async (r, room) => `${r.no}.${(await hash(`${r.seal}:${room}`)).slice(0, 32)}`, room = u.searchParams.get('room') || ''; if ((at === 'pass' || at === 'proof') && M === 'GET') {
        if (!/^[A-Z0-9]{6}$/.test(room)) return json({ error: 'data' }, 400); if (at === 'pass') return me?.no ? json({ pass: await pass(me, room) }) : json({ error: 'not found' }, 404);
        const p = u.searchParams.get('pass') || '', no = +p.match(/^(\d{1,4})\.[0-9a-f]{32}$/)?.[1], r = no ? await D.prepare('SELECT no, seal FROM early WHERE no = ? AND user IS NOT NULL').bind(no).first() : null; return json({ no: r && await pass(r, room) === p ? no : 0 });
      }
      const log = at.match(/^logs(?:\/([a-z0-9]{12}))?$/); if (log && M === 'GET') { const L = me && me.id === env.OWNER && env.LIVE ? env.LIVE.getByName('kayuh') : null, r = L && await (log[1] ? L.oneLog(log[1]) : L.logs()); return r ? json(r) : json({ error: 'not found' }, 404); } // the trainers' technical logs, for the owner only
      const ride = at.match(/^ride\/(\d{9,11})$/)?.[1]; if (!['data', 'prefs', 'erase'].includes(at) && !ride) return json({ error: 'not found' }, 404); if (!me) return json({ error: 'sign in' }, 401, crumb(KEY, '', 0));
      if (at === 'data' && M === 'GET') { const [p, r] = await D.batch([D.prepare('SELECT prefs, at FROM users WHERE id = ?').bind(me.id), D.prepare('SELECT id, info FROM rides WHERE user = ? ORDER BY id DESC').bind(me.id)]); return json({ prefs: obj(p.results[0]?.prefs || ''), at: p.results[0]?.at || 0, rides: r.results.map(x => ({ ...obj(x.info), id: String(x.id) })) }); }
      if (at === 'prefs' && M === 'PUT') { // an older change never replaces a newer one
        const b = obj(await text(q, PREFS)); if (!b || !obj(JSON.stringify(b.prefs)) || !Number.isSafeInteger(b.at)) return json({ error: 'data' }, 400); const t = Math.min(b.at, Date.now() + 60000);
        const r = await D.prepare('UPDATE users SET prefs = ?, at = ? WHERE id = ? AND at <= ?').bind(JSON.stringify(b.prefs), t, me.id, t).run(); return json({ ok: r.meta.changes > 0 });
      }
      if (ride && M === 'PUT') {
        const b = obj(await text(q, BIG + 2000)); if (!b || !obj(JSON.stringify(b.info)) || JSON.stringify(b.info).length > 1000 || typeof b.data !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(b.data) || b.data.length > BIG) return json({ error: 'data' }, 400);
        await D.batch([D.prepare('INSERT INTO rides (user, id, info, data) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (user, id) DO UPDATE SET info = excluded.info, data = excluded.data').bind(me.id, +ride, JSON.stringify(b.info), b.data), D.prepare('DELETE FROM rides WHERE user = ?1 AND id <= (SELECT id FROM rides WHERE user = ?1 ORDER BY id DESC LIMIT 1 OFFSET ?2)').bind(me.id, RIDES)]); // the oldest make way
        let e = badge(me); if (!e && (await D.prepare("SELECT SUM(json_extract(info, '$.m')) AS m FROM rides WHERE user = ? AND json_type(info, '$.m') IN ('integer', 'real') AND json_extract(info, '$.m') > 0").bind(me.id).first()).m >= FAR) { await D.prepare('INSERT INTO early (user, at, seal) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM early) < ?4 AND NOT EXISTS (SELECT 1 FROM early WHERE user = ?1)').bind(me.id, now(), rand(16), EARLY).run(); e = badge(await D.prepare('SELECT no, at AS since FROM early WHERE user = ?').bind(me.id).first()); }
        return json({ ok: true, early: e });
      }
      if (ride && M === 'GET') { const r = await D.prepare('SELECT data FROM rides WHERE user = ? AND id = ?').bind(me.id, +ride).first(); return r ? json({ data: r.data }) : json({ error: 'not found' }, 404); }
      if (ride && M === 'DELETE') { await D.prepare('DELETE FROM rides WHERE user = ? AND id = ?').bind(me.id, +ride).run(); return json({ ok: true }); }
      if (at === 'erase' && M === 'POST') { await D.batch(['rides', 'sessions'].map(t => D.prepare(`DELETE FROM ${t} WHERE user = ?`).bind(me.id)).concat(D.prepare("UPDATE early SET user = NULL, seal = '' WHERE user = ?").bind(me.id), D.prepare('DELETE FROM users WHERE id = ?').bind(me.id))); return json({ ok: true }, 200, crumb(KEY, '', 0)); }
      return json({ error: 'method' }, 405);
    } catch (e) { console.error(e); return json({ error: 'server' }, 502); }
  }
};
