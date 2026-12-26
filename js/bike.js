// A road bike and its rider, built from simple solids. Axes match the car: +z forward, +x left, y up, origin on the road.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), R = .335, BB = V(0, .28, -.07), CR = .17, HIP = V(.085, .97, -.26), THIGH = .44, SHIN = .46;
const span = (m, a, b) => { const d = b.clone().sub(a), l = d.length(); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); m.scale.y = l; return m; };
const mid = (a, b, l1, l2, sg) => { // the knee or elbow between a and b, bent forwards (+) or back (-)
  const dy = b.y - a.y, dz = b.z - a.z, d = Math.min(Math.hypot(dy, dz), l1 + l2 - .002), q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)) * sg, uy = dy / d, uz = dz / d; return V((a.x + b.x) / 2, a.y + uy * q + uz * h, a.z + uz * q - uy * h);
};
export class Bike {
  constructor() {
    const g = this.group = new THREE.Group(); g.rotation.order = 'YXZ'; const mat = (color, roughness = .6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), M = this.M = { frame: mat(0xffffff, .3, .3), black: mat(0x15171a, .7), alloy: mat(0xaab0b6, .35, .8), skin: mat(0x9c6a48, .7), jersey: mat(0xffffff, .8), shorts: mat(0x14161a, .85), shoe: mat(0xf0f0f0, .5), helmet: mat(0xf4f5f6, .35) };
    const add = (geo, m, to = g) => { const e = new THREE.Mesh(geo, m); e.castShadow = true; to.add(e); return e; }, rod = (r0, r1, m, to) => add(new THREE.CylinderGeometry(r1, r0, 1, 14), m, to), tube = (a, b, r, m = M.frame) => span(rod(r, r, m), a, b), ball = (p, r, m, sx = 1, sy = 1, sz = 1) => { const e = add(new THREE.SphereGeometry(r, 20, 14), m); e.position.copy(p); e.scale.set(sx, sy, sz); return e; };
    this.wheels = [-.41, .58].map(z => { const w = new THREE.Group(); w.position.set(0, R, z); g.add(w); add(new THREE.TorusGeometry(R - .014, .014, 10, 56).rotateY(Math.PI / 2), M.black, w); add(new THREE.TorusGeometry(R - .038, .012, 8, 56).rotateY(Math.PI / 2), M.alloy, w); add(new THREE.CylinderGeometry(.022, .022, .1, 12).rotateZ(Math.PI / 2), M.alloy, w); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; span(rod(.0016, .0016, M.alloy, w), V(i % 2 ? .02 : -.02, 0, 0), V(0, Math.cos(a) * (R - .045), Math.sin(a) * (R - .045))); } return w; });
    const seat = V(0, .78, -.23), head = V(0, .80, .37), fork = V(0, .68, .41); tube(BB, seat, .017); tube(seat, V(0, .92, -.27), .013, M.black); tube(seat, head, .016); tube(BB, fork, .021); tube(head, fork, .021);
    for (const x of [.05, -.05]) { const ax = V(x, R, -.41); tube(BB.clone().setX(x * .7), ax, .010); tube(seat.clone().setX(x * .4), ax, .008); tube(fork.clone().setX(x * .7), V(x, R, .58), .011); }
    ball(V(0, .94, -.24), .1, M.black, .7, .28, 1.3); tube(head, V(0, .87, .44), .015, M.black); tube(V(-.2, .88, .45), V(.2, .88, .45), .013, M.black); for (const x of [.2, -.2]) { tube(V(x, .88, .45), V(x, .89, .54), .013, M.black); tube(V(x, .89, .54), V(x, .78, .55), .013, M.black); tube(V(x, .78, .55), V(x, .75, .46), .013, M.black); }
    const cr = this.cranks = new THREE.Group(); cr.position.copy(BB); g.add(cr); add(new THREE.CylinderGeometry(.09, .09, .006, 32).rotateZ(Math.PI / 2), M.alloy, cr).position.x = -.045; for (const s of [1, -1]) span(rod(.011, .009, M.black, cr), V(s * .065, 0, 0), V(s * .075, -CR * s, 0));
    // rider
    const chest = V(0, 1.34, .12), hip = V(0, .99, -.24); span(rod(.125, .155, M.jersey), hip, chest).scale.z = .72; ball(hip, .135, M.shorts, 1.08, .9, 1); ball(V(0, 1.35, .13), .15, M.jersey, 1.15, .72, .85); tube(chest, V(0, 1.5, .23), .05, M.skin); this.head = [ball(V(0, 1.58, .27), .095, M.skin, .85, 1.1, 1), ball(V(0, 1.625, .255), .115, M.helmet, .85, .72, 1.25)];
    for (const x of [.17, -.17]) { const a = V(x, 1.38, .15), b = V(x * 1.18, .93, .52), e = mid(a, b, .3, .31, -1); e.x = x * 1.35; span(rod(.045, .05, M.jersey), e, a); span(rod(.03, .038, M.skin), b, e); ball(e, .038, M.skin); ball(b, .038, M.black, .8, 1, 1.3); ball(a, .058, M.jersey); }
    this.legs = [1, -1].map(s => ({ s, thigh: rod(.05, .075, M.shorts), shin: rod(.035, .052, M.skin), knee: ball(V(0, 0, 0), .054, M.skin), shoe: ball(V(0, 0, 0), .05, M.shoe, .85, .75, 2.3) })); this.pose(0, 0, 0);
  }
  mats() { return Object.values(this.M); }
  colour(c) { this.M.frame.color.set(c); this.M.jersey.color.set(c); }
  first(on) { for (const h of this.head) h.visible = !on; } // the rider's own head is not in the rider's view
  pose(crank, dist, dt) {
    this.cranks.rotation.x = crank; for (const l of this.legs) { const y = -CR * l.s * Math.cos(crank), z = -CR * l.s * Math.sin(crank), x = l.s * .1, foot = V(x, BB.y + y + .09, BB.z + z - .04), hip = V(l.s * HIP.x, HIP.y, HIP.z), knee = mid(hip, foot, THIGH, SHIN, 1); span(l.thigh, knee, hip); span(l.shin, foot, knee); l.knee.position.copy(knee); l.shoe.position.set(x, BB.y + y + .045, BB.z + z + .02); }
    for (const w of this.wheels) w.rotation.x = dist / R % (2 * Math.PI);
  }
}
