// The rider's face, ears and hands.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sculpt, ball, limb, mix } from './sculpt.js';
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, cut = (a, b, k) => -mix(-a, -b, k), bell = (v, w) => Math.exp(-((v / w) ** 2));
const tint = (q, f) => { const p = q.attributes.position, n = q.attributes.normal, C = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) C.set(f(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)), i * 3); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); return q; }; // a shade per point, times the skin's own colour
export const mirrored = q => { const g = q.clone(); for (const k of ['position', 'normal']) { const a = g.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); } const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const v = I[i]; I[i] = I[i + 1]; I[i + 1] = v; } return g; };

// ---- head and face. TOP cuts the skull flat under the helmet
export function skull(x, y, z) {
  const X = Math.abs(x); let d = ball(x, y, z, [0, 1.585, .315], [.0725, .1, .095]);
  d = mix(d, ball(x, y, z, [0, 1.53, .352], [.0475, .05, .0505]), .045); d = mix(d, limb(X, y, z, [.0505, 1.537, .302], [.021, 1.4895, .383], .0125, .0135), .022); // jaw and its edge
  d = mix(d, limb(X, y, z, [.037, 1.556, .379], [.061, 1.564, .333], .0125, .011), .018); d = mix(d, limb(X, y, z, [.018, 1.6, .398], [.045, 1.602, .384], .01, .01), .02); // cheekbones, brow
  d = mix(d, ball(x, y, z, [0, 1.4915, .391], [.019, .0135, .0165]), .018); // chin
  if (y < 1.6 && z < .43) { d = mix(d, limb(x, y, z, [0, 1.38, .165], [0, 1.52, .3], .056, .052), .03); d = mix(d, limb(X, y, z, [.028, 1.4, .165], [.05, 1.53, .262], .021, .014), .022); d = mix(d, ball(x, y, z, [0, 1.434, .283], [.011, .013, .011]), .016); } // neck, its two cords, the larynx
  return d;
}
const MOUTH = 1.5252;
export function face(x, y, z) {
  let d = skull(x, y, z); if (z < .37 || y > 1.605 || y < 1.475) return d; const X = Math.abs(x);
  d = cut(d, -ball(X, y, z, [.03, 1.577, .409], [.017, .01, .009]), .012); // eye sockets
  d += .0014 * bell(Math.hypot(X - .0245 - (1.537 - y) * .5, 0), .0045) * sm(1.518, 1.526, y) * sm(1.552, 1.543, y); // the fold from nose to mouth
  let n = limb(x, y, z, [0, 1.59, .4025], [0, 1.557, .4255], .0062, .008); n = mix(n, ball(x, y, z, [0, 1.5535, .4275], [.0098, .0088, .0098]), .007); n = mix(n, ball(X, y, z, [.0112, 1.5495, .4155], [.0066, .0072, .0095]), .006); d = mix(d, n, .009);
  d = cut(d, -ball(X, y, z, [.0058, 1.5425, .4205], [.0036, .0045, .0052]), .002); // nostrils
  d += .0012 * bell(x, .0032) * sm(1.532, 1.535, y) * sm(1.544, 1.54, y); // the dip above the lip
  d = mix(d, limb(X, y, z, [.0045, 1.5298, .4065], [.0225, 1.5252, .3955], .0066, .003), .004); d = mix(d, limb(X, y, z, [0, 1.5192, .4055], [.0195, 1.5235, .3955], .0074, .003), .004); // lips
  const w = MOUTH - 9 * x * x + .0008 * bell(X - .007, .005); return d + .0022 * bell(y - w, .0021) * sm(.0235, .016, X) + .0012 * bell(y - 1.5085, .004) * sm(.022, .008, X); // the line between them, the hollow under them
}
export const ear = (x, y, z) => { // x > 0: the left ear, set back and turned out a little
  const Y = y - 1.558, Z = z - .3, c = .94, s = .34, u = Z * c + Y * .16, v = Y - Z * .16, w = x - .0735 + u * s, r = Math.hypot(u / (v > 0 ? .0165 : .0135), v / .031), a = Math.atan2(v, u);
  let d = Math.max(Math.abs(w + .001) - .0038, (r - .93) * .015); d = mix(d, Math.hypot((r - .9) * .0155, w - .0025) - .0033 - .0006 * Math.sin(a), .004); // plate and rim
  d = mix(d, Math.hypot(u + .001 - .2 * Math.max(0, v), (v - .003) * .5, w - .002) - .0055, .004); d = mix(d, ball(w, v, u, [.0005, -.0245, .001], [.0045, .0075, .0065]), .005); d = mix(d, ball(w, v, u, [.0015, -.004, .0115], [.004, .006, .0036]), .004); // inner fold, lobe, tragus
  return cut(d, -ball(w, v, u, [.0055, -.0055, .003], [.0062, .0088, .0062]), .003);
};
const LIP = [.92, .68, .67];
const shade = (x, y, z, nx, ny, nz) => { const X = Math.abs(x); let r = 1, g = 1, b = 1; const mul = (k, R, G, B) => { r *= 1 + (R - 1) * k; g *= 1 + (G - 1) * k; b *= 1 + (B - 1) * k; };
  if (z > .33 && y < 1.6 && y > 1.45) { const w = MOUTH - 9 * x * x, up = 1.5345 - .0035 * bell(x, .003) - X * .33, lo = 1.5128 + X * X * 22; mul(sm(1.552, 1.528, y) * sm(1.47, 1.482, y) * sm(.062, .045, X) * .8 * (1 - .6 * bell(y - 1.51, .003) * bell(x, .012)), .8, .82, .86); /* a shaved beard */ if (z > .385 && X < .0245) { const l = sm(lo - .0012, lo + .0012, y) * sm(up + .0012, up - .0012, y); if (l) { r = 1 + (r - 1) * (1 - l); g = 1 + (g - 1) * (1 - l); b = 1 + (b - 1) * (1 - l); mul(l, ...LIP); } mul(bell(y - w, .0018) * sm(.025, .018, X), .42, .34, .34); } mul(.45 * bell(X - .04, .018) * bell(y - 1.55, .014), 1.06, .84, .82); mul(bell(X - .0058, .0036) * bell(y - 1.5432, .0028) * (z > .412 ? 1 : 0), .35, .28, .26); }
  return [r, g, b]; };
