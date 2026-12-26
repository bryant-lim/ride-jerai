// The cyclist: a sculpted body in race kit, with legs that bend as one skin. Axes match the bike: +z forward, +x left, y up.
import * as THREE from 'three';
import { canvas } from './util.js';
import { sculpt, Sweep, ball, limb, mix } from './sculpt.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, lin = (T, t) => { let i = 1; while (i < T.length - 1 && T[i][0] < t) i++; const a = T[i - 1], b = T[i], k = sm(a[0], b[0], t); return a.slice(1).map((v, q) => v + (b[q + 1] - v) * k); };
const HIP = [.088, 1.035, -.25], THIGH = .435, SHIN = .425, SHO = [.176, 1.375, .185], WRIST = [.212, 1.012, .452];
export const HOOD = [.205, .955, .49]; // where the hands rest on the bars
const A0 = [1.02, -.25], AL = Math.hypot(.41, .45), AY = .41 / AL, AZ = .45 / AL, W = .58; // line of the back, from the hips to the collar
export const joint = (ay, az, by, bz, l1, l2, sg) => { const dy = by - ay, dz = bz - az, d = Math.min(Math.hypot(dy, dz), l1 + l2 - .001), q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)) * sg, k = Math.hypot(dy, dz), uy = dy / k, uz = dz / k; return [ay + uy * q + uz * h, az + uz * q - uy * h]; };
const EL = (() => { const [y, z] = joint(SHO[1], SHO[2], WRIST[1], WRIST[2], .285, .265, -1); return [.236, y, z]; })();

