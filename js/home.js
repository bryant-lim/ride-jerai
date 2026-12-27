// The way in: connect, pick a route, pick a ride. It is the same white panel as the menu, on the loading picture, and comes back after each ride.
import { t, tr } from './i18n.js';
import { fmtTime } from './util.js';
import { SENSORS } from './ui.js';
import { RT, ROUTES, STAGES, STARTS } from './routes.js';
const $ = i => document.getElementById(i);
const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/><path class="no" d="M3 3l18 18"/></svg>';
export class Home {
  constructor(app, off) { this.app = app; this.off = off; this.on = false; this.step = 'link'; this.box = $('load'); this.box.addEventListener('click', e => this.tap(e)); this.box.addEventListener('change', e => { if (e.target.id === 'start') { this.app.ui.s.start = +e.target.value; this.app.ui.save(); } }); }
  get linked() { return this.app.source.st === 'on'; }
  // no step given: ask for the trainer first, unless it is already there
  show(step) {
    if (this.off || this.app.room) return this.menu(); clearTimeout(this.tm); this.on = true; this.app.theme(); clearInterval(this.sun); this.sun = setInterval(() => this.app.theme(), 20000); this.app.ui.app.garage = false; this.box.classList.add('home'); this.box.hidden = false; this.box.style.opacity = 1; $('menu').hidden = true; $('pane').innerHTML = ''; this.app.ren.setAnimationLoop(null); // the picture hides the road: no need to draw it
    this.go(step || (this.linked || this.app.trainer.st === 'linking' ? 'route' : 'link'));
  }
  hide() { if (!this.on && this.box.hidden) return; const was = this.on; this.on = false; clearInterval(this.sun); this.box.style.opacity = 0; this.box.querySelector('main, div')?.remove(); this.tm = setTimeout(() => { this.box.hidden = true; }, 600); if (was) this.app.run(); }
  menu(tab) { this.hide(); $('menu').hidden = false; if (tab) this.app.ui.go(tab); else this.app.ui.pane(); }
  go(step) { this.step = step; this.draw(); this.box.querySelector('h2')?.focus({ preventScroll: true }); }
  draw() {
    if (!this.on) return; const ui = this.app.ui, S = ui.s, k = this.step, back = to => `<button class="bk" data-h="${to}" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>`; let h;
    if (k === 'link') { const more = this.more || ['cad', 'meter'].some(s => this.app[s].st !== 'off'); h = `<h2 tabindex="-1">Connect your trainer</h2>${ui.links(more ? SENSORS : SENSORS.slice(0, 1))}${more ? '' : '<button class="ln" data-h="more">Cadence or power meter</button>'}<div class="ft"><button id="hGo" data-h="next"></button></div>`; }
    else if (k === 'route') h = `<h2 tabindex="-1">Choose a route</h2>${this.bad ? '<p class="warn" role="alert">The route could not load. Check your connection and choose it again.</p>' : ''}${Object.values(ROUTES).map(r => `<button class="rt" data-h="route1" data-v="${r.id}"><b data-nt>${r.n}</b><small>${r.d}</small>${this.profile(r.pf)}<span data-nt>${(Math.max(...Object.values(r.stages).map(s => Math.abs(s.b - s.a))) / 1000).toFixed(1)} km · ${t('{n} m high', { n: r.high.toLocaleString('en-GB') })}</span><small>${r.w}</small></button>`).join('')}`;
    else { const free = S.mode === 'free', st = ui.stg; h = `<header>${back('route')}<h2 tabindex="-1" data-nt>${RT.n}</h2></header><div class="opts">${Object.entries(STAGES).map(([k, s]) => `<button data-h="stage" data-v="${k}" aria-pressed="${!free && k === st}">${s.n}<small>${s.d}</small><em data-nt>${(Math.abs(s.b - s.a) / 1000).toFixed(1)} km${ui.best(k) ? `<br>${fmtTime(ui.best(k)).split('.')[0]}` : ''}</em></button>`).join('')}<button data-h="stage" data-v="free" aria-pressed="${free}">Free roam<small>No finish line. Ride up or down, and turn around any time.</small></button></div>${RT.segs.length ? '<p class="note">Strava segments on the way are timed as you ride.</p>' : ''}${free ? `<label class="fr"><span>Start from</span><select id="start">${STARTS.map(([n], i) => `<option value="${i}" ${i === S.start ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}<button data-h="link" id="kit"><i></i><span id="kitT" data-nt role="status"></span><em id="kitE" data-nt></em></button><div class="ft"><button data-h="friends">Ride with friends</button><button class="pri" data-h="start">Ride</button></div>`; }
    const D = this.box.querySelector('main, div') || this.box.appendChild(document.createElement('main')), M = document.createElement('main'); M.dataset.step = k; M.innerHTML = `<div class="hd"><h1>Kayuh</h1><nav><span data-nt>${['en', 'ms'].map(l => `<button data-h="lang" data-v="${l}" aria-pressed="${S.lang === l}" aria-label="${l === 'en' ? 'English' : 'Bahasa Melayu'}">${l === 'en' ? 'EN' : 'BM'}</button>`).join('')}</span><button data-h="music" aria-pressed="${S.music}" aria-label="Menu music">${NOTE}</button><button data-h="settings">${GEAR}<span>Settings</span></button></nav><p>Ride real roads from home on your smart trainer.</p></div><section class="cd">${h}</section>`; D.replaceWith(M); tr(M); this.busy(); ui.trainer(); ui.sensors();
  }
  profile(y) { const hi = Math.max(...y); return `<svg class="pf" viewBox="0 0 320 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60${y.map((v, i) => `L${i * 4} ${(58 - v / hi * 52).toFixed(1)}`).join('')}V60z"/></svg>`; }
  busy() { const b = this.box.querySelector('[data-h=start]'), on = !!this.app.busy; if (b) { b.disabled = on; b.textContent = t(on ? 'Loading the road…' : 'Ride'); } } // a road being built
  sync() { const b = $('hGo'); if (!b) return; const on = this.linked; b.className = on ? 'pri' : ''; b.textContent = t(on ? 'Continue' : 'Skip for now'); } // something connected or dropped out
  tap(e) {
    if (!this.on) return; const A = this.app, ui = A.ui, k = e.target.closest('[data-k]'); if (k) { A.snd.click(); return ui.tapLink(k); } const b = e.target.closest('[data-h]'); if (!b) return; A.snd.click(); const h = b.dataset.h, v = b.dataset.v, S = ui.s;
    if (h === 'more') { this.more = true; this.draw(); } else if (h === 'next') { if (ui.code) this.menu('Friends'); else this.go('route'); } else if (h === 'settings') this.menu('Trainer'); else if (h === 'friends') this.menu('Friends');
    else if (h === 'music') { S.music = !S.music; ui.save(); b.setAttribute('aria-pressed', S.music); A.music.sync(true); }
    else if (h === 'lang') { S.lang = v; ui.save(); ui.relang(); } else if (h === 'stage') { const at = this.box.querySelector('.cd').scrollTop; if (v === 'free') S.mode = 'free'; else { S.mode = 'ride'; S.rstage = v; } ui.save(); A.apply(); this.draw(); this.box.querySelector('.cd').scrollTop = at; this.box.querySelector(`[data-v="${v}"]`)?.focus({ preventScroll: true }); }
    else if (h === 'route1') { this.bad = false; A.pickRoute(v).then(ok => { if (ok === false && this.on) { this.bad = true; this.go('route'); } }); this.go('ride'); }
    else if (h === 'start') A.launch(); else this.go(h);
  }
}
