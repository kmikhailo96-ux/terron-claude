/* Terron · interactive wireframe UGV models for the product overview.
   Hidden-line look: solid faces in the panel colour hide what is behind them,
   edges are drawn on top. Drag (or arrow keys) to rotate. */
import * as T from "./vendor/three.module.min.js";

const BG = 0x191919, LINE = 0xd3d6cc, ACC = 0xff5a62;
const fillMat = new T.MeshBasicMaterial({ color: BG, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const lineMat = new T.LineBasicMaterial({ color: LINE, transparent: true, opacity: .72 });
const faintMat = new T.LineBasicMaterial({ color: LINE, transparent: true, opacity: .28 });
const accMat = new T.LineBasicMaterial({ color: ACC });

/* ---------- geometry builder ---------- */
class Kit {
  constructor() { this.group = new T.Group(); this.l = []; this.a = []; this.f = []; }
  m(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
  }
  put(g, mat, acc = false, thr = 25, fill = true, faint = false) {
    g.applyMatrix4(mat);
    if (fill) this.group.add(new T.Mesh(g, fillMat));
    const e = new T.EdgesGeometry(g, thr).attributes.position.array;
    (acc ? this.a : faint ? this.f : this.l).push(e);
    return g;
  }
  box(w, h, d, x, y, z, acc, r = [0, 0, 0]) { return this.put(new T.BoxGeometry(w, h, d), this.m(x, y, z, ...r), acc); }
  cyl(r, len, x, y, z, axis = "z", acc, seg = 22) {
    const rot = axis === "z" ? [Math.PI / 2, 0, 0] : axis === "x" ? [0, 0, Math.PI / 2] : [0, 0, 0];
    return this.put(new T.CylinderGeometry(r, r, len, seg), this.m(x, y, z, ...rot), acc, 30);
  }
  rod(a, b, r = .018, acc, fill = true) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), len = d.length();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    const mat = new T.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), q, new T.Vector3(1, 1, 1));
    return this.put(new T.CylinderGeometry(r, r, len, 6), mat, acc, 40, fill);
  }
  prism(pts, width, z = 0, acc) { // side profile in X/Y, extruded across Z
    const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
    const g = new T.ExtrudeGeometry(s, { depth: width, bevelEnabled: false });
    return this.put(g, this.m(0, 0, z - width / 2), acc, 20);
  }
  wheel(r, w, x, y, z, acc) {
    const s = Math.sign(z) || 1;
    this.cyl(r, w, x, y, z, "z", acc, 26);
    this.cyl(r * .62, w * 1.06, x, y, z, "z", false, 22);
    this.cyl(r * .2, w * 1.16, x, y, z, "z", false, 12);
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; this.box(.025, r * .4, .02, x + Math.sin(a) * r * .41, y + Math.cos(a) * r * .41, z + s * w * .53, false, [0, 0, -a]); }
    for (let i = 0; i < 18; i++) { const a = i * Math.PI * 2 / 18; this.box(.05, .03, w * .9, x + Math.sin(a) * r, y + Math.cos(a) * r, z, acc, [0, 0, -a]); }
  }
  track(len, h, r, w, x0, y0, z, acc, road = 5) { // belt around a stadium contour
    const L = len / 2, outer = new T.Shape(), hole = new T.Path(), t = .055;
    const stad = (p, R, Lh) => { p.moveTo(-Lh, y0 - R + r); p.lineTo(Lh, y0 - R + r); p.absarc(Lh, y0 + h / 2, R, -Math.PI / 2, Math.PI / 2, false); p.lineTo(-Lh, y0 + h / 2 + R); p.absarc(-Lh, y0 + h / 2, R, Math.PI / 2, Math.PI * 1.5, false); };
    const R = h / 2 + r;
    outer.moveTo(-L + R, y0); outer.lineTo(L - R, y0); outer.absarc(L - R, y0 + R, R, -Math.PI / 2, Math.PI / 2, false); outer.lineTo(-L + R, y0 + 2 * R); outer.absarc(-L + R, y0 + R, R, Math.PI / 2, Math.PI * 1.5, false);
    const Ri = R - t; hole.moveTo(-L + R, y0 + t); hole.absarc(-L + R, y0 + R, Ri, Math.PI * 1.5, Math.PI / 2, true); hole.lineTo(L - R, y0 + 2 * R - t); hole.absarc(L - R, y0 + R, Ri, Math.PI / 2, -Math.PI / 2, true); hole.lineTo(-L + R, y0 + t);
    outer.holes.push(hole);
    this.put(new T.ExtrudeGeometry(outer, { depth: w, bevelEnabled: false, curveSegments: 14 }), this.m(x0, 0, z - w / 2), acc, 30);
    // tread cleats along the contour
    const per = 2 * (len - 2 * R) + 2 * Math.PI * R, n = Math.round(per / .085);
    for (let i = 0; i < n; i++) {
      let d = i * per / n, px, py, ang; const st = len - 2 * R;
      if (d < st) { px = -L + R + d; py = y0; ang = 0; }
      else if ((d -= st) < Math.PI * R) { ang = d / R; px = L - R + Math.sin(ang) * R; py = y0 + R - Math.cos(ang) * R; }
      else if ((d -= Math.PI * R) < st) { px = L - R - d; py = y0 + 2 * R; ang = Math.PI; }
      else { d -= st; ang = Math.PI + d / R; px = -L + R + Math.sin(ang) * R; py = y0 + R - Math.cos(ang) * R; }
      const nx = Math.sin(ang) * .018, ny = -Math.cos(ang) * .018;
      this.box(.04, .026, w * 1.02, x0 + px + nx, py + ny, z, acc, [0, 0, ang]);
    }
    // sprocket, idler and road wheels
    this.cyl(R - t - .01, w * .7, x0 + L - R, y0 + R, z, "z", false, 20);
    this.cyl(R - t - .01, w * .7, x0 - L + R, y0 + R, z, "z", false, 20);
    for (let i = 0; i < road; i++) { const px = -L + R + (i + .5) * (len - 2 * R) / road; this.cyl(.11, w * .76, x0 + px, y0 + t + .11, z, "z", false, 16); this.cyl(.04, w * .9, x0 + px, y0 + t + .11, z, "z", false, 8); }
  }
  rails(x0, x1, y, z0, z1, hgt, posts = 4, acc) {
    const zs = [z0, z1];
    for (const z of zs) { this.rod([x0, y + hgt, z], [x1, y + hgt, z], .016, acc); this.rod([x0, y + hgt * .5, z], [x1, y + hgt * .5, z], .01, acc); for (let i = 0; i <= posts; i++) { const x = x0 + (x1 - x0) * i / posts; this.rod([x, y, z], [x, y + hgt, z], .014, acc); } }
    for (const x of [x0, x1]) { this.rod([x, y + hgt, z0], [x, y + hgt, z1], .016, acc); this.rod([x, y + hgt * .5, z0], [x, y + hgt * .5, z1], .01, acc); }
  }
  hull(len, yb, yt, w, nose = .22, acc) {
    const L = len / 2;
    this.prism([[-L, yb], [L - nose, yb], [L, yb + nose * .7], [L, yt - .08], [L - nose * 1.1, yt], [-L + .05, yt], [-L, yt - .06]], w, 0, acc);
    // panel seams and bolts on the sides
    for (const s of [-1, 1]) for (let i = 1; i < 4; i++) { const x = -L + i * len / 4; this.rod([x, yb + .04, s * (w / 2 + .002)], [x, yt - .04, s * (w / 2 + .002)], .004, false, false); }
  }
  finish() {
    const add = (arrs, mat) => { if (!arrs.length) return; const n = arrs.reduce((s, a) => s + a.length, 0), buf = new Float32Array(n); let o = 0; for (const a of arrs) { buf.set(a, o); o += a.length; } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(buf, 3)); this.group.add(new T.LineSegments(g, mat)); };
    add(this.l, lineMat); add(this.f, faintMat); add(this.a, accMat);
    return this.group;
  }
}

