/* Terron · interactive wireframe UGV models for the product overview.
   Hidden-line look: solid faces in the panel colour hide what is behind them,
   edges are drawn on top. Drag (or arrow keys) to rotate. */
import * as T from "./vendor/three.module.min.js";

const BG = 0x191919, LINE = 0xd3d6cc, ACC = 0xff5a62;
const fillMat = new T.MeshBasicMaterial({ color: BG, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const lineMat = new T.LineBasicMaterial({ color: LINE, transparent: true, opacity: .72 });
const faintMat = new T.LineBasicMaterial({ color: LINE, transparent: true, opacity: .28 });
const accMat = new T.LineBasicMaterial({ color: ACC });

/* ---------- geometry builder ---------- */
const V3 = (x, y, z) => new T.Vector3(x, y, z);
class Kit {
  constructor() { this.group = new T.Group(); this.l = []; this.a = []; this.f = []; }
  m(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V3(1, 1, 1));
  }
  put(g, mat, acc = false, thr = 25, fill = true, faint = false) {
    if (mat) g.applyMatrix4(mat);
    if (fill) this.group.add(new T.Mesh(g, fillMat));
    const e = new T.EdgesGeometry(g, thr).attributes.position.array;
    (acc ? this.a : faint ? this.f : this.l).push(e);
    return g;
  }
  /* plain line segments with no surface (seams, slots, straps) */
  ln(pts, acc = false, faint = false, loop = false) {
    const out = []; for (let i = 0; i < pts.length - 1 + (loop ? 1 : 0); i++) { const A = pts[i], B = pts[(i + 1) % pts.length]; out.push(...A, ...B); }
    (acc ? this.a : faint ? this.f : this.l).push(new Float32Array(out));
  }
  ring(c, r, axis = "z", acc = false, faint = false, n = 20) {
    const pts = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, u = Math.cos(t) * r, v = Math.sin(t) * r; pts.push(axis === "z" ? [c[0] + u, c[1] + v, c[2]] : axis === "x" ? [c[0], c[1] + v, c[2] + u] : [c[0] + u, c[1], c[2] + v]); }
    this.ln(pts, acc, faint, true);
  }
  box(w, h, d, x, y, z, acc, r = [0, 0, 0], thr = 25) { return this.put(new T.BoxGeometry(w, h, d), this.m(x, y, z, ...r), acc, thr); }
  cyl(r, len, x, y, z, axis = "z", acc, seg = 22, r2 = r) {
    const rot = axis === "z" ? [Math.PI / 2, 0, 0] : axis === "x" ? [0, 0, Math.PI / 2] : [0, 0, 0];
    if (r < .07 && len > r * 1.5) seg = 8; // thin posts: faceted so their sides show as lines
    return this.put(new T.CylinderGeometry(r2, r, len, seg), this.m(x, y, z, ...rot), acc, 30);
  }
  rod(a, b, r = .018, acc, fill = true) { // thin round rod (antennas, hydraulics)
    const A = V3(...a), B = V3(...b), d = B.clone().sub(A), len = d.length();
    const q = new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize());
    return this.put(new T.CylinderGeometry(r, r, len, 6), new T.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), q, V3(1, 1, 1)), acc, 50, fill);
  }
  beam(a, b, w = .03, h = w, acc, up = [0, 1, 0]) { // square tube / structural beam between two points
    const A = V3(...a), B = V3(...b), d = B.clone().sub(A), len = d.length(); d.normalize();
    let side = V3(...up).cross(d); if (side.lengthSq() < 1e-6) side = V3(0, 0, 1).cross(d); side.normalize();
    const upv = d.clone().cross(side).normalize();
    const mat = new T.Matrix4().makeBasis(d, upv, side).setPosition(A.clone().add(B).multiplyScalar(.5));
    return this.put(new T.BoxGeometry(len, h, w), mat, acc, 25);
  }
  prism(pts, width, z = 0, acc, x = 0, y = 0) { // profile in X/Y, extruded across Z
    const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
    return this.put(new T.ExtrudeGeometry(s, { depth: width, bevelEnabled: false }), this.m(x, y, z - width / 2), acc, 20);
  }
  /* faceted body: convex cross-sections (y,z) placed along X and skinned */
  loft(secs, acc, thr = 14) {
    const n = secs[0].p.length, pos = [], P = (s, i) => [s.x, s.p[i][0], s.p[i][1]];
    for (let k = 0; k < secs.length - 1; k++) for (let i = 0; i < n; i++) {
      const A = P(secs[k], i), B = P(secs[k], (i + 1) % n), C = P(secs[k + 1], (i + 1) % n), D = P(secs[k + 1], i);
      pos.push(...A, ...B, ...C, ...A, ...C, ...D);
    }
    for (const s of [secs[0], secs[secs.length - 1]]) for (let i = 1; i < n - 1; i++) pos.push(...P(s, 0), ...P(s, i), ...P(s, i + 1));
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    return this.put(g, null, acc, thr);
  }
  /* rounded knobby tyre with a flat hub */
  wheel(r, w, x, y, z, acc) {
    const s = Math.sign(z) || 1, o = z + s * w / 2;
    this.cyl(r, w * .86, x, y, z, "z", acc, 30);
    this.cyl(r * .93, w, x, y, z, "z", acc, 30);
    for (let i = 0; i < 24; i++) { const t = i * Math.PI * 2 / 24, off = (i % 2 ? .22 : -.22) * w; this.box(.07, .04, w * .46, x + Math.sin(t) * r, y + Math.cos(t) * r, z + off, acc, [0, 0, -t]); }
    this.cyl(r * .64, .02, x, y, o + s * .005, "z", false, 26);
    this.ring([x, y, o + s * .016], r * .56, "z"); this.ring([x, y, o + s * .016], r * .16, "z", false, false, 12);
    for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3; this.ring([x + Math.cos(t) * r * .38, y + Math.sin(t) * r * .38, o + s * .017], r * .03, "z", false, false, 6); }
  }
  /* road wheel / sprocket hub disc with bolt ring */
  hub(r, x, y, z, w, big) {
    const s = Math.sign(z) || 1, o = z + s * w / 2;
    this.cyl(r, w, x, y, z, "z", false, 24);
    this.ring([x, y, o + s * .004], r * .82, "z"); this.ring([x, y, o + s * .004], r * .28, "z", false, false, 12);
    const nb = big ? 8 : 6; for (let i = 0; i < nb; i++) { const t = i * Math.PI * 2 / nb; this.ring([x + Math.cos(t) * r * .52, y + Math.sin(t) * r * .52, o + s * .005], r * .05, "z", false, false, 6); }
  }
  /* track: stadium belt, cleats, big end wheels and road wheels */
  track(len, R, w, x0, y0, z, acc, road = 5) {
    const L = len / 2, outer = new T.Shape(), hole = new T.Path(), t = .05;
    outer.moveTo(-L + R, y0); outer.lineTo(L - R, y0); outer.absarc(L - R, y0 + R, R, -Math.PI / 2, Math.PI / 2, false); outer.lineTo(-L + R, y0 + 2 * R); outer.absarc(-L + R, y0 + R, R, Math.PI / 2, Math.PI * 1.5, false);
    const Ri = R - t; hole.moveTo(-L + R, y0 + t); hole.absarc(-L + R, y0 + R, Ri, Math.PI * 1.5, Math.PI / 2, true); hole.lineTo(L - R, y0 + 2 * R - t); hole.absarc(L - R, y0 + R, Ri, Math.PI / 2, -Math.PI / 2, true); hole.lineTo(-L + R, y0 + t);
    outer.holes.push(hole);
    this.put(new T.ExtrudeGeometry(outer, { depth: w, bevelEnabled: false, curveSegments: 16 }), this.m(x0, 0, z - w / 2), acc, 30);
    const per = 2 * (len - 2 * R) + 2 * Math.PI * R, n = Math.round(per / .075), st = len - 2 * R;
    for (let i = 0; i < n; i++) {
      let d = i * per / n, px, py, ang;
      if (d < st) { px = -L + R + d; py = y0; ang = 0; }
      else if ((d -= st) < Math.PI * R) { ang = d / R; px = L - R + Math.sin(ang) * R; py = y0 + R - Math.cos(ang) * R; }
      else if ((d -= Math.PI * R) < st) { px = L - R - d; py = y0 + 2 * R; ang = Math.PI; }
      else { d -= st; ang = Math.PI + d / R; px = -L + R + Math.sin(ang) * R; py = y0 + R - Math.cos(ang) * R; }
      this.box(.04, .03, w * 1.04, x0 + px + Math.sin(ang) * .016, py - Math.cos(ang) * .016, z, acc, [0, 0, ang]);
    }
    this.hub(R - t - .012, x0 + L - R, y0 + R, z, w * .8, true);
    this.hub(R - t - .012, x0 - L + R, y0 + R, z, w * .8, true);
    const rw = R * .6;
    for (let i = 0; i < road; i++) { const px = -L + R + (i + .5) * st / road + (i - (road - 1) / 2) * .01; this.hub(rw, x0 + px, y0 + t + rw, z, w * .84); }
  }
  /* cargo bed: side walls + square-tube railing */
  bed(x0, x1, y, hw, hgt, posts, wall = .09) {
    this.box(x1 - x0, .03, hw * 2, (x0 + x1) / 2, y + .015, 0);
    for (const s of [-1, 1]) this.box(x1 - x0, wall, .025, (x0 + x1) / 2, y + wall / 2, s * (hw - .012));
    for (const x of [x0, x1]) this.box(.025, wall, hw * 2, x, y + wall / 2, 0);
    const top = y + hgt, mid = y + wall + .02;
    for (const s of [-1, 1]) {
      const z = s * (hw - .012);
      this.beam([x0, top, z], [x1, top, z], .03); this.beam([x0, mid, z], [x1, mid, z], .022);
      for (let i = 0; i <= posts; i++) { const x = x0 + (x1 - x0) * i / posts; this.beam([x, y, z], [x, top + .015, z], .03, .03, false, [1, 0, 0]); }
    }
    for (const x of [x0, x1]) { this.beam([x, top, -hw + .012], [x, top, hw - .012], .03); this.beam([x, mid, -hw + .012], [x, mid, hw - .012], .022); for (const zz of [-.25, .25]) this.beam([x, y, zz * hw * 2], [x, top, zz * hw * 2], .03, .03, false, [0, 0, 1]); }
    for (let zz = -hw + .1; zz < hw - .05; zz += .1) this.ln([[x0 + .02, y + .032, zz], [x1 - .02, y + .032, zz]], false, true);
  }
  /* angular front: lights, grille, skid plate with slots, tow shackles */
  front(x, yb, yt, hw, skid = true) {
    const yl = yt - .07;
    for (const s of [-1, 1]) { this.box(.03, .07, .1, x + .012, yl, s * (hw - .1)); this.ln([[x + .03, yl - .025, s * (hw - .135)], [x + .03, yl + .025, s * (hw - .135)], [x + .03, yl + .025, s * (hw - .065)], [x + .03, yl - .025, s * (hw - .065)]], false, false, true); }
    const gw = Math.min(.24, hw - .2); this.box(.02, .1, gw * 2, x + .008, yl - .02, 0);
    for (let i = 1; i < 5; i++) { const y = yl - .07 + i * .02; this.ln([[x + .02, y, -gw + .02], [x + .02, y, gw - .02]]); }
    if (!skid) return;
    for (let i = 0; i < 4; i++) { const z = (-1.5 + i) * hw * .42; this.ln([[x - .02, yb + .02, z - .02], [x - .1, yb - .07, z - .05], [x - .1, yb - .07, z - .01], [x - .02, yb + .02, z + .02]], false, false, true); }
    for (const s of [-1, 1]) this.put(new T.TorusGeometry(.03, .009, 6, 14), this.m(x - .06, yb - .1, s * hw * .62, 0, Math.PI / 2, 0), false, 40);
  }
  finish() {
    const add = (arrs, mat) => { if (!arrs.length) return; const n = arrs.reduce((s, a) => s + a.length, 0), buf = new Float32Array(n); let o = 0; for (const a of arrs) { buf.set(a, o); o += a.length; } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(buf, 3)); this.group.add(new T.LineSegments(g, mat)); };
    add(this.l, lineMat); add(this.f, faintMat); add(this.a, accMat);
    return this.group;
  }
}
/* octagonal cross-section: bottom/top chamfers cb/ct */
const oct = (yb, yt, hw, cb = .03, ct = .04) => [[yb, -hw + cb], [yb, hw - cb], [yb + cb, hw], [yt - ct, hw], [yt, hw - ct], [yt, -hw + ct], [yt - ct, -hw], [yb + cb, -hw]];

