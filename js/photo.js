// The photo shoot at the end of a ride: a few posed pictures where the rider stopped, with the result written on them.
// The same engine draws them once more from a photographer's place on the road, at a fixed size, whatever the size of the screen.
import * as THREE from 'three';
import { G } from './atmos.js';
import { READY, LANE } from './ride.js';
import { clamp } from './util.js';
export const W = 1080, H = 1350; // 4:5, the tallest picture a feed shows in full
// where the camera stands: metres ahead of the rider, towards the middle of the road, above it; where it looks: ahead, height; its angle; and how the rider sits
const RIDE = { m: 1, load: .8 }, STAND = { m: 0 };
const POSES = [
  { f: 3.9, r: 1.55, h: .8, tf: 0, th: -.18, fov: 49, o: RIDE, crank: READY + .5 },
  { f: .25, r: 4.3, h: 1, tf: .02, th: -.18, fov: 46, o: RIDE, crank: READY },
  { f: -3.7, r: 1.5, h: 1.75, tf: .9, th: -.42, fov: 53, o: { m: 1, load: 1, out: 1 }, crank: READY - .9 },
  { f: 3.1, r: 2.3, h: 1.45, tf: 0, th: -.16, fov: 49, o: STAND, crank: READY },
];
const LINEUP = [[0, 0], [0, -.95], [0, .95], [-2.3, -.65], [-2.3, .65], [-4.4, 0]]; // metres ahead, and to the right, by place on the leaderboard: all in their own lane, the winner in front in the middle
const right = (tx, tz) => [-tz, tx];