// the whole head, a coarse skull with a finer face let into it, and two ears: one mesh
const within = (x, y, z, m) => Math.abs(x) < .05 - m && y > 1.46 + m && y < 1.606 - m && z > .362 + m;
export function headShape(top, k) {
  const f = (x, y, z) => Math.max(face(x, y, z), top(y, z)), big = sculpt(f, [-.1, 1.36, .08], [.1, 1.72, .46], .0074 * k), s = k > 1 ? .0031 : .0026, fine = sculpt(f, [-.05, 1.46, .362], [.05, 1.606, .447], s), p = big.attributes.position, I = big.index.array, J = [];
  for (let i = 0; i < I.length; i += 3) { let n = 0; for (let j = 0; j < 3; j++) if (within(p.getX(I[i + j]), p.getY(I[i + j]), p.getZ(I[i + j]), .0035)) n++; if (n < 3) J.push(I[i], I[i + 1], I[i + 2]); } big.setIndex(J);
  const e = sculpt(ear, [.06, 1.515, .27], [.1, 1.6, .33], .0027 * k); tint(e, (x, y, z, nx) => { const o = 1 - .3 * bell(Math.hypot(y - 1.553, z - .303), .008) * sm(.9, .3, nx); return [o * 1.03, o * .93, o * .92]; }); return mergeGeometries([tint(big, shade), tint(fine, shade), e, mirrored(e)]);
}
// lay a strap on the skin: each point is moved to d metres above it
export const onSkin = (p, d) => { let [x, y, z] = p; for (let i = 0; i < 6; i++) { const e = .001, v = skull(x, y, z) - d, a = skull(x + e, y, z) - skull(x - e, y, z), b = skull(x, y + e, z) - skull(x, y - e, z), c = skull(x, y, z + e) - skull(x, y, z - e), l = Math.hypot(a, b, c) || 1; x -= a / l * v; y -= b / l * v; z -= c / l * v; } return [x, y, z]; };

