// The rider's helmet and race shoes, as solid shapes for sculpt(). Metres; f < 0 is inside.
import { mix, ball } from './sculpt.js';
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const cut = (a, b, k) => -mix(-a, -b, k); // both at once, with the edge rounded off
const slot = (u, v, a, b, r) => { const p = Math.abs(u) - a + r, q = Math.abs(v) - b + r; return Math.min(Math.max(p, q), 0) + Math.hypot(Math.max(p, 0), Math.max(q, 0)) - r; }; // a flat box a by b (half sizes) with round corners
const table = (T, v) => { let i = 1; while (i < T.length - 1 && v > T[i][0]) i++; const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * sm(a, b, v); };

// ---- helmet: x across, v up, w forward, all from its middle. Vents in five rows from the brow to the back, a scoop on each side, a wide outlet behind
const RAD = Math.PI / 180, ROWS = [0, .029, .056], SPAN = [[81, 54], [45, 17], [9, -20], [-29, -55]];
const rim = w => -.032 + .034 * sm(.015, .14, w) - .011 * sm(-.03, -.1, w), seam = w => w > -.062 ? -.007 + (rim(w) + .0085 + .007) * sm(-.04, .07, w) + .016 * sm(.01, -.062, w) : .009 - .034 * sm(-.062, -.118, w);
const hull = (x, v, w) => ball(x, v, w, [0, 0, 0], [.0965, v > 0 ? .088 : .15, w > 0 ? .147 : .12]);
function vents(x, v, w, d) { // how far outside every opening
  const X = Math.abs(x), L = w > 0 ? .147 : .12, t = Math.atan2(w / L, v / .088) / RAD; let q = 1;
  ROWS.forEach((c, i) => SPAN.forEach(([a, b], j) => { if (i === 2 && j < 2) { if (!j) return; a = 36; } const m = (a + b) / 2, h = (a - b) / 2 * RAD * .118, e = (t - m) * RAD * .118; if (Math.abs(e) > h + .012) return; const n = c * (1 - .3 * sm(45, 95, Math.abs(t))); q = Math.min(q, slot(X - n, e, (i ? .0094 : .009) * (1 - .22 * sm(45, 95, Math.abs(t))), h, .0055)); }));
  if (X > .035) { const s = (a, b, p, o, c, r) => { const u = w - a, y = v - b, C = Math.cos(o), S = Math.sin(o); return slot(u * C + y * S, -u * S + y * C + u * .12, p, c, r); }; if (w > 0) q = Math.min(q, s(.09, .027, .021, -.8, .0112, .009)); else q = Math.min(q, s(-.076, .026, .016, .4, .0078, .006)); }
  if (w < -.05) q = Math.min(q, slot(x, v - .012 - x * x * 3, .05, .0095, .0085)); return q - d * .28; // wider at the surface
}
export function shell(x, v, w) { const d = hull(x, v, w); if (d > .012 || d < -.03) return Math.abs(d + .007) ; return cut(cut(cut(d, -d - .0135, .002), -vents(x, v, w, d), .0045), seam(w) - v, .004); }
export function base(x, v, w) { const d = hull(x, v, w) + .0042; if (d > .012 || d < -.03) return Math.abs(d + .007); return cut(Math.max(-d - .012, v - seam(w) - .007), cut(d, rim(w) - v, .004), .002); }

// ---- shoe: x outward, y up from the pedal axle, z forward. An outline from above, a height along the middle, and a top line round the ankle
const WIDE = [[-.15, .0315], [-.09, .031], [-.055, .0325], [-.015, .0385], [.022, .042], [.055, .0395], [.1, .034]], TOP = [[-.078, .15], [-.058, .104], [-.04, .089], [-.01, .072], [.03, .056], [.06, .0475], [.1, .042]], MID = [[-.15, 0], [-.06, -.0015], [.02, .0035], [.06, .0005], [.1, -.006]];
export const brim = z => .083 + .023 * sm(-.112, -.062, z) + .015 * sm(-.125, -.158, z); // the top line: low at the ankle, up at the tongue and the heel
export function shoe(x, y, z) { // round in every direction at the toe and the heel
  const a = Math.max(0, z - .044) / .056, b = Math.max(0, -.112 - z) / (.052 + .004 * sm(.05, .02, y)), W = table(WIDE, z) * (1 - .1 * sm(.045, .1, y)) * (1 - .1 * sm(.03, .012, y)), u = Math.abs(x - table(MID, z)) / W, low = .027, h = y > low ? (y - low) / (table(TOP, z) - low) : (low - y) / .036, l = (u ** 2.4 + h ** 2.4 + a ** 2.5 + b ** 2.4) ** (1 / 2.4);
  return (l - 1) * .031;
}
const bottom = z => .0115 + .011 * sm(.045, .102, z) ** 1.5 + .0015 * sm(-.02, -.08, z);
export const upper = (x, y, z) => cut(shoe(x, y, z), Math.max(y - brim(z), bottom(z) - y), .0025);
export const lining = (x, y, z) => Math.hypot(shoe(x, y, z) + .0028, y - brim(z) + .0005) - .004; // a padded edge round the opening
export const inside = (x, y, z) => Math.max(shoe(x, y, z) + .003, y - brim(z) - .0003, .06 - y, z + .05);
export const heel = (x, y, z) => cut(shoe(x, y, z) - .0026, Math.max(z + .088 + .72 * (y - .012), bottom(z) - .002 - y, y - .072), .0045);
export const outsole = (x, y, z) => cut(shoe(x, Math.max(y, .017), z) - .0012, Math.max(y - bottom(z) - .0045, bottom(z) - .0055 - y), .002);

// ---- sunglasses: one curved shield, cut out for the nose, and a frame along its top edge
const visor = (x, y, z) => ball(x, y, z, [0, 1.573, .345], [.083, .066, .087]), browline = X => 1.5985 - .09 * X - .0015 * sm(.02, 0, X);
export function lens(x, y, z) { const X = Math.abs(x), low = 1.5475 + .3 * Math.max(0, X - .055) + .0235 * sm(.021, .009, X); return cut(cut(Math.max(visor(x, y, z), -visor(x, y, z) - .012), Math.max(y - browline(X), low - y), .004), .374 - z, .004); }
export function frame(x, y, z) { const X = Math.abs(x), q = visor(x, y, z); return mix(Math.max(Math.hypot(q + .0005, (y - browline(X)) * .8) - .0034, .366 - z), Math.max(Math.hypot(q + .003, X - .0145 - .004 * sm(1.572, 1.552, y)) - .0026, y - 1.569, 1.553 - y, .38 - z), .002); }
