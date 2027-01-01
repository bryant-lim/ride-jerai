// After a ride: the leaderboard of a group ride, the photo shoot, the figures, and what to do with them.
import { fmtTime, esc, POWER } from './util.js';
import { t as tl } from './i18n.js';
import { RT } from './routes.js';
import { rides, zoneTimes } from './log.js';
import { gearOf } from './colours.js';
import { Shoot, card, groupCard, fileOf } from './photo.js';
const $ = i => document.getElementById(i), hms = s => fmtTime(s).split('.')[0], short = s => fmtTime(s).slice(0, -2), km = m => (m / 1000).toFixed(1), pause = ms => new Promise(r => setTimeout(r, ms));
export class End {
  constructor(app) { this.a = app; this.faces = new Map(); this.reset(); }
  reset() { this.run = (this.run || 0) + 1; this.open = false; this.pics = []; this.i = 0; this.rows = null; this.key = this.order = ''; this.faces.clear(); }
  // who rode, and in which colours: some leave the room before the picture is taken
  meet(players) { for (const p of players) this.faces.set(p.id, { nick: p.nick, color: p.color, gear: p.gear, no: p.no || 0 }); }
  // ---- the leaderboard ----
  // a stage: by time. Free roam has no finish, so there it is the distance that counts. People on the road have no time yet
  table() {
    const A = this.a, r = A.room, free = !A.st, f = A.fig, mine = { id: r.id, nick: A.ui.s.nick, test: A.none, ...(A.result ? { t: A.result.t, w: A.result.w } : { t: null, e: f.t, m: f.m, w: f.w }) }, T = r.table().filter(x => x.id !== r.id).concat({ ...mine, me: true }), n = x => x.t != null ? 0 : free ? x.on ? 2 : 1 : x.on ? 1 : 2;
    return T.map(x => ({ color: '#f1efe9', gear: '', ...this.faces.get(x.id), ...x })).sort((a, b) => n(a) - n(b) || (a.t ?? 0) - (b.t ?? 0) || (b.m ?? 0) - (a.m ?? 0)).map((x, i) => ({ ...x, place: x.t != null || free && !x.on ? i + 1 : 0 }));
  }
  time(x) { return x.t != null ? short(x.t) : x.e != null ? hms(x.e) : ''; } // the whole ride
  note(x) { const best = this.rows[0]?.t; return x.t != null ? x.place > 1 ? `+${short(x.t - best)}` : '' : x.on ? '' : x.m != null ? tl(this.a.st ? 'stopped at {k} km' : '{k} km', { k: km(x.m) }) : tl('Did not finish'); }
  still(x) { return this.a.grp != null ? this.a.toGo(x.id) : tl('No result'); } // the room has closed: nothing more will come
  lead() {
    const A = this.a, T = this.rows, me = T.find(x => x.me), out = A.grp != null && T.some(x => x.on), alone = T.length < 2;
    $('eH').textContent = tl(me.t == null ? A.st || alone ? 'Ride ended' : 'Group ride finished' : alone ? 'Finished' : me.place > 1 ? 'Place {n} of {m}' : out ? 'First to the finish' : 'You won!', { n: me.place, m: T.length });
    $('eP').textContent = `${this.name}${out ? `. ${tl('Waiting for the others…')}` : ''}`;
    $('eL').innerHTML = `<h3>${tl('Leaderboard')}</h3><table class="lb"><thead><tr><th></th><th>${tl('Rider')}</th><th>${tl('Total time')}</th></tr></thead><tbody>${T.map(x => `<tr class="${x.me ? 'me' : ''}"><td>${x.place || ''}</td><td><i style="background:${esc(x.color)}"></i>${esc(x.nick)}<small>${x.test ? tl('no trainer') : x.on || !x.w ? '' : tl('{w} W average', { w: Math.round(x.w) })}</small></td><td ${x.on ? `data-km="${x.id}"` : ''}>${x.on ? this.still(x) : `${this.time(x)}<small>${this.note(x)}</small>`}</td></tr>`).join('')}</tbody></table>${A.grp != null ? `<p class="note">${tl(!A.room.host ? 'The host starts the next ride.' : out ? 'Keep this page open until everyone has finished. The room runs on your device.' : '')}</p>` : ''}`;
  }
  update() { // something changed in the room, or the room is gone
    if (!this.open || !this.rows) return; const A = this.a; if (A.grp != null) this.rows = this.table(); const k = JSON.stringify([this.rows, A.grp != null]); if (k === this.key) return; this.key = k; this.lead();
    const p = this.pics.find(p => p.g); if (!p || p.busy) return; p.busy = true; const run = this.run; setTimeout(() => { p.busy = false; if (run !== this.run || !this.open) return; const o = this.lined(); if (o !== this.order) try { this.group(p); } catch (e) { console.warn('photo', e); } p.card = null; if (this.pics[this.i] === p) this.look(this.i); }, 400); // the picture follows the leaderboard
  }
  // ---- the photo shoot ----
  lined() { return this.rows.map(x => x.id).join(); }
  group(p) { p.photo = this.shoot.group(this.s, this.D, this.rows, this.rows.find(x => x.me).id); this.order = this.lined(); }
  async photos() {
    const run = this.run, A = this.a, ok = () => run === this.run && this.open, S = this.shoot ||= new Shoot(A); this.s = A.v.s; this.D = A.rider.dir;
    const add = p => { this.pics.push(p); A.snd.click(); this.look(this.pics.length === 1 ? 0 : this.i); this.thumbs(); const f = $('eF'); f.classList.remove('flash'); void f.offsetWidth; f.classList.add('flash'); };
    await pause(120); // the card is on the screen first
    if (ok() && this.rows?.length > 1) try { const p = { g: true }; this.group(p); add(p); } catch (e) { console.warn('photo', e); }
    for (let i = 0; i < S.poses; i++) { await pause(this.pics.length ? 260 : 60); if (!ok()) return; try { add({ photo: S.solo(this.s, this.D, i) }); } catch (e) { console.warn('photo', e); } }
    if (ok() && !this.pics.length) add({ photo: null }); /* no picture: the result is still worth a card */
  }
  look(i) { this.i = i; const p = this.pics[i]; if (!p) return; p.card ||= p.g ? groupCard(p.photo, { name: this.name, when: this.when, rows: this.rows.map(x => ({ place: x.place, nick: x.nick, color: x.color, time: x.on ? tl('Riding') : this.time(x) || '–', note: x.on ? '' : this.note(x) })) }) : card(p.photo, this.data); p.file = fileOf(p.card, `kayuh-${(this.a.ui.s.nick || 'ride').replace(/\W+/g, '-')}-${this.stamp}-${i + 1}.jpg`); const e = $('eI'); e.src = p.card.toDataURL('image/jpeg', .9); e.alt = p.g ? tl('Group photo with the leaderboard') : tl('Photo of your rider with your result'); e.hidden = false; $('eW').hidden = true; for (const b of document.querySelectorAll('.box [data-m=share],.box [data-m=save]')) { b.disabled = false; if (b.dataset.n) b.textContent = tl(b.dataset.n); } this.thumbs(); }
  thumbs() { const E = $('eT'); while (E.children.length < this.pics.length) { const j = E.children.length, b = document.createElement('button'), c = document.createElement('canvas'); c.width = 128; c.height = 160; b.dataset.m = `p-${j}`; b.setAttribute('aria-label', this.pics[j].g ? tl('Group photo') : tl('Photo {n}', { n: j + 1 })); b.append(c); E.append(b); } [...E.children].forEach((b, j) => { const p = this.pics[j]; b.setAttribute('aria-pressed', j === this.i); if (p.photo && p.shown !== p.photo) { p.shown = p.photo; b.firstChild.getContext('2d').drawImage(p.photo, 0, 0, 128, 160); } }); E.hidden = this.pics.length < 2; }
  // ---- the card ----
  zones() { // how the ride was shared between the power zones
    const L = this.a.log; if (!L) return ''; const F = this.a.ui.s.ftp; if (!F) return `<p class="note" data-nt>${tl('Set your FTP in My profile to see your time in each power zone.')}</p>`; const Z = zoneTimes(L.a, F); if (!Z) return '';
    return `<h3>${tl('Time in power zones')}</h3><table class="zt" data-nt>${Z.map((z, i) => `<tr${z.t ? '' : ' class="no"'}><td><i class="z z${i + 1}">Z${i + 1}</i></td><td>${tl(POWER[i][0])}<div><i class="z${i + 1}" style="width:${z.p}%"></i></div></td><td><b>${z.p}%</b></td><td>${hms(z.t)}</td></tr>`).join('')}</table><p class="note" data-nt>${tl('Based on your FTP of {n} W.', { n: F })}</p>`;
  }
  words() { const A = this.a, r = A.result, f = A.fig; if (this.pics[this.i]?.g) return `${tl('Group ride on Kayuh')}, ${this.name}: ${this.rows.filter(x => !x.on && this.time(x)).map(x => `${x.place ? x.place + '. ' : ''}${x.nick} ${this.time(x)}${x.t == null && x.m != null ? ` (${km(x.m)} km)` : ''}`).join(', ')}`; return r ? tl('{n} rode {s} ({k} km) in {t} on Kayuh, {w} W average.', { n: r.nick, s: tl(A.st.n), k: km(Math.abs(A.st.b - A.st.a)), t: fmtTime(r.t), w: r.w }) : tl('{n} rode {k} km in {t} on Kayuh, {w} W average. {s}.', { n: A.ui.s.nick, s: this.name, k: km(f.m), t: hms(f.t), w: f.w }); }
  profile() { // the hill of the stage and how far we came; in free roam, the road as it was ridden
    const A = this.a, f = A.fig, R = A.road, y = s => R.at(Math.min(R.len, Math.max(R.s0, s)), {}).y, N = 150; if (A.st) { const { a, b } = A.st; return { y: Array.from({ length: N }, (_, i) => y(a + (b - a) * i / (N - 1))), at: A.result ? 1 : Math.min(1, Math.max(0, (f.s - a) / (b - a))) }; }
    const L = A.log?.a || [], S = []; for (let i = 1; i < L.length; i += 6) S.push(L[i]); if (S.length < 20) return null; const D = [0]; for (let i = 1; i < S.length; i++) D.push(D[i - 1] + Math.abs(S[i] - S[i - 1])); const all = D.at(-1); if (all < 200) return null; let j = 0; return { y: Array.from({ length: N }, (_, i) => { while (j < D.length - 1 && D[j] < all * i / (N - 1)) j++; return y(S[j]); }), at: 1 };
  }
  show() {
    const A = this.a, U = A.ui, r = A.result, b = A.best0 || {}, f = A.fig, id = A.log?.info.id, kept = rides().some(q => q.id === id), web = U.host === 'web', d = new Date(A.realNow?.() ?? Date.now()); this.open = true; this.pics = []; this.i = 0; this.rows = A.grp != null ? this.table() : null; this.key = '';
    { const w = tl(A.st?.n || 'Free roam'), p = tl(RT.n); this.name = w.includes(p) ? w : `${w}, ${p}`; }; this.when = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); this.stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${(r ? fmtTime(r.t) : hms(f.t)).replace(/\W/g, '-')}`;
    this.data = { nick: U.s.nick, name: this.name, time: r ? short(r.t) : hms(f.t), when: this.when, stats: [[km(f.m), 'km', tl('Distance')], [f.up, 'm', tl('Climbed')], [f.w, 'W', tl('Average power')], [(f.m / Math.max(1, f.t) * 3.6).toFixed(1), 'km/h', tl('Average speed')]], prof: this.profile() };
    let canS = false; try { canS = web && !!navigator.canShare?.({ files: [new File([new Uint8Array(1)], 'a.jpg', { type: 'image/jpeg' })] }); } catch { } const canD = web || !!U.dl, none = r ? '' : ` data-none="${tl(A.log ? 'Rides under 30 seconds are not kept.' : 'No trainer was connected, so there is no ride file.')}"`;
    const head = !r ? 'Ride ended' : b.best ? b.old ? 'New personal best' : 'First time on this stage' : 'Finished', better = !r || !b.old ? '' : b.best ? tl('. {n} s faster than before', { n: (b.old - r.t).toFixed(3) }) : tl('. Your best is {t}', { t: fmtTime(b.old) });
    U.modal(`<div class="end"><div class="e1"><h2 id="eH" data-nt>${tl(head)}</h2><p id="eP" data-nt>${this.name}${better}</p>${this.rows ? '<div id="eL" data-nt></div>' : `<div class="big">${r ? fmtTime(r.t) : hms(f.t)}</div>`}</div>
      <div class="e2"><div id="eF"><img id="eI" alt="" hidden><div id="eW" role="status">Taking your photos…</div></div><div id="eT" style="--n:${this.rows?.length > 1 ? 5 : 4}" hidden></div><div class="btns">${canS ? '<button data-m="share" class="pri" disabled>Share photo</button>' : ''}${canD ? `<button data-m="save" data-n="Save photo" ${canS ? '' : 'class="pri"'} disabled>Save photo</button>` : ''}</div><p class="note" id="mN" role="status">${canS ? '' : canD ? 'Save the photo, then post it anywhere you like.' : 'Press and hold, or right-click, the photo to save it.'}</p></div>
      <div class="e3">${this.rows ? '<h3>Your ride</h3>' : ''}${A.sum}${this.zones()}${A.log || !r ? `<div id="mS" data-v="${id}"${none} role="status"></div>` : ''}<div class="btns">${canD && (r ? A.log?.n > 1 : kept) ? '<button data-m="fit">Save ride file</button>' : ''}<button data-m="copy">Copy text</button>${A.room ? '' : '<button data-m="again">Ride again</button>'}<button data-m="menu">${A.room ? 'Back to the room' : 'Menu'}</button></div>${!r && kept ? '<p class="note">You also find this ride under My rides.</p>' : ''}${A.segTable()}</div></div>`, (k, el) => this.press(k, el));
    if (this.rows) this.update(); U.strava(); this.photos();
  }
  async press(k, el) {
    const A = this.a, U = A.ui, p = this.pics[this.i], say = m => { const e = $('mN'); if (e) e.textContent = tl(m); };
    if (k.startsWith('p-')) this.look(+k.slice(2)); else if (k === 'again') { this.open = false; U.close(); A.start(); } else if (k === 'menu') { this.open = false; U.close(); A.toMenu(); } else if (k === 'send') A.strava.queue(el.dataset.v); else if (k === 'link') A.strava.connect(el.dataset.v);
    else if (k === 'copy') { const w = this.words(); try { await navigator.clipboard.writeText(w); el.textContent = tl('Copied'); } catch { say(w); } }
    else if (k === 'share' && p) { try { await navigator.share({ files: [p.file], text: this.words() }); } catch (e) { if (e.name !== 'AbortError') say('Sharing did not work here. Press and hold the photo to save it instead.'); } }
    else if (k === 'save' && p) { try { await U.put(p.file); el.textContent = tl('Saved'); } catch { say('The photo was not saved. Press and hold it to save it instead.'); } }
    else if (k === 'fit') { if (await U.fit(A.log.info, A.log.rows)) { el.textContent = tl('Saved'); say('Upload the file at strava.com/upload. It counts as a virtual ride.'); if ($('mN')) U.tail($('mN')); } else say('The ride file was not saved. Try again.'); }
  }
}
