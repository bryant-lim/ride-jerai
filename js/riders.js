// The other people in a room. Each browser rides only its own bike and sends where it is about ten times a second;
// between those messages the others are carried forward along the road, so everyone is drawn where they are now, not where they were.
// Riders pass through each other. Everyone has a line of their own across the lane, so a group rides side by side.
import * as THREE from 'three';
import { Bike } from './bike.js';
import { clamp, damp, smooth, wrapPi } from './util.js';
export const LINES = [-1.95, -1.4, -2.5, -.85, -3.05, -.3]; // metres left of the centre line, by place in the room
const F = { down: 1, light: 2 }, G = 9.81, TURN = 2 * Math.PI, SEEN = 420, FINE = 55, QUIET = 2500; // metres: how far a rider is drawn, and how far with every small part; ms of silence before a rider stands still
const r2 = (v, k = 100) => Math.round(v * k) / k, wrap = a => (a % TURN + TURN) % TURN;
export class Riders {
  constructor(road, scene, atm, box) { Object.assign(this, { road, scene, atm, box }); this.all = []; this.spare = []; this.w = new THREE.Vector3(); this.o = {}; this.q = {}; }
  make() { const b = new Bike(false, true), small = []; b.group.visible = false; b.group.traverse(e => { if (!e.isMesh) return; e.receiveShadow = false; const g = e.geometry; if ((g.index ? g.index.count : g.attributes.position.count) < 2100) { small.push(e); e.castShadow = false; } }); this.scene.add(b.group); this.atm.useEnv(...b.mats()); return { b, small }; }
  warm() { if (!this.spare.length && !this.all.length) this.spare.push(this.make()); } // the first one takes a moment to build: do that in the menu
  // keep one bike per rider on the road; players: [{ id, slot, nick, color, gear, no }]
  sync(players) {
    for (const c of [...this.all]) if (!players.some(p => p.id === c.id)) { c.b.group.visible = false; c.tag.remove(); this.spare.push({ b: c.b, small: c.small }); this.all.splice(this.all.indexOf(c), 1); }
    for (const p of players) {
      let c = this.all.find(q => q.id === p.id); if (!c) { const tag = document.createElement('div'); tag.className = 'tag'; tag.hidden = true; this.box.append(tag); c = { id: p.id, ...(this.spare.pop() || this.make()), tag, near: true, wt: 0 }; for (const e of c.small) e.visible = true; this.all.push(c); this.wipe(c); }
      const k = [p.color, p.nick, p.gear, p.no].join(); if (c.k !== k) { c.k = k; c.nick = p.nick; c.col = p.color; c.b.colour(p.color, p.nick, p.gear, p.no || 0); c.label = ''; }
    }
  }
  wipe(c) { Object.assign(c, { p: null, s: null, d: 0, u: 0, at: 0, err: 0, turn: 0, roll: 0, push: 0, gone: 0, w: 0 }); c.b.group.visible = false; c.tag.hidden = true; }
  park() { for (const c of this.all) this.wipe(c); } // forget old positions before a new start
  clear() { this.sync([]); }
  // our own bike as a message: see LIM in net.js
  static pack(now, v, R, lit) { return [Math.round(now), r2(v.s), r2(clamp(v.d, -5, 5)), r2(clamp(v.vx, 0, 45)), r2(wrap(R.crank)), Math.round(clamp(R.rpm, 0, 260)), Math.round(clamp(R.w, 0, 3000)), r2(R.seat), r2(R.out), (R.dir < 0 ? F.down : 0) + (lit ? F.light : 0)]; }
  ahead(p, now) { const t = clamp((now - p[0]) / 1000, 0, 1); return [p[1] + (p[9] & F.down ? -1 : 1) * p[3] * t, p[4] + p[5] / 60 * TURN * t]; }
  got(id, p, now) { // the jump between where we drew a rider and where they are is worked off over the next moments
    const c = this.all.find(q => q.id === id); if (!c || c.p && p[0] <= c.p[0]) return; const had = c.p && c.s != null; c.p = p; c.at = now; const [s, a] = this.ahead(p, now); c.err = had && Math.abs(c.s - s) < 12 ? c.s - s : 0; c.turn = had ? wrapPi(c.crank - a) : 0; if (!had || Math.abs(c.d - p[2]) > 4) c.d = p[2];
  }
  update(dt, v, now, t) {
    const R = this.road, o = this.o;
    for (const c of this.all) {
      const p = c.p; if (!p) continue; c.away = now - c.at > QUIET; const [s, a] = this.ahead(p, now), k = Math.exp(-5 * dt), D = p[9] & F.down ? -1 : 1, B = c.b.group; c.err *= k; c.turn *= k; c.u = c.away ? 0 : p[3];
      c.s = clamp(s + c.err, R.s0 + 1, R.len - 1); c.crank = a + c.turn; c.d = damp(c.d, p[2], 3, dt); c.dir = D; c.w = damp(c.w, c.away ? 0 : p[6], 3, dt); c.gone = p[7] > 0 ? c.gone + c.u * dt : 0; R.at(c.s, o); const far = Math.abs(c.s - v.s);
      B.visible = far < SEEN; if (!B.visible) continue; const near = far < FINE; if (near !== c.near) { c.near = near; for (const e of c.small) e.visible = near; }
      const X = o.x - o.tz * c.d, Z = o.z + o.tx * c.d, q = R.wheels(X, Z, o.tx * D, o.tz * D, c.s, this.q); B.position.set(X, q.y, Z); c.roll = damp(c.roll, Math.atan(c.u * c.u * o.k * D / G), 5, dt); c.push = damp(c.push, p[5] > 5 && !c.away ? clamp(.35 + c.w / 260, .35, 1.5) * smooth(5, 40, p[5]) : 0, 3, dt);
      if (near || (c.skip = !c.skip)) c.lean = c.b.pose(c.crank, c.s * D, { m: p[7], out: p[8], load: c.push, t: t + c.id * 1.7, gone: c.gone, look: clamp(-o.k * D * 4, -.3, .3) }); B.rotation.set(-Math.atan(q.g), Math.atan2(o.tx * D, o.tz * D), c.roll - (c.lean || 0)); c.b.lights(!!(p[9] & F.light), t + c.id * .37);
    }
  }
  tags(cam, w, h, show, dt) { // name and watts float above each rider
    const put = []; // a name never covers another: it moves up instead
    for (const c of this.all) {
      const e = c.tag; let ok = show && c.p && c.b.group.visible; if (ok) { const q = c.b.group.position, p = this.w.set(q.x, q.y + 1.92, q.z), d = p.distanceTo(cam.position); p.project(cam); ok = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 && d < 260; if (ok) { const X = (p.x + 1) / 2 * w, W = 10 + (c.label || '').length * 4; let Y = (1 - p.y) / 2 * h; for (let i = 0; i < 6; i++) for (const q of put) if (Math.abs(q[0] - X) < q[2] + W && Math.abs(q[1] - Y) < 27) Y = q[1] - 27; put.push([X, Y, W]); e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)`; e.style.opacity = (smooth(260, 160, d) * (c.away ? .45 : 1)).toFixed(2); } }
      if (e.hidden === ok) e.hidden = !ok; if ((c.wt -= dt) < 0) { c.wt = .5; const l = c.nick + (c.away ? '' : `  ${Math.round(c.w)} W`); if (l !== c.label) e.textContent = c.label = l; }
    }
  }
}