/* shared tracked chassis: lower tub, wide upper hull over the tracks, faceted nose */
function trackedBase(k, { len = 2.6, hw = .68, yt = .66, ct = .04, road = 5, accTrack = true } = {}) {
  const L = len / 2, R = .22, tw = .26, tz = hw - .15;
  k.loft([{ x: -L + .1, p: oct(.13, .41, hw - .3, .02, .01) }, { x: L - .3, p: oct(.13, .41, hw - .3, .02, .01) }, { x: L - .06, p: oct(.33, .41, hw - .32, .02, .01) }]);
  k.loft([{ x: -L, p: oct(.42, yt - .02, hw - .02, .03, ct) }, { x: -L + .03, p: oct(.4, yt, hw, .03, ct) }, { x: L - .45, p: oct(.4, yt, hw, .03, ct) }, { x: L - .16, p: oct(.38, yt - .04, hw - .03, .03, ct + .08) }, { x: L, p: oct(.36, yt - .1, hw - .1, .04, .08) }]);
  k.front(L, .36, yt - .1, hw - .1);
  for (const s of [-1, 1]) {
    k.track(len - .06, R, tw, -.02, .0, s * tz, accTrack, road);
    k.ln([[-L + .05, .5, s * (hw + .002)], [L - .46, .5, s * (hw + .002)]]);
    for (let i = 0; i < 6; i++) { const x = -L + .25 + i * (len - .7) / 5; k.box(.07, .04, .02, x, .45, s * (hw + .008)); }
  }
  return { L, hw, tz, tw, R };
}

