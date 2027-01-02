// Strava for Kayuh Jerai: signs the rider in and passes finished rides on. It runs as a Cloudflare Worker on the
// game's own address, under /strava/, because the app's secret may not be in a page anyone can read.
// The rider's Strava keys are not stored here: they travel in a sealed cookie that scripts on the page cannot see.
// Strava's webhook tells when a rider removes Kayuh on Strava's side. That is noted under a scrambled rider number, and the next visit drops the cookie.
// Settings: STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET (secrets), SITE (this site's address), WAS (its address before, if any), DB (a D1 database for those notes). Optional: STRAVA_WEB, STRAVA_API, if Strava moves its addresses.
const YEAR = 31536000, MOST = 5e6, KEYS = '__Secure-strava', STATE = '__Secure-strava-state';
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u => btoa(Array.from(u, c => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const key = async env => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(16), info: enc.encode('kayuh-jerai cookie') }, await crypto.subtle.importKey('raw', enc.encode(env.STRAVA_CLIENT_SECRET), 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
async function seal(env, o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(env), enc.encode(JSON.stringify(o)))), u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12); return b64(u); }
async function open(env, s) { try { const u = un64(s); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, await key(env), u.subarray(12)))); } catch { return null; } }
const cookie = (q, n) => (q.headers.get('Cookie') || '').split(/;\s*/).find(c => c.startsWith(n + '='))?.slice(n.length + 1);
const crumb = (n, v, age) => `${n}=${v}; Path=/strava; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const json = (o, status = 200, set) => { const r = new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }); if (set) r.headers.append('Set-Cookie', set); return r; };
const go = (to, ...set) => { const r = new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store' } }); for (const c of set) r.headers.append('Set-Cookie', c); return r; };

const WEB = env => env.STRAVA_WEB || 'https://www.strava.com', API = env => env.STRAVA_API || 'https://www.strava.com/api/v3', KEEP = 400 * 86400, now = () => Math.floor(Date.now() / 1000);
// a name only this server can make up: for the webhook's address and password, and in place of a rider's number
const tag = async (env, s) => b64(new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(env.STRAVA_CLIENT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode('kayuh ' + s))));
const table = env => env.DB.prepare('CREATE TABLE IF NOT EXISTS strava_left (id TEXT PRIMARY KEY, at INTEGER NOT NULL)').run();
async function hook(q, u, env) {
  if (q.method === 'GET') { const p = u.searchParams; return p.get('hub.mode') === 'subscribe' && p.get('hub.verify_token') === await tag(env, 'verify') ? json({ 'hub.challenge': p.get('hub.challenge') || '' }) : json({ error: 'token' }, 403); }
  if (q.method !== 'POST') return json({ error: 'method' }, 405);
  const e = await q.json().catch(() => null); // new, changed and deleted activities are told too: Kayuh has no use for them
  if (e?.object_type === 'athlete' && String(e.updates?.authorized) === 'false' && /^\d+$/.test(e.owner_id) && env.DB) { await table(env); await env.DB.prepare('INSERT INTO strava_left (id, at) VALUES (?1, ?2) ON CONFLICT (id) DO UPDATE SET at = ?2').bind(await tag(env, 'rider ' + e.owner_id), now()).run(); }
  return json({ ok: true });
}
const left = async (env, k) => { if (!k?.i || !env.DB) return null; try { return await env.DB.prepare('SELECT id FROM strava_left WHERE id = ?').bind(k.i).first(); } catch { return null; } }; // no table yet: nobody left
// once a day: asks Strava for the webhook if it is not there, and clears old notes. A cookie lives a year at most, so a note is of no use after that
async function daily(env) {
  if (env.DB) { await table(env); await env.DB.prepare('DELETE FROM strava_left WHERE at < ?').bind(now() - KEEP).run(); }
  const own = { client_id: env.STRAVA_CLIENT_ID, client_secret: env.STRAVA_CLIENT_SECRET }, at = API(env) + '/push_subscriptions', mine = env.SITE + '/strava/hook/', url = mine + await tag(env, 'hook');
  const r = await fetch(at + '?' + new URLSearchParams(own)); if (!r.ok) throw new Error('webhook list ' + r.status); const have = await r.json(); if (have.some(x => x.callback_url === url)) return 'there';
  for (const x of have) if ([env.SITE, env.WAS].some(s => s && String(x.callback_url).startsWith(s + '/strava/hook/'))) await fetch(`${at}/${x.id}?` + new URLSearchParams(own), { method: 'DELETE' }); // Kayuh's own, from before the secret or the address changed
  const c = await fetch(at, { method: 'POST', body: new URLSearchParams({ ...own, callback_url: url, verify_token: await tag(env, 'verify') }) }); if (!c.ok) throw new Error('webhook not made ' + c.status + ' ' + (await c.text()).slice(0, 200)); return 'made';
}

export default {
  async scheduled(e, env) { console.log('strava webhook:', await daily(env)); },
  async fetch(q, env) {
    const u = new URL(q.url), at = u.pathname.replace(/^\/strava\/?/, ''), web = WEB(env), api = API(env), id = env.STRAVA_CLIENT_ID, secret = env.STRAVA_CLIENT_SECRET;
    if (!id || !secret) return json({ ready: false }, 503);
    const token = body => fetch(web + '/oauth/token', { method: 'POST', body: new URLSearchParams({ client_id: id, client_secret: secret, ...body }) });
    if (at.startsWith('hook/')) { try { return at.slice(5) === await tag(env, 'hook') ? await hook(q, u, env) : json({ error: 'not found' }, 404); } catch (e) { console.error(e); return json({ error: 'later' }, 500); } } // Strava tries again
    if (q.method === 'POST' && q.headers.get('Origin') !== u.origin) return json({ error: 'origin' }, 403); // only the game itself may send rides
    try {
      if (at === 'login' && q.method === 'GET') {
        const state = b64(crypto.getRandomValues(new Uint8Array(18)));
        return go(`${web}/oauth/authorize?` + new URLSearchParams({ client_id: id, redirect_uri: u.origin + '/strava/callback', response_type: 'code', approval_prompt: 'auto', scope: 'read,activity:write', state }), crumb(STATE, state, 600));
      }
      if (at === 'callback' && q.method === 'GET') {
        const back = (w, ...set) => go('/?strava=' + w, crumb(STATE, '', 0), ...set), p = u.searchParams, state = cookie(q, STATE);
        if (!state || p.get('state') !== state) return back('error'); if (p.get('error') || !p.get('code')) return back('denied'); if (!(p.get('scope') || '').split(',').includes('activity:write')) return back('scope');
        const r = await token({ code: p.get('code'), grant_type: 'authorization_code' }); if (!r.ok) return back(r.status === 402 || r.status === 403 ? 'limit' : 'error'); const t = await r.json();
        return back('ok', crumb(KEYS, await seal(env, { a: t.access_token, r: t.refresh_token, e: t.expires_at, i: t.athlete?.id ? await tag(env, 'rider ' + t.athlete.id) : '' }), YEAR));
      }
      let k = cookie(q, KEYS); k = k ? await open(env, k) : null;
      const note = at === 'me' && await left(env, k); if (at === 'me' && q.method === 'GET' && !note) { const { n, ...rest } = k || {}; return json({ ready: true, on: !!k }, 200, n == null ? undefined : crumb(KEYS, await seal(env, rest), YEAR)); } // n: the first name, which older cookies still hold
      if (!['me', 'upload', 'logout'].includes(at) && !/^upload\/\d+$/.test(at)) return json({ error: 'not found' }, 404);
      if (!k) return at === 'logout' ? json({ ok: true }) : json({ error: 'sign in' }, 401);
      let set; if (k.e - Date.now() / 1000 < 300) { // keys last a few hours; swap them for new ones shortly before
        const r = await token({ grant_type: 'refresh_token', refresh_token: k.r }); if (r.status === 400 || r.status === 401) return json({ error: 'sign in' }, 401, crumb(KEYS, '', 0)); if (!r.ok) return json({ error: 'strava' }, 502);
        const t = await r.json(); k = { ...k, a: t.access_token, r: t.refresh_token, e: t.expires_at }; set = crumb(KEYS, await seal(env, k), YEAR);
      }
      const headers = { Authorization: 'Bearer ' + k.a };
      if (at === 'me') { // Strava said this rider left. Ask before believing it: they may have connected again since
        const r = await fetch(api + '/athlete', { headers }); if (r.status === 401) return json({ error: 'sign in' }, 401, crumb(KEYS, '', 0));
        if (r.ok) await env.DB.prepare('DELETE FROM strava_left WHERE id = ?').bind(note.id).run(); return json({ ready: true, on: true }, 200, set);
      }
      if (at === 'logout' && q.method === 'POST') { // the place at Strava must really be given back, so a failure is told and can be tried again
        const gone = r => r && (r.ok || r.status === 401); let r = await fetch(web + '/oauth/revoke', { method: 'POST', headers: { Authorization: 'Basic ' + btoa(id + ':' + secret) }, body: new URLSearchParams({ token: k.r }) }).catch(() => null);
        if (!r?.ok) r = await fetch(web + '/oauth/deauthorize', { method: 'POST', headers }).catch(() => null); // the older way, which Strava ends on 1 June 2027
        return gone(r) ? json({ ok: true }, 200, crumb(KEYS, '', 0)) : json({ error: 'strava' }, 502, set);
      }
      let r; if (at === 'upload' && q.method === 'POST') {
        const file = await q.arrayBuffer(), h = new Uint8Array(file, 0, Math.min(12, file.byteLength)); if (file.byteLength > MOST || h.length < 12 || dec.decode(h.subarray(8, 12)) !== '.FIT') return json({ error: 'file' }, 400, set);
        const f = new FormData(), ride = (u.searchParams.get('ride') || '').replace(/\D/g, '').slice(0, 12); f.set('file', new Blob([file]), `kayuh-jerai-${ride}.fit`); f.set('data_type', 'fit'); /* no 'trainer': with it Strava shows no map and 0 m climbed. The file itself says virtual ride */ f.set('external_id', `kayuh-jerai-${ride}`); f.set('name', (u.searchParams.get('name') || 'Kayuh Jerai').slice(0, 80));
        r = await fetch(api + '/uploads', { method: 'POST', headers, body: f });
      } else if (at.startsWith('upload/') && q.method === 'GET') r = await fetch(`${api}/uploads/${at.slice(7)}`, { headers }); else return json({ error: 'method' }, 405, set);
      if (r.status === 401) return json({ error: 'sign in' }, 401, crumb(KEYS, '', 0)); if (r.status === 429) return json({ error: 'busy' }, 429, set); if (r.status === 402 || r.status === 403) return json({ error: 'limit' }, 403, set);
      const b = await r.json().catch(() => null); if (!b || !r.ok && !b.error) return json({ error: 'strava' }, 502, set);
      const twin = /duplicate/i.test(b.error || '') ? String(b.error).match(/activit(?:y|ies)[ /]+(\d+)/i)?.[1] || '0' : null; // sent before: point to that one
      return json({ id: b.id_str || (b.id ? String(b.id) : ''), activity: twin ?? (b.activity_id ? String(b.activity_id) : ''), error: twin == null && b.error ? 'refused' : '' }, 200, set);
    } catch (e) { console.error(e); return json({ error: 'strava' }, 502); }
  }
};