function torso(x, y, z) {
  const X = Math.abs(x), q = X / 1.42; let d = limb(q, y, z, [0, 1.06, -.235], [0, 1.2, -.155], .097, .093); d = mix(d, limb(q, y, z, [0, 1.2, -.155], [0, 1.325, .015], .093, .112), .06); d = mix(d, limb(q, y, z, [0, 1.325, .015], [0, 1.372, .15], .112, .084), .06);
  d = mix(d, limb(X, y, z, [.085, 1.235, -.075], [.135, 1.352, .10], .062, .066), .05); d = mix(d, limb(X, y, z, [.03, 1.42, .165], [.15, 1.4, .175], .042, .046), .06); // the back's broad muscles, then the shoulders' top
  const S = .66, end = SHO.map((v, i) => v + (EL[i] - v) * S), n = SHO.map((v, i) => (EL[i] - v) / .29), cut = (X - end[0]) * n[0] + (y - end[1]) * n[1] + (z - end[2]) * n[2]; let a = mix(ball(X, y, z, SHO, [.062, .062, .062]), limb(X, y, z, SHO, EL, .058, .049), .04); d = mix(d, Math.max(a, cut), .045);
  const v = ((y - A0[0]) * AY + (z - A0[1]) * AZ) / AL, back = (y - A0[0]) * AZ - (z - A0[1]) * AY; if (back > 0) { const p = sm(.10, .13, v) * sm(.375, .35, v), c = X < .046 ? X : X - .094, w = sm(.047, .036, Math.abs(c)); d -= p * w * .0075; d += .004 * Math.exp(-((X / .014) ** 2)) * sm(.3, .5, v) * sm(.95, .8, v); } // three pockets; the hollow of the spine
  d += .0016 * Math.sin(v * 62 + X * 26) * sm(.42, .28, v) * sm(.0, .1, v) * (back > 0 ? .4 : 1); return Math.max(d, .045 - v, (v - 1.0) - .0 * X); // small folds at the waist, a cut hem and collar
}
function hips(x, y, z) {
  const X = Math.abs(x); let d = ball(x, y, z, [0, 1.06, -.24], [.136, .1, .1]); d = mix(d, limb(X, y, z, [.068, 1.03, -.283], [.074, 1.005, -.258], .078, .077), .045); d = mix(d, limb(X, y, z, [.085, 1.06, -.235], HIP, .074, .078), .05); return mix(d, limb(X / 1.42, y, z, [0, 1.08, -.225], [0, 1.18, -.165], .09, .088), .04);
}
function head(x, y, z) {
  const X = Math.abs(x); let d = ball(x, y, z, [0, 1.585, .315], [.074, .1, .095]); d = mix(d, ball(x, y, z, [0, 1.525, .36], [.05, .05, .052]), .05); d = mix(d, limb(x, y, z, [0, 1.572, .41], [0, 1.55, .427], .008, .013), .022); d = mix(d, limb(x, y, z, [-.017, 1.5205, .404], [.017, 1.5205, .404], .0075, .0075), .008); d = mix(d, limb(x, y, z, [-.013, 1.509, .402], [.013, 1.509, .402], .0075, .0075), .008); d = mix(d, ball(x, y, z, [0, 1.487, .39], [.024, .017, .018]), .03); // skull, jaw, nose, lips
  d = mix(d, limb(X, y, z, [.02, 1.6, .398], [.045, 1.602, .385], .01, .01), .02); d = mix(d, ball(X, y, z, [.077, 1.558, .305], [.009, .029, .018]), .01); d = mix(d, limb(x, y, z, [0, 1.38, .165], [0, 1.52, .3], .058, .053), .035); return mix(d, limb(X, y, z, [.03, 1.4, .15], [.022, 1.52, .245], .026, .02), .03);
}
const HC = [0, 1.612, .302], tilt = .2, ct = Math.cos(tilt), st = Math.sin(tilt); // the helmet sits tipped forward a little
const local = (y, z) => { const a = y - HC[1], b = z - HC[2]; return [a * ct + b * st, b * ct - a * st]; };
function helmet(x, y, z) {
  const [v, w] = local(y, z), X = Math.abs(x), out = ball(x, v, w, [0, 0, w > 0 ? 0 : -.004], [.093, .083, w > 0 ? .13 : .142]), inn = ball(x, v, w, [0, 0, 0], [.079, .068, .117]), rim = -.03 + .014 * sm(.02, .12, w) - .02 * sm(-.05, -.12, w); let d = Math.max(out, -inn, rim - v);
  for (const [c, a, b, h] of [[0, -.085, .1, .0085], [.031, -.105, .095, .0095], [.059, -.085, .068, .0085]]) { const mid = c * (1 - .28 * (w / .13) ** 2), bar = Math.min(...(c ? [Math.abs(w - .012), Math.abs(w + .052)] : [Math.abs(w + .02)])) - .0075, s = Math.max(Math.abs(X - mid) - h * (1 - .45 * Math.abs(w) / .13), a - w, w - b, -v + .012, -bar); d = Math.max(d, -s - .001); } // vents, with ribs across
  const rear = Math.max(Math.abs(v + .012) - .0085, X - .043, w + .09); return Math.max(d, -rear);
}
function glove(x, y, z) { // x > 0 is outward
  let d = limb(x, y, z, [.004, .062, -.045], [.004, .042, .005], .024, .031); for (let i = 0; i < 4; i++) { const w = -.004 + i * .0165, r = .0098 - (i === 0 ? .0012 : 0); let f = limb(x, y, z, [.012, .043, w], [.034, .022, w + .008], r + .001, r); f = mix(f, limb(x, y, z, [.034, .022, w + .008], [.027, -.012, w + .012], r, r - .001), .006); f = mix(f, limb(x, y, z, [.027, -.012, w + .012], [.008, -.022, w + .01], r - .001, r - .002), .006); d = mix(d, f, .008); }
  return mix(d, mix(limb(x, y, z, [-.012, .045, -.02], [-.031, .018, .008], .014, .0115), limb(x, y, z, [-.031, .018, .008], [-.024, -.004, .026], .0115, .0095), .008), .014);
}
function shoe(x, y, z) { // origin on the pedal axle, sole at y = .012
  const X = x - .004 * sm(-.05, .06, z); let d = limb(X / .9, y, z, [0, .042, -.135], [0, .046, -.05], .031, .036); d = mix(d, limb(X / 1.12, y / 1, z, [0, .043, -.05], [0, .036, .035], .036, .031), .03); d = mix(d, limb(X / 1.2, y, z, [0, .034, .035], [0, .03, .068], .029, .022), .03); d = mix(d, limb(x, y, z, [0, .06, -.115], [0, .096, -.112], .034, .036), .03); return Math.max(d, .012 - y, y - .1 - .1 * (z + .11));
}

