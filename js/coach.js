// The ride coach: short spoken lines in Malaysian English, Malay and Cantonese, now and then along the way. The clips are in audio/coach.
const V = 2, DIR = 'audio/coach/'; // raise V when a clip changes, so browsers fetch it again
// x: { climb, before: still ahead of the mountain, left: metres to the finish or the top, prog: 0 to 1 of its climb, top: it ends on the summit, jerai: on that mountain, t: seconds ridden }
const late = x => x.left < 2500 && x.prog > .6 && x.climb;
export const LINES = {
  e1: ['Relax dulu. Simpan kaki tu, the mountain is waiting.', x => x.before],
  e2: ['Control your cadence. Keep it steady, jangan rushing.', x => !x.climb],
  e3: ['Hey, remember your loading before the climb! Makan sikit dulu.', x => x.before],
  e4: ['Rhythm dah cantik! Hold it right there.', x => !x.climb],
  e5: ['慢慢嚟，唔使急。 Warm up properly first, then we climb.', x => x.before && x.t < 480],
  c1: ['Okay, here it comes! Cari gear yang selesa, and settle in.', () => false], // only as a climb begins
  c2: ['Jangan tengok puncak. Just win the next corner!', x => x.climb && x.left > 1000],
  c3: ['Your legs are talking. Tak payah jawab!', x => x.climb],
  c4: ['Slow tak apa. Just don’t stop, boleh?', x => x.climb],
  c5: ['頂住啊！ One more turn of the pedals, then one more!', x => x.climb],
  c6: ['Tarik nafas… hembus. Let the pain go.', x => x.climb],
  c7: ['This is the part you came for. Jom!', x => x.climb],
  c8: ['Jerai takkan jadi senang. YOU yang jadi lagi kuat!', x => x.climb && x.jerai],
  c9: ['加油呀，頂硬上！ Strong and steady, boss!', x => x.climb],
  c10: ['You pernah buat benda lagi susah than this bukit. Boleh punya!', x => x.climb],
  t1: ['Dah lebih separuh! Keep pushing, jangan berhenti!', x => x.climb && x.prog > .52 && x.prog < .75],
  t2: ['Dah boleh bau puncak dah! Don’t let go now!', x => late(x) && x.top && x.left < 1800],
  t3: ['Habiskan semua tenaga! Nothing to save it for!', x => late(x) && x.left < 700],
  t4: ['就快到喇！ Last stretch, make it one to remember!', x => late(x) && x.left < 900],
  t5: ['Look how far you’ve climbed. Sikit lagi, habiskan!', x => late(x)]
};
const pick = a => a[Math.random() * a.length | 0], between = (a, b) => a + Math.random() * (b - a);
export class Coach {
  constructor(snd, show) { this.snd = snd; this.show = show; this.buf = {}; this.reset(); }
  reset() { this.stop(); this.wait = between(40, 65); this.used = []; this.flat = 0; this.climb = null; this.begin = false; }
  get talking() { return !!this.src; }
  hush(s) { this.wait = Math.max(this.wait, s); } // something else has just been said or shown
  clip(k) { return this.buf[k] ||= fetch(`${DIR}${k}.mp3?v=${V}`).then(r => { if (!r.ok) throw new Error(k + ' ' + r.status); return r.arrayBuffer(); }).then(b => this.snd.c.decodeAudioData(b)).catch(e => { delete this.buf[k]; throw e; }); }
  async load() { if (this.snd.ok) for (const k in LINES) try { await this.clip(k); } catch { return; } } // one after another, so a ride can start on a slow line
  // a line that suits this moment: one of the few made for it first, otherwise any that has not been heard lately
  next(x) { const ok = Object.keys(LINES).filter(k => LINES[k][1](x)), rare = ok.filter(k => k[0] === 't' && !this.used.includes(k)); if (rare.length) return pick(rare); const pool = ok.filter(k => k[0] !== 't'); pool.sort((a, b) => this.used.lastIndexOf(a) - this.used.lastIndexOf(b)); return pick(pool.slice(0, Math.ceil(pool.length / 2))); }
  // on: riding with the coach switched on. x as above, with grade: the slope of the last seconds
  update(dt, on, x) {
    if (!on) { if (this.src) this.stop(); return; } if (this.climb == null) this.climb = x.grade > .035; const was = this.climb; this.climb = x.grade > (was ? .02 : .035); x.climb = this.climb;
    if (this.climb && !was && this.flat > 120 && x.left < 1e5) this.begin = true; if (!this.climb) { this.begin = false; this.flat += dt; } else if (this.flat && x.grade > .035) this.flat = 0;
    if (this.src || x.grade < -.02) return; this.wait -= dt; if (this.begin && this.wait > 9) this.wait = 9; if (this.wait > 0) return; // downhill he keeps quiet
    const k = this.begin ? 'c1' : this.next(x); this.begin = false; this.wait = x.left < 2500 && x.climb ? between(70, 110) : x.climb ? between(140, 230) : between(80, 130); if (k) this.say(k);
  }
  async say(k) {
    this.used.push(k); if (!this.snd.ok) return; const id = this.id = (this.id || 0) + 1; let b; try { b = await this.clip(k); } catch (e) { console.warn('coach', e); return; } if (id !== this.id) return;
    this.stop(); this.id = id; const s = this.src = this.snd.c.createBufferSource(); s.buffer = b; s.connect(this.snd.vbus); s.onended = () => { if (this.src === s) this.src = null; }; s.start(); this.show(LINES[k][0], b.duration * 1000 + 1200);
  }
  stop() { const s = this.src; this.src = null; this.id = (this.id || 0) + 1; if (s) try { s.stop(); } catch { } }
}