/* ---------- the five platforms, shaped after the product renders (front = +X) ---------- */
const MODELS = {
  track(k) { // tracked cargo carrier with a railed bed and a camera post
    const b = trackedBase(k, { len: 2.6 });
    k.bed(-b.L + .02, .74, .66, b.hw, .25, 9);
    k.beam([.66, .66, -b.hw + .1], [.66, 1.06, -b.hw + .1], .05, .05, false, [1, 0, 0]);
    k.box(.1, .08, .2, .68, 1.1, -b.hw + .1); k.ring([.735, 1.1, -b.hw + .05], .025, "x"); k.ring([.735, 1.1, -b.hw + .15], .025, "x");
    return [[-.3, .7, .2], [-.55, .25, b.tz + b.tw / 2], [.68, 1.12, -b.hw + .1]];
  },
  wheel4(k) { // 4x4 patrol carrier with roof rail and a hard case
    const r = .3, wz = .6, ww = .25, X = [-.66, .66];
    k.loft([{ x: -.9, p: oct(.2, .45, .4, .03, .01) }, { x: .82, p: oct(.2, .45, .4, .03, .01) }, { x: 1.02, p: oct(.36, .45, .36, .02, .01) }]);
    k.loft([{ x: -1.0, p: oct(.44, .72, .48, .03, .03) }, { x: -.97, p: oct(.42, .74, .5, .03, .04) }, { x: .3, p: oct(.42, .74, .5, .03, .04) }, { x: .92, p: oct(.42, .67, .5, .03, .12) }, { x: 1.08, p: oct(.4, .6, .46, .04, .08) }]);
    k.box(1.3, .03, 1.46, -.33, .755, 0);
    for (const s of [-1, 1]) {
      for (const x of X) {
        k.prism([[x - .44, .46], [x - .36, .66], [x - .2, .77], [x + .2, .77], [x + .36, .66], [x + .46, .46], [x + .38, .46], [x + .3, .62], [x + .16, .7], [x - .16, .7], [x - .3, .62], [x - .36, .46]], .26, s * (wz + .02));
        k.wheel(r, ww, x, r, s * wz, true);
        k.beam([x * .7, .3, s * .38], [x * .92, .52, s * .48], .035);
      }
      k.prism([[-.2, .46], [.2, .46], [.22, .74], [-.22, .74]], .2, s * .63);
      k.ln([[-.2, .6, s * .735], [.2, .6, s * .735]]);
      k.beam([-.95, .97, s * .62], [.2, .97, s * .62], .032); k.beam([.2, .97, s * .62], [.34, .77, s * .62], .032);
      for (const x of [-.95, -.38]) k.beam([x, .76, s * .62], [x, .985, s * .62], .032, .032, false, [1, 0, 0]);
    }
    k.beam([-.95, .97, -.62], [-.95, .97, .62], .032);
    k.front(1.08, .38, .6, .46);
    k.box(.72, .24, .62, -.42, .89, 0); k.ln([[-.78, .95, .312], [-.06, .95, .312]]); k.ln([[-.78, .95, -.312], [-.06, .95, -.312]]); k.ln([[-.78, .95, .312], [-.78, .95, -.312]]); k.ln([[-.06, .95, .312], [-.06, .95, -.312]]);
    for (const x of [-.62, -.22]) k.box(.07, .25, .64, x, .893, 0);
    for (let zz = -.2; zz <= .21; zz += .1) k.ln([[-.77, 1.012, zz], [-.07, 1.012, zz]], false, true);
    k.cyl(.035, .05, .3, .78, -.06, "y"); k.rod([.3, .8, -.06], [.3, 1.48, -.06], .011);
    k.beam([.58, .76, -.4], [.58, .95, -.4], .045, .045, false, [1, 0, 0]); k.box(.12, .08, .12, .6, .99, -.4); k.ring([.661, .99, -.4], .028, "x");
    return [[.66, .3, wz + ww / 2], [-.42, 1.01, .3], [.6, 1.01, -.4]];
  },
  evac(k) { // tracked casualty evacuation: stretcher bed, tube frame, antennas
    const b = trackedBase(k, { len: 2.7, yt: .68, ct: .12, road: 5, accTrack: false });
    k.box(2.0, .04, .9, -.15, .7, 0);
    k.box(1.65, .09, .62, -.2, .765, 0);
    for (const x of [-.65, -.08, .45]) k.ln([[x, .812, -.31], [x, .812, .31]], false, true);
    for (const x of [-.78, -.3, .2]) k.box(.07, .1, .64, x, .768, 0, true);
    k.box(.06, .36, .6, -1.12, .9, 0, false, [0, 0, -.32]);
    for (const s of [-1, 1]) {
      const z = s * .44; k.beam([-.98, .98, z], [.72, .98, z], .028); k.beam([.72, .98, z], [.82, .86, z], .028); k.beam([-.98, .98, z], [-1.06, .86, z], .028);
      for (const x of [-.9, -.35, .2, .66]) { k.beam([x, .72, z], [x, .985, z], .028, .028, false, [1, 0, 0]); k.box(.06, .05, .05, x, .74, z); }
      k.beam([-.95, .86, z], [.75, .86, z], .02);
    }
    k.beam([.82, .86, -.44], [.82, .86, .44], .028);
    k.box(.34, .2, .46, .5, .91, 0); k.ln([[.33, .96, .231], [.67, .96, .231]]); k.ln([[.42, .81, .231], [.42, 1.01, .231]]); k.ln([[.58, .81, .231], [.58, 1.01, .231]]);
    k.box(.12, .07, .14, .98, .66, 0); k.ring([1.041, .66, 0], .022, "x");
    for (const z of [.46, .34]) { k.cyl(.025, .06, -1.22, .7, z, "y"); k.rod([-1.22, .7, z], [-1.22, 1.72, z], .009); }
    const cx = -.4, cy = .55, cz = b.hw + .004;
    k.ln([[cx - .02, cy + .06, cz], [cx + .02, cy + .06, cz], [cx + .02, cy + .02, cz], [cx + .06, cy + .02, cz], [cx + .06, cy - .02, cz], [cx + .02, cy - .02, cz], [cx + .02, cy - .06, cz], [cx - .02, cy - .06, cz], [cx - .02, cy - .02, cz], [cx - .06, cy - .02, cz], [cx - .06, cy + .02, cz], [cx - .02, cy + .02, cz]], true, false, true);
    return [[-.2, .82, .25], [.35, .18, b.tz + b.tw / 2], [.2, .98, .44]];
  },
  heavy(k) { // tracked heavy carrier with a loader crane
    const b = trackedBase(k, { len: 2.8, hw: .7, road: 5 });
    k.bed(-b.L + .02, .14, .66, b.hw, .24, 7);
    k.cyl(.27, .05, .55, .69, 0, "y", true, 28); k.cyl(.2, .1, .55, .76, 0, "y", false, 24);
    k.box(.26, .34, .24, .55, .98, 0, true);
    k.beam([.55, 1.1, 0], [.12, 1.9, 0], .13, .13, true, [0, 0, 1]);
    k.cyl(.08, .16, .12, 1.9, 0, "z");
    k.beam([.12, 1.9, 0], [-.78, 1.66, 0], .1, .1, true, [0, 0, 1]);
    k.beam([.64, .95, .1], [.3, 1.55, .1], .05, .05);
    k.rod([-.78, 1.62, 0], [-.78, 1.32, 0], .006); k.box(.06, .07, .05, -.78, 1.29, 0);
    k.put(new T.TorusGeometry(.04, .011, 6, 14, Math.PI * 1.4), k.m(-.78, 1.21, 0, 0, 0, -Math.PI * .2), false, 40);
    for (const s of [-1, 1]) { k.box(.34, .12, .14, .55, .74, s * (b.hw - .1)); k.cyl(.035, .18, .7, .74, s * (b.hw - .1), "x"); }
    return [[.12, 1.92, 0], [-.6, .55, b.hw], [1.2, .2, b.tz + b.tw / 2]];
  },
  rescue(k) { // 6x6 rescue rover with optics mast and manipulator
    const r = .28, wz = .58, ww = .24;
    k.loft([{ x: -1.08, p: oct(.2, .56, .4, .03, .01) }, { x: .95, p: oct(.2, .56, .4, .03, .01) }, { x: 1.12, p: oct(.38, .56, .36, .02, .01) }]);
    k.loft([{ x: -1.16, p: oct(.56, .8, .72, .03, .03) }, { x: -1.13, p: oct(.54, .82, .74, .03, .04) }, { x: .5, p: oct(.54, .82, .74, .03, .04) }, { x: 1.0, p: oct(.52, .76, .7, .04, .12) }, { x: 1.16, p: oct(.48, .7, .6, .04, .08) }]);
    k.front(1.16, .46, .7, .6);
    for (const x of [-.74, 0, .74]) for (const s of [-1, 1]) k.wheel(r, ww, x, r, s * wz, true);
    for (const s of [-1, 1]) { k.ln([[-1.1, .66, s * .742], [.5, .66, s * .742]]); for (const x of [-.9, -.3, .3]) k.box(.08, .05, .02, x, .62, s * .75); }
    for (const [x0, x1] of [[-1.08, -.6], [-.56, -.1]]) {
      k.box(x1 - x0, .22, 1.3, (x0 + x1) / 2, .93, 0);
      for (const s of [-1, 1]) { k.box(.03, .22, .03, x0 + .015, .93, s * .65, true); k.box(.03, .22, .03, x1 - .015, .93, s * .65, true); k.box(.14, .05, .02, (x0 + x1) / 2, .95, s * .652); }
    }
    k.cyl(.055, .46, -.05, 1.05, .05, "y"); k.cyl(.08, .06, -.05, .85, .05, "y");
    k.box(.12, .1, .3, -.03, 1.33, .05); for (const z of [-.03, .13]) k.ring([.031, 1.33, z], .032, "x");
    for (const z of [-.15, .25]) k.box(.06, .05, .08, -.03, 1.2, z);
    for (const z of [.52, .2]) { k.cyl(.025, .06, -.98, .84, z, "y"); k.rod([-.98, .84, z], [-.98, 1.62, z], .009); }
    const az = -.18;
    k.cyl(.2, .06, .5, .85, az, "y", false, 26); k.cyl(.12, .14, .5, .95, az, "y");
    k.beam([.5, .98, az], [.48, 1.3, az], .1, .1, false, [0, 0, 1]); k.cyl(.075, .16, .48, 1.3, az, "z");
    k.beam([.48, 1.3, az], [1.05, 1.24, az], .08, .08, false, [0, 0, 1]);
    k.cyl(.055, .1, 1.11, 1.23, az, "x", true); k.cyl(.05, .06, 1.2, 1.22, az, "x");
    for (const s of [-1, 1]) { k.beam([1.23, 1.22 + s * .02, az], [1.35, 1.22 + s * .1, az], .04, .03); k.beam([1.35, 1.22 + s * .1, az], [1.47, 1.22 + s * .05, az], .04, .025); }
    return [[1.12, 1.23, az], [-.03, 1.38, .05], [.74, r, wz + ww / 2]];
  }
};
/* view that matches the product render, used when switching to the photo */
const PHOTO_VIEW = { track: [-.8, .58], wheel4: [-.74, .46], evac: [-.78, .52], heavy: [-.76, .5], rescue: [-.82, .44] };