// race kit, painted for each colour. Left half of the sheet is the back, right half the front
function kit(c, seams) {
  return canvas(2048, 1024, g => {
    const S = 1024, dark = '#24282e', ink = '#15181c'; g.fillStyle = seams ? '#808080' : dark; g.fillRect(0, 0, 2048, S); const Y = v => S * (1 - v), X = (x, f) => (f ? S : 0) + S * (.5 + x / W); g.lineJoin = 'round';
    for (const f of [0, 1]) {
      g.save(); g.beginPath(); g.rect(f * S, 0, S, S); g.clip(); const poly = (p, col) => { g.fillStyle = col; g.beginPath(); p.forEach(([x, v], i) => g[i ? 'lineTo' : 'moveTo'](X(x, f), Y(v))); g.closePath(); g.fill(); }, line = (p, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); p.forEach(([x, v], i) => g[i ? 'lineTo' : 'moveTo'](X(x, f), Y(v))); g.stroke(); };
      if (!seams) { const h = g.createLinearGradient(0, 0, 0, S); h.addColorStop(0, '#30353c'); h.addColorStop(1, '#1e2227'); g.fillStyle = h; g.fillRect(f * S, 0, S, S);
        // the mountain: ridges climbing across the chest and back
        const ridge = (o, col) => poly([[-.3, .44 + o], [-.17, .56 + o], [-.11, .52 + o], [.0, .7 + o], [.045, .65 + o], [.1, .71 + o], [.3, .5 + o], [.3, .455 + o], [.1, .665 + o], [.045, .605 + o], [0, .655 + o], [-.11, .475 + o], [-.17, .515 + o], [-.3, .395 + o]], col); ridge(-.05, c); ridge(-.125, '#e9edf0'); ridge(-.175, c);
        for (const s of [1, -1]) poly([[s * .3, 0], [s * .125, 0], [s * .118, .3], [s * .145, .5], [s * .3, .5]], ink); g.fillStyle = '#f5f7f8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 118px Figtree, Arial, sans-serif'; g.letterSpacing = '10px'; g.fillText('JERAI', X(0, f), Y(.79)); if (!f) { g.font = '700 40px Figtree, Arial, sans-serif'; g.letterSpacing = '6px'; g.fillText('1177 M', X(0, f), Y(.2)); } else line([[0, 0], [0, 1]], 7, '#0d0f11'); }
      const col = seams ? '#3a3a3a' : 'rgba(0,0,0,.45)'; for (const s of [1, -1]) { line([[s * .118, 0], [s * .115, .3], [s * .145, .55], [s * .165, .72]], 5, col); if (!f) { line([[s * .047, .1], [s * .047, .36]], 5, col); line([[s * .14, .1], [s * .14, .345]], 5, col); } line([[s * .06, 1], [s * .14, .84], [s * .175, .66]], 4, col); } if (!f) line([[-.141, .345], [-.047, .362], [.047, .362], [.141, .345]], 9, col); g.restore();
    }
    if (seams) { g.globalAlpha = .10; for (let i = 0; i < 5200; i++) { g.fillStyle = i % 2 ? '#fff' : '#000'; const x = Math.imul(i, 7919) % 2048, y = Math.imul(i, 104729) % 1024; g.fillRect(Math.abs(x), Math.abs(y), 9, 3); } }
  });
}
const wrap = (geo) => { // lay the kit on the body: straight through from behind, and from the front for the chest
  const p = geo.attributes.position, n = geo.attributes.normal, I = geo.index.array, P = [], N = [], U = [], J = [], seen = new Map(); for (let t = 0; t < I.length; t += 3) { let b = 0; for (let k = 0; k < 3; k++) b += n.getY(I[t + k]) * AZ - n.getZ(I[t + k]) * AY; const f = b < 0 ? 1 : 0; for (let k = 0; k < 3; k++) { const i = I[t + k], q = i * 2 + f; let o = seen.get(q); if (o == null) { o = P.length / 3; seen.set(q, o); const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = ((y - A0[0]) * AY + (z - A0[1]) * AZ) / AL, u = Math.min(.995, Math.max(.005, .5 + (f ? x : -x) / W)); P.push(x, y, z); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push((u + f) / 2, Math.min(.998, Math.max(.002, v))); } J.push(o); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(J); return g;
};
// half width, half depth and forward shift along a leg: 0 hip, 1 knee, 2 ankle
const LEG = [[0, .079, .088, -.004], [.35, .076, .084, .004], [.7, .062, .068, .006], [.9, .053, .058, .004], [1.03, .049, .056, .004], [1.15, .046, .05, -.004], [1.36, .053, .058, -.013], [1.6, .044, .047, -.008], [1.85, .031, .035, -.002], [2, .03, .037, -.002]], ARM = [[0, .046, .05, 0], [.5, .041, .045, 0], [.85, .036, .038, 0], [1, .036, .038, 0], [1.25, .038, .041, 0], [1.6, .031, .032, 0], [2, .026, .023, 0]];
function bend(A, B, C, T, u, grow, out) { // one outline of a limb that runs A, B, C, with a rounded corner at B
  const R = .13, k = u < 1 ? u : u - 1, a = u < 1 ? A : B, b = u < 1 ? B : C, L = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; let c = L(a, b, k), ty = b[1] - a[1], tz = b[2] - a[2]; if (Math.abs(u - 1) < R) { const s = (u - 1 + R) / (2 * R), p = L(A, B, 1 - R), q = L(B, C, R), e = L(p, B, s), f = L(B, q, s); c = L(e, f, s); ty = f[1] - e[1]; tz = f[2] - e[2]; } const l = Math.hypot(ty, tz) || 1, fy = tz / l, fz = -ty / l, [w, d, o] = lin(T, u); return [c[0] + (out || 0), c[1] + fy * o, c[2] + fz * o, fy, fz, w + grow, d + grow];
}
export class Rider {
  constructor(fine = true) {
    const g = this.group = new THREE.Group(), mat = (color, roughness, o) => new THREE.MeshStandardMaterial({ color, roughness, ...o }), k = fine ? 1 : 1.5, M = this.M = { skin: mat(0xa8704c, .52), jersey: mat(0xffffff, .72, { bumpScale: 1.6 }), shorts: mat(0x1b1e23, .66), sock: mat(0x20242a, .85), hem: mat(0x101215, .7), shoe: mat(0xf1f3f4, .32), sole: mat(0x17191c, .5), glove: mat(0x1a1d21, .75), helmet: mat(0xffffff, .24), foam: mat(0x0d0e10, .9), hair: mat(0x17110d, .95), glass: mat(0x0c1014, .08, { metalness: .5 }), strap: mat(0x111316, .8) };
    const add = (geo, m, to = g) => { const e = new THREE.Mesh(geo, m); e.castShadow = true; e.receiveShadow = true; to.add(e); return e; }, tube = (pts, r, m, to, n = 24) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n, r, 8), m, to);
    M.jersey.bumpMap = new THREE.CanvasTexture(kit('#fff', true)); M.jersey.bumpMap.anisotropy = 4; add(wrap(sculpt(torso, [-.3, .98, -.38], [.3, 1.5, .4], .0105 * k)), M.jersey); add(sculpt(hips, [-.2, .9, -.42], [.2, 1.28, -.05], .0105 * k), M.shorts);
    const H = this.head = new THREE.Group(); g.add(H); add(sculpt(head, [-.1, 1.36, .08], [.1, 1.72, .46], .0085 * k), M.skin, H); add(sculpt(helmet, [-.105, 1.54, .14], [.105, 1.72, .46], .0052 * k), M.helmet, H);
    const inner = add(new THREE.SphereGeometry(1, 28, 18, 0, 6.2832, 0, 1.75), M.foam, H); inner.scale.set(.0805, .0695, .1185); inner.position.set(...HC); inner.rotation.x = tilt; const hair = add(sculpt((x, y, z) => Math.max(ball(x, y, z, [0, 1.585, .312], [.077, .101, .097]), z - .325 + Math.abs(x) * .15, 1.535 - y - (z - .22) * .25), [-.09, 1.5, .19], [.09, 1.7, .34], .008 * k), M.hair, H);
    add(sculpt((x, y, z) => Math.max(ball(x, y, z, [0, 1.573, .345], [.083, .066, .087]), Math.abs(y - 1.574) - .024 + Math.abs(x) * .09 + Math.max(0, 1.565 - y) * Math.max(0, 1 - Math.abs(x) / .018), .375 - z), [-.1, 1.54, .34], [.1, 1.62, .45], .006 * k), M.glass, H); for (const s of [1, -1]) { tube([[s * .072, 1.583, .385], [s * .083, 1.582, .345], [s * .081, 1.578, .3]], .0026, M.strap, H, 10); tube([[s * .083, 1.6, .345], [s * .078, 1.555, .338], [s * .05, 1.488, .345], [0, 1.478, .352]], .0032, M.strap, H, 16); tube([[s * .07, 1.585, .23], [s * .08, 1.56, .285], [s * .078, 1.545, .335]], .0032, M.strap, H, 12); }
    { const b = add(new THREE.CylinderGeometry(.011, .011, .012, 18).rotateX(Math.PI / 2), M.strap, H); b.position.set(0, 1.553, .213); tube([[.062, 1.572, .25], [.035, 1.558, .222], [0, 1.555, .216], [-.035, 1.558, .222], [-.062, 1.572, .25]], .005, M.strap, H, 20); }
    { const c = add(new THREE.TorusGeometry(.0585, .0085, 10, 36), M.hem); c.position.set(0, 1.434, .213); c.quaternion.setFromUnitVectors(V(0, 0, 1), V(0, .72, .69).normalize()); c.scale.set(1.08, 1, 1.6); }
    for (const s of [1, -1]) { const S = [s * SHO[0], SHO[1], SHO[2]], E = [s * EL[0], EL[1], EL[2]], C = [s * WRIST[0], WRIST[1], WRIST[2]]; add(new Sweep(30).set(t => bend(S, E, C, ARM, .35 + t * 1.65, 0)).geo, M.skin); add(new Sweep(5).set(t => bend(S, E, C, ARM, .59 + t * .085, .0125 - .003 * Math.abs(t - .5))).geo, M.hem); add(new Sweep(5).set(t => bend(S, E, C, ARM, 1.9 + t * .1, .004)).geo, M.glove);
      const h = add(sculpt(glove, [-.06, -.045, -.085], [.06, .09, .08], .0048 * k), M.glove); h.position.set(s * HOOD[0], HOOD[1], HOOD[2]); if (s < 0) { const q = h.geometry; q.scale(-1, 1, 1); const I = q.index.array; for (let i = 0; i < I.length; i += 3) { const v = I[i]; I[i] = I[i + 1]; I[i + 1] = v; } const n = q.attributes.normal; q.computeVertexNormals(); n.needsUpdate = true; } }
    const boot = sculpt(shoe, [-.06, 0, -.19], [.06, .15, .11], .0056 * k), sole = sculpt((x, y, z) => Math.max(shoe(x, y + .004, z) - .0025, y - .019), [-.06, -.01, -.19], [.06, .05, .11], .0056 * k);
    this.legs = [1, -1].map(s => { const part = (rows, m) => { const w = new Sweep(rows), e = add(w.geo, m); e.frustumCulled = false; return w; }, foot = new THREE.Group(); g.add(foot); add(boot, M.shoe, foot); add(sole, M.sole, foot); for (const [y, z] of [[.076, -.045], [.066, -.012]]) { const b = add(new THREE.TorusGeometry(.031, .0036, 6, 24, Math.PI), M.sole, foot); b.position.set(0, y - .034, z); b.rotation.x = -.25; b.scale.set(1.1, 1, 2); } return { s, foot, shorts: part(18, M.shorts), hem: part(4, M.hem), skin: part(30, M.skin), sock: part(12, M.sock) }; });
  }
  colour(c) { this.M.helmet.color.set(c); const t = this.M.jersey.map, k = kit(c); if (t) { t.image = k; t.needsUpdate = true; } else { const n = this.M.jersey.map = new THREE.CanvasTexture(k); n.colorSpace = THREE.SRGBColorSpace; n.anisotropy = 8; this.M.jersey.needsUpdate = true; } }
  // pedals: height and distance of each pedal axle from the ground and the bike's middle
  pose(l, py, pz, a) { // a: crank angle of this foot, 0 at the bottom
    const x = l.s * .108, tip = -.16 - .2 * Math.cos(a + .9) , c = Math.cos(tip), n = Math.sin(tip), ay = .098, az = -.108, K = [x - l.s * .008, py + ay * c + az * n, pz + az * c - ay * n], [ky, kz] = joint(HIP[1], HIP[2], K[1], K[2], THIGH, SHIN, 1), A = [l.s * HIP[0], HIP[1], HIP[2]], B = [l.s * .092, ky, kz]; l.foot.position.set(x, py, pz); l.foot.rotation.x = -tip; const run = (w, a, b, e) => w.set(t => bend(A, B, K, LEG, a + (b - a) * t, e)); run(l.shorts, 0, .70, .004); run(l.hem, .67, .715, .0055); run(l.skin, .66, 1.72, 0); run(l.sock, 1.62, 2, .0035);
  }
}
