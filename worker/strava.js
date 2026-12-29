// Strava for Kayuh Jerai: signs the rider in and passes finished rides on. It runs as a Cloudflare Worker on the
// game's own address, under /strava/, because the app's secret may not be in a page anyone can read.
// Nothing is stored here: the rider's Strava keys travel in a sealed cookie that scripts on the page cannot see.
// Settings: STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET (secrets). Optional: STRAVA_WEB, STRAVA_API, if Strava moves its addresses.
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

export default {
  async fetch(q, env) {
    const u = new URL(q.url), at = u.pathname.replace(/^\/strava\/?/, ''), web = env.STRAVA_WEB || 'https://www.strava.com', api = env.STRAVA_API || 'https://www.strava.com/api/v3', id = env.STRAVA_CLIENT_ID, secret = env.STRAVA_CLIENT_SECRET;
    if (!id || !secret) return json({ ready: false }, 503);
    const token = body => fetch(web + '/oauth/token', { method: 'POST', body: new URLSearchParams({ client_id: id, client_secret: secret, ...body }) });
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
        return back('ok', crumb(KEYS, await seal(env, { a: t.access_token, r: t.refresh_token, e: t.expires_at, n: String(t.athlete?.firstname || '').slice(0, 40) }), YEAR));
      }
      let k = cookie(q, KEYS); k = k ? await open(env, k) : null;
      if (at === 'me' && q.method === 'GET') return json({ ready: true, on: !!k, name: k?.n || '' });
      if (!['upload', 'logout'].includes(at) && !/^upload\/\d+$/.test(at)) return json({ error: 'not found' }, 404);
      if (!k) return at === 'logout' ? json({ ok: true }) : json({ error: 'sign in' }, 401);
      let set; if (k.e - Date.now() / 1000 < 300) { // keys last a few hours; swap them for new ones shortly before
        const r = await token({ grant_type: 'refresh_token', refresh_token: k.r }); if (r.status === 400 || r.status === 401) return json({ error: 'sign in' }, 401, crumb(KEYS, '', 0)); if (!r.ok) return json({ error: 'strava' }, 502);
        const t = await r.json(); k = { ...k, a: t.access_token, r: t.refresh_token, e: t.expires_at }; set = crumb(KEYS, await seal(env, k), YEAR);
      }
      const headers = { Authorization: 'Bearer ' + k.a };
      if (at === 'logout' && q.method === 'POST') { await fetch(web + '/oauth/deauthorize', { method: 'POST', headers }).catch(() => { }); return json({ ok: true }, 200, crumb(KEYS, '', 0)); }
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