// ---- the right way to hold a hood: palm on top, thumb round the inside, two fingers under it and one on the brake. Measured from HOOD, x > 0 is outward
export const PALM = [.004, .011, -.074]; // the wrist
const DIGITS = [ // knuckle, two joints, tip, thickness
  [[.004, .007, .024], [.0265, -.0035, .055], [.0255, -.0165, .0885], [.0075, -.031, .1155], .0092], [[.0205, .006, .015], [.0368, -.014, .041], [.0305, -.0385, .0515], [.0135, -.0525, .051], .0094],
  [[.032, -.003, .003], [.04, -.0245, .0265], [.0325, -.0455, .0365], [.0236, -.0575, .0375], .0088], [[.0385, -.014, -.011], [.042, -.0345, .0095], [.0345, -.0515, .021], [.0262, -.0605, .0245], .008],
  [[-.0205, -.004, -.018], [-.0285, -.0125, .009], [-.0275, -.0205, .034], [-.0225, -.0275, .051], .0098]];
const LAST = DIGITS.length - 1, along = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export function glove(x, y, z) {
  const W = PALM; let d = limb(x * .95, y, z, [W[0] + .001, W[1] + .011, W[2] - .02], W, .0265, .027);
  DIGITS.forEach(([a, b, , , r], i) => { const th = i === LAST; d = mix(d, limb(x, y, z, th ? [W[0] - .008, W[1] - .003, W[2] + .014] : W, a, th ? .019 : .0225, th ? .0135 : r + .0035), .012); });
  d = mix(d, ball(x, y, z, [.007, -.003, -.032], [.021, .0195, .036]), .014); // the heel of the hand
  DIGITS.forEach(([a, b, , , r], i) => { const t = i === LAST ? .62 : .66, e = along(a, b, t), L = Math.hypot(...b.map((v, q) => v - a[q])), h = ((x - e[0]) * (b[0] - a[0]) + (y - e[1]) * (b[1] - a[1]) + (z - e[2]) * (b[2] - a[2])) / L; if (i < LAST) d = mix(d, ball(x, y, z, [a[0] + .001, a[1] + .0025, a[2]], [.0112, .0105, .0118]), .005); d = mix(d, cut(limb(x, y, z, a, b, r + .0034, r + .0024), h, .0022), .0045); }); return d;
}
const finger = ([a, b, c, e, r]) => { const s = along(a, b, .3); return (x, y, z) => Math.min(limb(x, y, z, s, b, r * 1.04, r * 1.02), limb(x, y, z, b, c, r * 1.02, r * .93), limb(x, y, z, c, e, r * .93, r * .8)); }; // each finger is its own shape, so two that touch stay two
const NAILS = DIGITS.map(([, b, c, e, r]) => { const m = along(b, e, .5), v = c.map((q, i) => q - m[i]), L = Math.hypot(...v), n = v.map(q => q / L), t = e.map((q, i) => q - c[i]), T = Math.hypot(...t), u = t.map(q => q / T), k = n[0] * u[0] + n[1] * u[1] + n[2] * u[2], o = n.map((q, i) => q - u[i] * k), O = Math.hypot(...o); return { b, c, e, r, u, up: o.map(q => q / O) }; });
const handShade = (x, y, z, nx, ny, nz) => { let r = 1, g = 1, b = 1; for (const q of NAILS) { const f = nx * q.up[0] + ny * q.up[1] + nz * q.up[2], h = (x - q.e[0]) * q.u[0] + (y - q.e[1]) * q.u[1] + (z - q.e[2]) * q.u[2], D = Math.hypot(x - q.e[0], y - q.e[1], z - q.e[2]); if (D < .014) { const n = sm(.62, .8, f) * sm(-.0065, -.0045, h) * sm(.0075, .0055, h); r += n * .32; g += n * .42; b += n * .5; }
  for (const j of [q.b, q.c]) { const a = Math.hypot(x - j[0], y - j[1], z - j[2]); if (a < .013) { const t = (x - j[0]) * q.u[0] + (y - j[1]) * q.u[1] + (z - j[2]) * q.u[2], w = .24 * sm(.1, .7, f) * (bell(t, .0014) + .6 * bell(Math.abs(t) - .0036, .0012)); r *= 1 - w; g *= 1 - w * 1.15; b *= 1 - w * 1.2; } } } return [r, g, b]; };
export const gloveShape = k => sculpt(glove, [-.05, -.05, -.115], [.06, .05, .05], .0037 * k), handShape = k => tint(mergeGeometries(DIGITS.map(q => { const p = q.slice(0, 4), at = (f, m) => [0, 1, 2].map(i => f(...p.map(v => v[i])) + m); return sculpt(finger(q), at(Math.min, -.015), at(Math.max, .015), k > 1 ? .0051 : .0033); })), handShade);