function stand(road, bike, s, d, D, crank, o, t) { // a bike and its rider on the road, posed
  const p = road.at(s, {}), X = p.x - p.tz * d, Z = p.z + p.tx * d, q = road.wheels(X, Z, p.tx * D, p.tz * D, s, {}), lean = bike.pose(crank, s * D, { gone: 0, look: 0, t, ...o }), g = bike.group;
  g.position.set(X, q.y, Z); g.rotation.set(-Math.atan(q.g), Math.atan2(p.tx * D, p.tz * D), -(lean || 0)); g.visible = true; g.updateMatrixWorld(true); return { x: X, y: q.y, z: Z, fx: p.tx * D, fz: p.tz * D };
}
export class Shoot {
  constructor(app) { this.a = app; this.cam = new THREE.PerspectiveCamera(50, W / H, .15, 9000); }
  // the place: a little back from either end of the road, so there is road for the camera too
  spot(s) { const R = this.a.road; return clamp(s, R.s0 + 14, R.len - 14); }
  frame(at, c, s) { // one picture, seen from c, of the rider standing at `at`
    const A = this.a, R = A.road, cam = this.cam, [rx, rz] = right(at.fx, at.fz), P = cam.position; { const q = c.r + (c.side || 0); P.set(at.x + at.fx * c.f + rx * q, 0, at.z + at.fz * c.f + rz * q); };
    const j = R.project(P.x, P.z, s), e = R.at(j.s, {}), d = clamp(j.d, -e.wl + .4, e.wr - .4); P.x -= -e.tz * (j.d - d); P.z -= e.tx * (j.d - d); P.y = Math.max(at.y + c.h, R.height(j.s, d) + .45); /* never behind the wall or in the ground */
    const q = c.side || 0, T = new THREE.Vector3(at.x + at.fx * c.tf + rx * q, at.y + c.th + .5, at.z + at.fz * c.tf + rz * q); cam.fov = c.fov; cam.lookAt(T); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const C = G.uCut.value, dx = at.x - P.x, dy = at.y + .7 - P.y, dz = at.z - P.z, l = Math.hypot(dx, dy, dz) || 1; C.set(dx / l, dy / l, dz / l, Math.max(0, l - 1.5)); // leaves in front of the lens step aside
    A.atm.update(0, A.now(), P, A.car.group.position, A.cv); const u = A.post.f.uniforms; u.shut.value = 0; u.lens.value = 0; u.exp.value = A.atm.exposure * (1 + .8 * A.atm.night);
    this.lamp(at, c, rx, rz); A.post.render(cam); const k = document.createElement('canvas'); k.width = W; k.height = H; k.getContext('2d').drawImage(A.ren.domElement, 0, 0, W, H); return k;
  }
  lamp(at, c, rx, rz) { // after dark the photographer brings lights: two of the street lamps, for the length of the picture
    const A = this.a, k = A.atm.night, L = A.props.posts; if (k < .05) return; A.car.spot && (A.car.spot.intensity = 0); const P = this.cam.position, lx = P.x - at.x, lz = P.z - at.z, m = Math.hypot(lx, lz) || 1, put = (l, a, b, h, i) => { l.position.set(at.x + lx / m * a - lz / m * b, at.y + h, at.z + lz / m * a + lx / m * b); l.color.set(0xfff0dc); l.intensity = i * k; }; put(L[0], 4.6, 1.6, 3.6, 34); if (L[1]) put(L[1], -2.6, -2.4, 4.2, 18);
  }
  open() { const A = this.a; this.lit = [A.car.spot?.intensity, ...A.props.posts.map(l => [l, l.position.clone(), l.color.getHex(), l.intensity])]; A.ren.setPixelRatio(1); A.ren.setSize(W, H, false); A.post.size(W, H, 1); A.bike.first(false); for (const c of A.riders.all) c.b.group.visible = false; }
  close() { const A = this.a, [s, ...L] = this.lit; if (A.car.spot) A.car.spot.intensity = s; for (const [l, p, c, i] of L) { l.position.copy(p); l.color.setHex(c); l.intensity = i; } A.bike.first(A.ride && A.camI === 1 && A.state === 'drive'); A.size(); A.redraw(); }
  get poses() { return POSES.length; }
  solo(s0, D, i) { const A = this.a, s = this.spot(s0), p = POSES[i]; this.open(); try { const at = stand(A.road, A.bike, s, LANE * D, D, p.crank, p.o, A.t); A.bike.lights(A.low, 0); return this.frame(at, p, s); } finally { this.close(); } }
  // everyone of a group ride: L in the order of the leaderboard, { id, nick, color, gear }, me: our own id
  group(s0, D, L, me) {
    const A = this.a, s = this.spot(s0); A.riders.sync(L.filter(p => p.id !== me)); this.open();
    try {
      let at; L.slice(0, LINEUP.length).forEach((p, i) => { const [f, r] = LINEUP[i], c = A.riders.all.find(q => q.id === p.id), b = p.id === me ? A.bike : c?.b; if (!b) return; if (c) { c.near = true; for (const e of c.small) e.visible = true; } const x = stand(A.road, b, s + f * D, (LANE + r) * D, D, READY, STAND, A.t + i * 1.7); b.lights(A.low, .2 + i * .2); if (!i) at = x; });
      const n = Math.min(L.length, LINEUP.length), c = n > 3 ? { f: 5.7, r: 0, h: 3.5, tf: -1, th: n > 5 ? -.95 : -.8, fov: 50 } : n > 2 ? { f: 5.1, r: .4, h: 1.5, tf: 0, th: -.12, fov: 50 } : { f: 4.4, r: .1, h: 1.35, tf: 0, th: -.1, fov: 48 }; return this.frame(at, { ...c, side: n === 2 ? -.48 : 0 }, s);
    } finally { A.mates(); this.close(); }
  }
}
// ---- the result, written on a picture ----
const font = (x, w, s) => { x.font = `${w} ${s}px Figtree, system-ui, sans-serif`; };
const fit = (x, w, s, txt, max) => { do font(x, w, s); while (x.measureText(txt).width > max && (s -= 2) > 14); };
function base(photo, dark) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); if (photo) x.drawImage(photo, 0, 0); else { x.fillStyle = '#1b2733'; x.fillRect(0, 0, W, H); }
  let g = x.createLinearGradient(0, H - dark, 0, H); g.addColorStop(0, 'rgba(8,12,18,0)'); g.addColorStop(.42, 'rgba(8,12,18,.62)'); g.addColorStop(1, 'rgba(8,12,18,.93)'); x.fillStyle = g; x.fillRect(0, H - dark, W, dark);
  g = x.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, 'rgba(8,12,18,.55)'); g.addColorStop(1, 'rgba(8,12,18,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 220); return [c, x];
}
function top(x, when) { x.fillStyle = '#fff'; font(x, 800, 52); x.fillText('Kayuh', 60, 104); x.textAlign = 'right'; font(x, 600, 30); x.fillText(when, W - 60, 100); x.textAlign = 'left'; }
// d: { nick, name, km, time, when, stats: [[value, unit, label]], prof: { y: heights along the way, at: how far of it was ridden, 0 to 1 } }
export function card(photo, d) {
  const [c, x] = base(photo, 640); top(x, d.when); x.fillStyle = '#fff'; fit(x, 700, 42, d.nick, W - 120); x.fillText(d.nick, 60, 916); x.fillStyle = '#d5dde6'; fit(x, 500, 32, d.name, W - 120); x.fillText(d.name, 60, 960);
  x.fillStyle = '#fff'; fit(x, 800, 156, d.time, W - 120); x.fillText(d.time, 52, 1104); d.stats.slice(0, 4).forEach(([v, u, n], i) => { const X = 60 + i * 246; font(x, 700, 50); x.fillStyle = '#fff'; x.fillText(v, X, 1184); const w = x.measureText(v).width; font(x, 600, 27); x.fillText(u, X + w + 8, 1184); font(x, 500, 25); x.fillStyle = '#c3ccd6'; x.fillText(n, X, 1220); });
  const P = d.prof; if (P && Math.max(...P.y) - Math.min(...P.y) > 8) { const lo = Math.min(...P.y), hi = Math.max(...P.y, lo + 20), X = i => 60 + i / (P.y.length - 1) * (W - 380), Y = v => 1306 - (v - lo) / (hi - lo) * 52, draw = (n, col) => { x.beginPath(); x.moveTo(60, 1310); let e = 60; for (let i = 0; i < P.y.length && i / (P.y.length - 1) <= n + 1e-6; i++) x.lineTo(e = X(i), Y(P.y[i])); x.lineTo(e, 1310); x.closePath(); x.fillStyle = col; x.fill(); }; draw(1, 'rgba(255,255,255,.34)'); draw(P.at, '#4d7bff'); }
  x.fillStyle = '#fff'; font(x, 600, 28); x.textAlign = 'right'; x.fillText('kayuh.aidaya.my', W - 60, 1308); x.textAlign = 'left'; return c;
}
// d: { name, when, rows: [{ place, nick, color, time, note, me }] }
export function groupCard(photo, d) {
  const n = d.rows.length, h = 66, y0 = H - 92 - n * h, [c, x] = base(photo, Math.min(H - 200, n * h + 440)); top(x, d.when); x.fillStyle = '#fff'; font(x, 800, 58); x.fillText('Group ride', 60, y0 - 74); x.fillStyle = '#d5dde6'; fit(x, 500, 32, d.name, W - 120); x.fillText(d.name, 60, y0 - 28);
  d.rows.forEach((r, i) => { const y = y0 + i * h; x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(60, y, W - 120, 1.5); x.fillStyle = '#fff'; font(x, 700, 34); x.fillText(r.place || '', 60, y + 45); x.beginPath(); x.arc(122, y + 33, 13, 0, 7); x.fillStyle = r.color; x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.8)'; x.stroke(); x.textAlign = 'right'; x.fillStyle = '#fff'; font(x, 700, 36); x.fillText(r.time, W - 60, y + 46); const tw = x.measureText(r.time).width; x.fillStyle = '#c3ccd6'; font(x, 500, 26); x.fillText(r.note, W - 78 - tw, y + 45); const nw = x.measureText(r.note).width; x.textAlign = 'left'; x.fillStyle = '#fff'; fit(x, 700, 36, r.nick, W - 60 - 154 - tw - nw - 50); x.fillText(r.nick, 154, y + 46); });
  font(x, 600, 28); x.textAlign = 'right'; x.fillText('kayuh.aidaya.my', W - 60, H - 38); x.textAlign = 'left'; return c;
}
export const fileOf = (canvas, name) => { const b = atob(canvas.toDataURL('image/jpeg', .9).split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new File([a], name, { type: 'image/jpeg' }); };
