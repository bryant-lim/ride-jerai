// The move from kayuh.aidaya.my to kayuh.app. A browser keeps rides, best times and settings per address, so riders who never signed in
// would find the new address empty. This worker answers everything at the old address: a page there reads what the browser kept and posts it
// to NEW/move, which writes it into the browser at the new address. Nothing is stored on the way. Files that a game already open at the old
// address still asks for are fetched from the new one. /account, /live and /strava at the old address keep their own workers, for those games.
// Settings: OLD and NEW, the two addresses.
const MOST = 2e7, LOOK = /bot|crawl|spider|preview|facebookexternalhit|whatsapp\/|curl|wget/i; // link previews and search engines only need the new address
const page = (body, script, data = '', main = '') => new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Kayuh has moved</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><style>
*{box-sizing:border-box;margin:0}body{min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px;background:#0d1013;color:#fff;font:500 17px/1.5 Figtree,system-ui,sans-serif}main{width:100%;max-width:420px}svg{width:96px;height:40px;margin-bottom:28px}h1{font-size:30px;line-height:1.2;margin-bottom:12px}p{color:#c3c8cf;margin-bottom:20px}ul{padding-left:20px;margin-bottom:28px;color:#c3c8cf}li{margin-bottom:8px}li b{color:#fff}button{width:100%;min-height:52px;border:0;border-radius:10px;background:#3d6be0;color:#fff;font:700 17px Figtree,system-ui,sans-serif;cursor:pointer}button:focus-visible{outline:3px solid #fff;outline-offset:3px}[hidden]{display:none}</style></head><body><main${main}>
<svg viewBox="78 546 1859 780" role="img" aria-label="Kayuh"><path fill="#fff" fill-rule="evenodd" d="M78 546H227V798L310 546H476L352 887 470 1326H307L227 1014V1326H78ZM565 546H785L891 1326H734L709 1145H642L618 1326H459ZM674.5 733L651 990H699ZM804 546H973L1013.5 768 1054.5 546H1221L1088 973V1326H938V973ZM1226 546H1377V1170H1421V546H1569V1228L1492 1326H1288L1226 1243ZM1595 546H1747V810H1790V546H1937V1326H1790V984H1747V1326H1595Z"/></svg>
${body}</main>${data}<script>(${script})()</script></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'strict-origin', 'X-Frame-Options': 'DENY' } });

// at the old address. The trainers it remembers stay behind: a browser gives them to one address only
const LEAVE = to => `function(){var d={},n=0,to=location.pathname+location.search+location.hash,f=document.forms[0];try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/^(kayuh|ridejerai)\\./.test(k)&&k!=='kayuh.devices'){d[k]=localStorage.getItem(k);n++}}}catch(e){}
function go(){if(!n){location.replace(${JSON.stringify(to)}+to);return}f.d.value=JSON.stringify({to:to,keep:d});f.submit()}f.onsubmit=function(e){e.preventDefault();go()};go();setTimeout(function(){f.b.hidden=false},4000)}`;
// at the new address. What is already here wins, except a faster time. A ride comes over once, so one deleted here stays deleted
function arrive() {
  const A = JSON.parse(document.getElementById('d').textContent), K = A.keep, L = localStorage, LIST = 'ridejerai.rides', RIDE = 'ridejerai.ride.', SET = 'ridejerai.v1', CAME = 'kayuh.came';
  const get = (s, or) => { try { return JSON.parse(s) ?? or; } catch { return or; } }, obj = o => o && typeof o === 'object' && !Array.isArray(o), time = v => typeof v === 'number' ? v : v?.t;
  let to = '/'; try { const u = new URL(A.to, location.origin); if (u.origin === location.origin && !u.pathname.startsWith('/move')) to = u.pathname + u.search + u.hash; } catch { }
  const first = L.getItem(CAME) === null, came = get(L.getItem(CAME), []); let full = false;
  const put = (k, v) => { try { L.setItem(k, v); return true; } catch { full = true; return false; } };
  const S = get(K[SET], null), mine = get(L.getItem(SET), null);
  if (obj(S)) { if (!obj(mine)) put(SET, K[SET]); else { for (const b of ['best', 'segs']) if (obj(S[b])) { mine[b] = obj(mine[b]) ? mine[b] : {}; for (const [n, v] of Object.entries(S[b])) if (time(v) > 0 && !(time(mine[b][n]) <= time(v))) mine[b][n] = v; } put(SET, JSON.stringify(mine)); } }
  const here = get(L.getItem(LIST), []), there = get(K[LIST], []);
  if (Array.isArray(there) && Array.isArray(here)) for (const r of there) { if (!r || !/^\d+$/.test(r.id) || came.includes(r.id) || here.some(x => x.id === r.id) || typeof K[RIDE + r.id] !== 'string') continue; if (!put(RIDE + r.id, K[RIDE + r.id])) continue; const l = [...here, r].sort((a, b) => b.id - a.id); if (!put(LIST, JSON.stringify(l))) { L.removeItem(RIDE + r.id); continue; } here.splice(0, here.length, ...l); came.push(r.id); }
  for (const [k, v] of Object.entries(K)) if (k.startsWith('kayuh.') && k !== CAME && typeof v === 'string' && L.getItem(k) === null) put(k, v);
  put(CAME, JSON.stringify(came.slice(-50)));
  if (full) document.getElementById('full').hidden = false; else if (!first) { location.replace(to); return; }
  document.querySelector('main').hidden = false; document.querySelector('button').onclick = () => location.replace(to);
}