/* ---------- the five platforms (front = +X) ---------- */
const MODELS = {
  wheel4(k) { // SCOUT
    const W = 1.0, r = .3;
    k.hull(1.9, .26, .62, W, .2);
    for (const x of [-.62, .62]) for (const z of [-1, 1]) k.wheel(r, .2, x, r, z * (W / 2 + .13), true);
    k.box(1.5, .03, W * .92, -.1, .635, 0);
    k.rails(-.85, .65, .65, -W * .46, W * .46, .2, 4);
    k.rod([-.85, .62, -.3], [-.85, 1.18, -.3], .025); k.box(.1, .07, .1, -.85, 1.22, -.3); k.rod([-.85, 1.25, -.3], [-.85, 1.48, -.3], .006);
    k.box(.05, .07, .16, .955, .45, -.3); k.box(.05, .07, .16, .955, .45, .3);
    return [[.62, r + .1, W / 2 + .24], [-.1, .85, W * .46], [-.85, 1.25, -.3]];
  },
  track(k) { // ATLAS
    const W = .86;
    k.hull(2.1, .3, .72, W, .24);
    for (const z of [-1, 1]) k.track(2.4, .3, .14, .26, 0, .02, z * (W / 2 + .15), true);
    k.box(1.7, .04, W + .5, -.1, .74, 0);
    for (let i = 0; i < 4; i++) k.box(.12, .03, .05, -.8 + i * .45, .775, (W + .5) / 2 - .06);
    k.rails(-.95, .7, .76, -(W + .5) / 2, (W + .5) / 2, .18, 5);
    k.box(.28, .16, .4, .72, .84, 0, true); k.rod([.72, .92, .12], [.72, 1.2, .12], .006);
    return [[-.3, .8, (W + .5) / 2], [1.1, .25, W / 2 + .28], [.72, .92, 0]];
  },
  evac(k) { // LIFELINE
    const W = .9;
    k.hull(2.3, .3, .66, W, .26);
    for (const z of [-1, 1]) k.track(2.6, .3, .14, .26, 0, .02, z * (W / 2 + .15), false, 6);
    for (const x of [-.75, -.15, .45]) for (const z of [-1, 1]) k.rod([x, .66, z * .3], [x, .84, z * .3], .03, true);
    k.box(1.6, .03, W + .3, -.15, .86, 0);
    for (const z of [-.25, .25]) { k.box(1.5, .05, .42, -.15, .91, z); k.rod([-.9, .96, z - .2], [.6, .96, z - .2], .012); k.rod([-.9, .96, z + .2], [.6, .96, z + .2], .012); }
    for (const x of [-.85, -.15, .55]) { const pts = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; pts.push([x, .88 + Math.sin(a) * .5, Math.cos(a) * (W / 2 + .12)]); } for (let i = 1; i < pts.length; i++) k.rod(pts[i - 1], pts[i], .018); }
    k.rod([-.85, 1.38, 0], [.55, 1.38, 0], .016); k.rod([-.85, 1.24, .38], [.55, 1.24, .38], .012); k.rod([-.85, 1.24, -.38], [.55, 1.24, -.38], .012);
    return [[-.15, .95, .25], [.45, .74, .3], [-.15, 1.38, 0]];
  },
  heavy(k) { // TITAN
    const W = 1.1;
    k.hull(2.7, .34, .86, W, .28);
    for (const z of [-1, 1]) { k.track(3.1, .36, .16, .34, 0, .02, z * (W / 2 + .19), true, 6); k.box(2.4, .06, .05, 0, .5, z * (W / 2 + .01)); }
    k.box(2.2, .04, W + .6, .1, .88, 0);
    k.rails(-.4, 1.15, .9, -(W + .6) / 2, (W + .6) / 2, .16, 4);
    k.cyl(.2, .14, -.95, .97, 0, "y", true); k.box(.22, .32, .22, -.95, 1.17, 0, true);
    k.rod([-.95, 1.3, 0], [-.4, 1.95, 0], .05, true); k.rod([-.4, 1.95, 0], [.55, 1.6, 0], .04, true);
    k.cyl(.07, .18, -.4, 1.95, 0, "z"); k.rod([.55, 1.6, 0], [.55, 1.25, 0], .006); k.box(.1, .08, .06, .55, 1.22, 0, true);
    return [[-.4, 1.95, 0], [.4, .7, W / 2 + .02], [1.45, .3, W / 2 + .36]];
  },
  rescue(k) { // PHOENIX
    const W = 1.0, r = .27;
    k.hull(2.2, .28, .7, W, .24);
    for (const x of [-.75, 0, .75]) for (const z of [-1, 1]) k.wheel(r, .22, x, r, z * (W / 2 + .14), true);
    k.box(1.8, .03, W * .92, -.1, .715, 0);
    k.cyl(.13, .1, .55, .77, 0, "y", true); k.rod([.55, .82, 0], [.85, 1.25, 0], .035, true); k.cyl(.05, .12, .85, 1.25, 0, "z");
    k.rod([.85, 1.25, 0], [1.25, 1.02, 0], .03, true); k.box(.07, .14, .16, 1.28, .95, 0, true);
    k.rod([-.75, .72, 0], [-.75, 1.45, 0], .03, true); k.box(.16, .1, .26, -.75, 1.5, 0, true); k.cyl(.035, .03, -.66, 1.5, .07, "x"); k.cyl(.035, .03, -.66, 1.5, -.07, "x");
    k.box(.04, .05, .18, -.75, 1.38, .16);
    return [[1.05, 1.15, 0], [-.75, 1.52, .13], [.75, r + .05, W / 2 + .26]];
  }
};