/* ---------- viewer (one renderer, moved between panels) ---------- */
let V = null;
function viewer() {
  if (V) return V;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 100);
  const el = renderer.domElement; el.className = "u3-canvas"; el.tabIndex = 0;
  V = { renderer, scene, cam, el, model: null, type: "", photo: false, pv: null, anchors: [], yaw: -.75, pitch: .32, tyaw: -.75, tpitch: .32, radius: 2, center: new T.Vector3(), last: 0, idle: 0, raf: 0, visible: false, box: null, labs: [], svg: null, reduce: false };

  let drag = null;
  el.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button !== 0) return; drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); V.idle = performance.now() + 4000; V.box?.classList.add("u3-drag"); kick(); });
  el.addEventListener("pointermove", e => { if (!drag) return; V.tyaw += (e.clientX - drag.x) * .009; V.tpitch = Math.min(.95, Math.max(-.05, V.tpitch + (e.clientY - drag.y) * .006)); drag = { x: e.clientX, y: e.clientY }; V.idle = performance.now() + 4000; kick(); });
  const end = () => { drag = null; V.box?.classList.remove("u3-drag"); };
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(n => el.addEventListener(n, end));
  el.addEventListener("dblclick", () => { if (!V.photo) { const [hy, hp] = V.home || [-.75, .32], tw = Math.PI * 2; V.tyaw = hy + Math.round((V.yaw - hy) / tw) * tw; V.tpitch = hp; kick(); } });
  el.addEventListener("keydown", e => { const k = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (!k) return; e.preventDefault(); V.tyaw += k[0]; V.tpitch = Math.min(.95, Math.max(-.05, V.tpitch + k[1])); V.idle = performance.now() + 4000; kick(); });

  V.io = new IntersectionObserver(es => { V.visible = es[0].isIntersecting; if (V.visible) kick(); }, { rootMargin: "100px" });
  V.ro = new ResizeObserver(() => { size(); if (V.photo && V.pv?.shown) { draw(); placePhoto(); } kick(); });
  document.addEventListener("visibilitychange", kick);
  return V;
}
function size() {
  const b = V.box; if (!b) return; const w = b.clientWidth, h = b.clientHeight; if (!w || !h) return;
  V.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); V.renderer.setSize(w, h, false);
  V.cam.aspect = w / h; V.cam.updateProjectionMatrix();
}
function kick() { if (!V.raf && V.visible && V.el.isConnected && !document.hidden) { V.last = performance.now(); V.raf = requestAnimationFrame(frame); } }
function frame(t) {
  V.raf = 0; if (!V.el.isConnected || !V.visible || document.hidden) return;
  const dt = Math.min(.05, (t - V.last) / 1000); V.last = t;
  if (!V.reduce && !V.photo && t > V.idle) V.tyaw += dt * .22;
  const k = V.reduce ? 1 : 1 - Math.pow(.0015, dt);
  V.yaw += (V.tyaw - V.yaw) * k; V.pitch += (V.tpitch - V.pitch) * k;
  draw();
  const near = Math.abs(V.tyaw - V.yaw) < .02 && Math.abs(V.tpitch - V.pitch) < .02;
  if (V.photo && V.pv && near && !V.pv.shown) showPhoto();
  const moving = Math.abs(V.tyaw - V.yaw) > 1e-4 || Math.abs(V.tpitch - V.pitch) > 1e-4 || (!V.reduce && !V.photo && t > V.idle);
  if (moving) V.raf = requestAnimationFrame(frame);
}
function draw() {
  const { cam, model, center } = V; if (!model) return;
  model.rotation.y = V.yaw;
  const fit = V.radius / Math.sin(cam.fov * Math.PI / 360) / Math.min(1, cam.aspect) * .92;
  cam.position.set(center.x, center.y + Math.sin(V.pitch) * fit, center.z + Math.cos(V.pitch) * fit);
  cam.lookAt(center);
  V.renderer.render(V.scene, cam);
  // callouts follow their 3D anchors
  const w = V.box.clientWidth, h = V.box.clientHeight, pad = 12;
  const pos = V.labs.map((L, i) => {
    const p = V.anchors[i].clone().applyMatrix4(model.matrixWorld).project(cam);
    const x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * h;
    const lw = L.el.offsetWidth, lh = L.el.offsetHeight, side = L.side === "l" ? -1 : 1;
    let lx = side < 0 ? x - 56 - lw : x + 56, ly = y - 44 - lh / 2;
    lx = Math.max(pad, Math.min(w - lw - pad, lx)); ly = Math.max(pad + 40, Math.min(h - lh - pad, ly));
    return { L, x, y, lx, ly, lw, lh, side };
  });
  // keep labels from covering each other
  for (let pass = 0; pass < 3; pass++) {
    pos.sort((a, b) => a.ly - b.ly);
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
      const A = pos[i], B = pos[j];
      if (A.lx < B.lx + B.lw + 8 && B.lx < A.lx + A.lw + 8 && B.ly < A.ly + A.lh + 8) {
        B.ly = A.ly + A.lh + 8;
        if (B.ly + B.lh > h - pad) { B.ly = h - pad - B.lh; A.ly = Math.max(pad + 40, B.ly - A.lh - 8); }
      }
    }
  }
  pos.forEach(({ L, x, y, lx, ly, lw, lh, side }) => {
    L.el.style.transform = `translate(${lx.toFixed(1)}px,${ly.toFixed(1)}px)`;
    const ex = side < 0 ? lx + lw : lx, ey = ly + lh / 2;
    L.line.setAttribute("points", `${ex.toFixed(1)},${ey.toFixed(1)} ${(side < 0 ? ex + 14 : ex - 14).toFixed(1)},${ey.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`);
    L.dot.setAttribute("cx", x.toFixed(1)); L.dot.setAttribute("cy", y.toFixed(1));
  });
}
/* ---------- photo view: turn the drawing to the render's angle, then cross-fade ---------- */
function screenRect() { // on-screen bounds of the drawing
  const { cam, model } = V, w = V.box.clientWidth, h = V.box.clientHeight, v = new T.Vector3();
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  model.updateMatrixWorld(true);
  model.traverse(o => { if (!o.isLineSegments) return; const a = o.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 9) { v.set(a[i], a[i + 1], a[i + 2]).applyMatrix4(o.matrixWorld).project(cam); const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } });
  return [x0, y0, x1, y1];
}
function placePhoto() { // fit the vehicle in the photo onto the drawing's footprint
  const pv = V.pv; if (!pv || !V.model) return;
  const [x0, y0, x1, y1] = screenRect(), [a, b, c, d] = pv.rect, sc = (x1 - x0) / (c - a);
  Object.assign(pv.img.style, { width: (pv.size[0] * sc).toFixed(1) + "px", left: (x0 - a * sc).toFixed(1) + "px", top: ((y0 + y1) / 2 - (b + d) / 2 * sc).toFixed(1) + "px" });
}
function showPhoto() { const pv = V.pv; pv.shown = true; draw(); placePhoto(); V.box.classList.add("u3-on"); }
function setPhoto(on) {
  const pv = V.pv; if (!pv) return;
  V.photo = on; pv.btn.setAttribute("aria-pressed", String(on)); pv.btn.firstChild.textContent = on ? pv.texts[1] : pv.texts[0];
  if (on) {
    const [py, pp] = PHOTO_VIEW[V.type] || [-.6, .45], tw = Math.PI * 2;
    V.tyaw = py + Math.round((V.yaw - py) / tw) * tw; V.tpitch = pp;
    V.box.classList.add("u3-turning"); pv.shown = false; kick();
    clearTimeout(pv.to); pv.to = setTimeout(() => { if (V.photo && !pv.shown) showPhoto(); }, V.reduce ? 0 : 1400);
  } else {
    pv.shown = false; clearTimeout(pv.to); V.box.classList.remove("u3-on", "u3-turning");
    V.idle = performance.now() + 2500; kick();
  }
}
function disposeModel() {
  if (!V.model) return; V.scene.remove(V.model);
  V.model.traverse(o => { if (o.geometry) o.geometry.dispose(); }); V.model = null;
}