export default {
  async fetch(q, env) {
    const u = new URL(q.url), host = new URL(env.OLD).host, rest = u.pathname + u.search;
    if (u.host !== host) { // the new address, /move only
      if (q.method !== 'POST' || q.headers.get('Origin') !== env.OLD) return Response.redirect(env.NEW + '/', 302); // only the old address may fill this browser
      if (+q.headers.get('Content-Length') > MOST) return Response.redirect(env.NEW + '/', 302);
      let d; try { const o = JSON.parse((await q.formData()).get('d')); if (!o || typeof o.to !== 'string' || !o.keep || typeof o.keep !== 'object') throw 0; d = JSON.stringify({ to: o.to, keep: Object.fromEntries(Object.entries(o.keep).filter(([k, v]) => /^(kayuh|ridejerai)\./.test(k) && typeof v === 'string')) }); } catch { return Response.redirect(env.NEW + '/', 302); }
      return page(`<h1>Welcome to kayuh.app</h1><p>This is Kayuh’s new home. The rides, best times and settings saved in this browser came with you.</p><p id="full" hidden>This browser is out of space, so some rides stayed behind. Open the old address on this device later to bring them over.</p><p style="margin-bottom:8px">A few things to do once:</p><ul><li><b>Sign in again</b>, if you have an account</li><li><b>Connect Strava again</b>, if you use it</li><li><b>Pair your trainer again</b></li><li><b>Update your bookmark</b> to kayuh.app</li></ul><button>Continue</button>`, arrive.toString(), `<script id="d" type="application/json">${d.replace(/</g, '\\u003c')}</script>`, ' hidden');
    }
    if (q.method !== 'GET' && q.method !== 'HEAD') return new Response('Kayuh has moved to ' + env.NEW, { status: 410 });
    const opened = q.headers.get('Sec-Fetch-Mode') === 'navigate' || !q.headers.get('Sec-Fetch-Mode') && (q.headers.get('Accept') || '').includes('text/html');
    if (LOOK.test(q.headers.get('User-Agent') || 'bot')) return Response.redirect(env.NEW + rest, 301);
    if (!opened) return fetch(env.NEW + rest, { method: q.method, headers: { Accept: q.headers.get('Accept') || '*/*' } });
    return page(`<h1>Kayuh has moved to kayuh.app</h1><p>Taking your rides and settings with you…</p><form method="post" action="${env.NEW}/move"><input type="hidden" name="d"><button name="b" hidden>Continue to kayuh.app</button></form><noscript><p><a style="color:#8fb0ff" href="${env.NEW}">Open kayuh.app</a></p></noscript>`, LEAVE(env.NEW));
  },
};
