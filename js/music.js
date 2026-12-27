// Soft music for the menus: connecting, choosing a route, the settings. It fades out when a ride starts and comes back afterwards.
const SRC = 'audio/menu.mp3?v=1', A = 21.55, B = 79.1536, LEVEL = .42; // the seconds between which it goes round: 24 whole bars, joined by a crossfade in the file itself
export class Music {
  // want: true while there is a menu on the screen and the music is switched on
  constructor(snd, want) { this.snd = snd; this.want = want; this.src = null; const go = () => this.sync(true); for (const e of ['pointerdown', 'pointerup', 'click', 'keydown']) document.addEventListener(e, go, { capture: true }); document.addEventListener('visibilitychange', () => this.sync()); }
  // Browsers allow sound only after the first tap or key, unless the person has allowed it for this site. So the song is made ready beforehand: it plays at once where it may, and otherwise from the first tap anywhere.
  early() { if (this.want() && !document.hidden) { this.snd.start(); this.sync(); } }
  // tap: this call comes from one
  sync(tap) {
    const on = this.want() && !document.hidden; if (!on) return this.fade(); if (tap && (!this.snd.ok || this.snd.c.state !== 'running')) { this.snd.start(); }
    if (this.snd.ok && !this.src && !this.busy) this.play();
  }
  async play() {
    this.busy = true; let b; try { b = await fetch(SRC).then(r => { if (!r.ok) throw new Error('music ' + r.status); return r.arrayBuffer(); }).then(d => this.snd.c.decodeAudioData(d)); } catch (e) { console.warn(e); this.dead = (this.dead || 0) + 1; if (this.dead < 3) this.busy = false; return; } this.busy = false; if (!this.want() || document.hidden || this.src) return;
    const c = this.snd.c, s = c.createBufferSource(), g = c.createGain(), n = c.currentTime; s.buffer = b; s.loop = true; s.loopStart = A; s.loopEnd = B; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(LEVEL, n + 1.8); s.connect(g).connect(this.snd.vbus); s.start(0, this.at || 0); this.src = s; this.g = g; this.t0 = n - (this.at || 0);
  }
  // the decoded song is large, so it is let go of; it goes on from the same place next time
  fade() { const s = this.src; if (!s) return; this.src = null; const c = this.snd.c, n = c.currentTime, p = n - this.t0; this.at = p < B ? p : A + (p - A) % (B - A); const g = this.g.gain; g.cancelScheduledValues(n); g.setValueAtTime(g.value, n); g.linearRampToValueAtTime(0, n + 1); s.stop(n + 1.05); s.onended = () => s.disconnect(); }
}