/* public: mount the viewer into a panel element */
export function mount(box, { type, labels = [], sides = [], reduce = false, label = "", photo = null }) {
  if (!MODELS[type]) return false;
  try { viewer(); } catch (e) { return false; }
  if (!V.renderer.getContext()) return false;
  V.reduce = reduce;
  if (V.box && V.box !== box) { V.io.unobserve(V.box); V.ro.unobserve(V.box); }
  V.box = box;
  disposeModel(); V.type = type;
  const kit = new Kit(); const anchors = MODELS[type](kit); V.model = kit.finish(); V.scene.add(V.model);
  const bb = new T.Box3().setFromObject(V.model), sphere = bb.getBoundingSphere(new T.Sphere());
  V.center.copy(sphere.center); V.radius = sphere.radius; V.anchors = anchors.map(a => new T.Vector3(...a));
  // overlay: leader lines + labels
  box.querySelector(".u3-layer")?.remove();
  const layer = document.createElement("div"); layer.className = "u3-layer"; layer.setAttribute("aria-hidden", "true");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("class", "u3-lines"); layer.appendChild(svg);
  V.labs = labels.map((txt, i) => {
    const el = document.createElement("span"); el.className = "u3-lab"; el.textContent = txt; layer.appendChild(el);
    const line = document.createElementNS(svg.namespaceURI, "polyline"); const dot = document.createElementNS(svg.namespaceURI, "circle"); dot.setAttribute("r", "3.5");
    svg.append(line, dot); return { el, line, dot, side: sides[i] || (i % 2 ? "r" : "l") };
  });
  V.el.setAttribute("aria-label", label);
  box.prepend(V.el); box.appendChild(layer); box.classList.add("is3d");
  // render + toggle button
  box.querySelectorAll(".u3-photo,.u3-view").forEach(n => n.remove()); clearTimeout(V.pv?.to); V.pv = null;
  if (photo) {
    const wrap = document.createElement("div"); wrap.className = "u3-photo"; wrap.style.background = photo.bg || "#f0f0f0";
    const img = new Image(); img.src = photo.src; img.alt = photo.alt || ""; img.decoding = "async"; wrap.appendChild(img);
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "fbtn fbtn-p corners u3-view"; btn.append(document.createTextNode(photo.texts[0]));
    btn.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8Z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>');
    box.append(wrap, btn);
    V.pv = { img, btn, rect: photo.rect, size: photo.size, texts: photo.texts, shown: false, to: 0 };
    btn.addEventListener("click", () => setPhoto(!V.photo));
  }
  const keep = V.photo && V.pv; box.classList.remove("u3-on", "u3-turning");
  const [hy, hp] = PHOTO_VIEW[type] || [-.75, .32]; V.home = [hy, hp];
  if (!keep) { V.yaw = V.tyaw = hy; V.pitch = V.tpitch = hp; V.idle = performance.now() + 2500; }
  V.io.observe(box); V.ro.observe(box); size();
  if (keep) { const [py, pp] = PHOTO_VIEW[type] || [-.6, .45]; V.yaw = V.tyaw = py; V.pitch = V.tpitch = pp; setPhoto(true); }
  else V.photo = false;
  requestAnimationFrame(() => { draw(); if (V.photo && V.pv?.shown) placePhoto(); kick(); });
  return true;
}