/* ---------- viewer (one renderer, moved between panels) ---------- */
let V = null;
function viewer() {
  if (V) return V;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 100);
  const el = renderer.domElement; el.className = "u3-canvas"; el.tabIndex = 0;
  V = { renderer, scene, cam, el, model: null, anchors: [], yaw: -.75, pitch: .32, tyaw: -.75, tpitch: .32, radius: 2, center: new T.Vector3(), last: 0, idle: 0, raf: 0, visible: false, box: null, labs: [], svg: null, reduce: false };

  let drag = null;
  el.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button !== 0) return; drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); V.idle = performance.now() + 4000; V.box?.classList.add("u3-drag"); kick(); });
  el.addEventListener("pointermove", e => { if (!drag) return; V.tyaw += (e.clientX - drag.x) * .009; V.tpitch = Math.min(.95, Math.max(-.05, V.tpitch + (e.clientY - drag.y) * .006)); drag = { x: e.clientX, y: e.clientY }; V.idle = performance.now() + 4000; kick(); });
  const end = () => { drag = null; V.box?.classList.remove("u3-drag"); };
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(n => el.addEventListener(n, end));
  el.addEventListener("dblclick", () => { V.tyaw = -.75; V.tpitch = .32; kick(); });
  el.addEventListener("keydown", e => { const k = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (!k) return; e.preventDefault(); V.tyaw += k[0]; V.tpitch = Math.min(.95, Math.max(-.05, V.tpitch + k[1])); V.idle = performance.now() + 4000; kick(); });

  V.io = new IntersectionObserver(es => { V.visible = es[0].isIntersecting; if (V.visible) kick(); }, { rootMargin: "100px" });
  V.ro = new ResizeObserver(() => { size(); kick(); });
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
  if (!V.reduce && t > V.idle) V.tyaw += dt * .22;
  const k = V.reduce ? 1 : 1 - Math.pow(.0015, dt);
  V.yaw += (V.tyaw - V.yaw) * k; V.pitch += (V.tpitch - V.pitch) * k;
  draw();
  const moving = Math.abs(V.tyaw - V.yaw) > 1e-4 || Math.abs(V.tpitch - V.pitch) > 1e-4 || (!V.reduce && t > V.idle);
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
function disposeModel() {
  if (!V.model) return; V.scene.remove(V.model);
  V.model.traverse(o => { if (o.geometry) o.geometry.dispose(); }); V.model = null;
}

/* public: mount the viewer into a panel element */
export function mount(box, { type, labels = [], sides = [], reduce = false, label = "" }) {
  if (!MODELS[type]) return false;
  try { viewer(); } catch (e) { return false; }
  if (!V.renderer.getContext()) return false;
  V.reduce = reduce;
  if (V.box && V.box !== box) { V.io.unobserve(V.box); V.ro.unobserve(V.box); }
  V.box = box;
  disposeModel();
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
  V.io.observe(box); V.ro.observe(box); size();
  requestAnimationFrame(() => { draw(); kick(); });
  return true;
}
