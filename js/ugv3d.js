/* Terron · interactive wireframe UGV models for the product overview.
   Hidden-line look: solid faces in the panel colour hide what is behind them,
   edges are drawn on top. Drag (or arrow keys) to rotate. */
import * as T from "./vendor/three.module.min.js";

const BG = 0x171819, LINE = 0xe2e5e5, ACC = 0xff555b;
const fillMat = new T.MeshBasicMaterial({ color: BG, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const lineMat = new T.LineBasicMaterial({ color: LINE, transparent: true, opacity: .77 });
const faintMat = new T.LineBasicMaterial({ color: LINE, transparent: true, opacity: .28 });
const accMat = new T.LineBasicMaterial({ color: ACC });

/* ---------- geometry builder ---------- */
class Kit {
  constructor() { this.group = new T.Group(); this.faces = []; this.l = []; this.a = []; this.f = []; }
  m(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
  }
  put(g, mat, acc = false, thr = 25, fill = true, faint = false) {
    g.applyMatrix4(mat);
    if (fill) this.faces.push((g.index ? g.toNonIndexed() : g).attributes.position.array);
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
    this.cyl(r*.83,w*1.02,x,y,z,"z",acc,32);
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3;
      this.cyl(.012,.018,x+Math.sin(a)*r*.29,y+Math.cos(a)*r*.29,z+s*w*.56,"z",acc,6);
    }
    for (let i = 0; i < 26; i++) { const a = i * Math.PI * 2 / 26; this.box(.05, .03, w * .9, x + Math.sin(a) * r, y + Math.cos(a) * r, z, acc, [0, 0, -a]); }
  }
  track(len, h, r, w, x0, y0, z, acc, road = 5) { // belt around a stadium contour
    const L = len / 2, outer = new T.Shape(), hole = new T.Path(), t = .055;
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
    // Flush hub covers, rim steps and fasteners
    const side = Math.sign(z);
    const hub = (px, py, radius, bolts) => {
      this.cyl(radius, w * .8, px, py, z, "z", acc, 36);
      this.cyl(radius * .79, w * .86, px, py, z, "z", acc, 32);
      this.cyl(radius * .37, w * .94, px, py, z, "z", acc, 24);
      this.cyl(radius * .22, w * .99, px, py, z, "z", acc, 12);
      for(let i=0;i<bolts;i++){
        const a=2*Math.PI*i/bolts;
        this.cyl(.009,.012,px+Math.sin(a)*radius*.63,py+Math.cos(a)*radius*.63,z+side*w*.44,"z",acc,6);
      }
    };
    const end = L - R, big = R - t - .008;
    this.box(2*end,.14,w*.42,x0,y0+R+.015,z);
    for (const sign of [-1,1]) hub(x0+sign*end,y0+R,big,8);
    const span=2*(end-big), small=Math.min(span/road*.47,R*.47);
    for(let i=0;i<road;i++){
      const px=x0+span*((i+.5)/road-.5), py=y0+t+small;
      this.rod([px,py,z],[px-.075,y0+R+.06,z],.033);
      hub(px,py,small,5);
    }
  }
  rails(x0, x1, y, z0, z1, hgt, posts = 4, acc) {
    const zs = [z0, z1];
    for (const z of zs) { this.rod([x0, y + hgt, z], [x1, y + hgt, z], .016, acc); this.rod([x0, y + hgt * .5, z], [x1, y + hgt * .5, z], .01, acc); for (let i = 0; i <= posts; i++) { const x = x0 + (x1 - x0) * i / posts; this.rod([x, y, z], [x, y + hgt, z], .014, acc); } }
    for (const x of [x0, x1]) { this.rod([x, y + hgt, z0], [x, y + hgt, z1], .016, acc); this.rod([x, y + hgt * .5, z0], [x, y + hgt * .5, z1], .01, acc); }
  }
  hull(len, yb, yt, w, nose = .22, acc) {
    const L = len / 2;
    this.prism([[-L, yb], [L - nose, yb], [L, yb + nose * .7], [L, yt - .08], [L - nose * 1.1, yt], [-L + .05, yt], [-L, yt - .06]], w, 0, acc);
    for (const s of [-1,1]){
      for(let i=0;i<4;i++){
        const span=(len-nose-.14)/4, x=-L+.07+(i+.5)*span;
        this.box(span-.014,yt-yb-.095,.014,x,(yb+yt)/2,s*(w/2+.006));
        for(const dx of [-1,1])for(const dy of [-1,1])
          this.cyl(.01,.012,x+dx*(span/2-.04),(yb+yt)/2+dy*((yt-yb)/2-.085),s*(w/2+.016),"z",false,6);
      }
      this.box(.045,.085,.17,L-.002,yt-.14,s*w*.32);
      for(const dz of [-.038,.038]){
        this.cyl(.032,.028,L+.026,yt-.14,s*w*.32+dz,"x");
        this.cyl(.022,.03,L+.029,yt-.14,s*w*.32+dz,"x");
      }
    }
    for(let i=-4;i<=4;i++)this.box(.012,.08,.014,L+.004,yt-.14,i*.026);
  }
  finish() {
    const add = (arrs, mat, Kind = T.LineSegments) => { if (!arrs.length) return; const n = arrs.reduce((s, a) => s + a.length, 0), buf = new Float32Array(n); let o = 0; for (const a of arrs) { buf.set(a, o); o += a.length; } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(buf, 3)); this.group.add(new Kind(g, mat)); };
    add(this.faces, fillMat, T.Mesh); add(this.l, lineMat); add(this.f, faintMat); add(this.a, accMat);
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
    k.hull(2.21,.28,.72,.91,.22);
    k.box(2.1,.075,1.43,-.04,.681,0);
    for (const s of [-1,1]){
      k.track(2.4,.3,.14,.275,0,.02,s*.59,true);
      // Equipment lockers with inset panels, latches and tie-down loops
      for(let i=0;i<4;i++){
        const x=-.83+i*.49;
        k.box(.482,.218,.245,x,.805,s*.594);
        k.box(.472,.024,.25,x,.925,s*.594);
        k.box(.405,.148,.008,x,.807,s*.719);
        for(const dx of [-.18,.18]) for(const y of [.752,.86])
          k.cyl(.009,.012,x+dx,y,s*.726,"z",false,6);
        k.box(.084,.046,.016,x,.861,s*.731);
        k.box(.054,.023,.024,x,.866,s*.738);
        for(const dx of [-.06,.06]) k.box(.017,.038,.018,x+dx,.952,s*.59);
        k.box(.135,.014,.018,x,.97,s*.59);
      }
      k.box(.05,.198,.25,.915,.802,s*.592);
      for(const dz of [-.054,.054]){
        k.cyl(.041,.022,.952,.822,s*.592+dz,"x");
        k.cyl(.028,.027,.957,.822,s*.592+dz,"x");
      }
      for(let i=0;i<6;i++)k.box(.018,.008,.155,.55+i*.04,.942,s*.594);
    }
    for(let i=0;i<14;i++) k.box(.13,.018,.935,-1.01+i*.14,.73,0);
    for(const x of [-1.07,.89]){
      for(const y of [.76,.85,.94]) k.box(.04,.029,.95,x,y,0);
      for(const z of [-.45,-.21,.21,.45])k.box(.048,.235,.035,x,.84,z);
    }
    k.box(.22,.12,.285,.887,.993,.31);
    k.box(.24,.014,.3,.887,1.056,.31);
    for(const z of [.24,.38])k.cyl(.032,.016,1.003,.997,z,"x",true);
    k.box(.043,.08,.043,.82,1.104,.41);
    k.rod([.82,1.14,.41],[.75,1.355,.41],.006);
    return [[-.44,.753,-.07],[.91,.31,-.73],[.89,1.046,.32]];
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
    k.cyl(.2, .14, -.95, .97, 0, "y", true, 10); k.box(.22, .32, .22, -.95, 1.17, 0, true);
    k.rod([-.95, 1.3, 0], [-.4, 1.95, 0], .05, true); k.rod([-.4, 1.95, 0], [.55, 1.6, 0], .04, true);
    k.cyl(.07, .18, -.4, 1.95, 0, "z"); k.rod([.55, 1.6, 0], [.55, 1.25, 0], .006); k.box(.1, .08, .06, .55, 1.22, 0, true);
    return [[-.4, 1.95, 0], [.4, .7, W / 2 + .02], [1.18, .45, W / 2 + .36]];
  },
  rescue(k) { // PHOENIX
    const W = 1.0, r = .27;
    k.hull(2.2, .28, .7, W, .24);
    for (const x of [-.75, 0, .75]) for (const z of [-1, 1]) k.wheel(r, .22, x, r, z * (W / 2 + .14), true);
    k.box(1.8, .03, W * .92, -.1, .715, 0);
    k.cyl(.13, .1, .55, .77, 0, "y", true, 10); k.rod([.55, .82, 0], [.85, 1.25, 0], .035, true); k.cyl(.05, .12, .85, 1.25, 0, "z");
    k.rod([.85, 1.25, 0], [1.25, 1.02, 0], .03, true); k.box(.07, .14, .16, 1.28, .95, 0, true);
    k.rod([-.75, .72, 0], [-.75, 1.45, 0], .03, true); k.box(.16, .1, .26, -.75, 1.5, 0, true); k.cyl(.035, .03, -.66, 1.5, .07, "x"); k.cyl(.035, .03, -.66, 1.5, -.07, "x");
    k.box(.04, .05, .18, -.75, 1.38, .16);
    return [[1.05, 1.15, 0], [-.75, 1.52, .13], [.75, r + .05, W / 2 + .26]];
  }
};


// Reuse one WebGL context across all tabs. Each model is one depth mesh
// plus a small number of line batches, even for the individual track links.
let V;
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const icons={
  minus:"M5 12h14", plus:"M5 12h14M12 5v14",
  reset:"M4 10a8 8 0 1 1 1 7M4 4v6h6",
  labels:"M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  expand:"M4 10V4h6m4 0h6v6m0 4v6h-6M4 14v6h6",
  close:"M5 5l14 14M5 19L19 5",
  spin:"M6 4v16l13-8Z",pause:"M9 6v12M15 6v12",
  orbit:"M7 16c-7-2-7-7 0-9s15 0 15 5c0 3-4 5-11 5m3-3-3 3 3 3"
};
const icon=id=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="'+icons[id]+'"/></svg>';
function schedule(){
  if(!V.raf && V.visible && V.box?.isConnected && !document.hidden) V.raf=requestAnimationFrame(render);
}
function render(now){
  V.raf=0;
  if(!V.visible||!V.box.isConnected||document.hidden)return;
  if(V.spinning) V.model.rotation.y+=clamp(now-V.last,0,50)*.00023;
  V.last=now;
  draw();
  if(V.spinning)schedule();
}
function size(){
  const {box,renderer,cam}=V;
  const w=box.clientWidth,h=box.clientHeight;
  if(!w||!h)return;
  V.w=w;V.h=h;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  renderer.setSize(w,h,false);
  cam.aspect=w/h;
  draw();
}
function updateButton(key,name,title){
  const btn=V.controls[key];
  btn.innerHTML=icon(name);
  btn.title=title;
  btn.setAttribute("aria-label",title);
}
function spin(on){
  V.spinning=on;
  updateButton("spin",on?"pause":"spin",on?V.ui.pause:V.ui.spin);
  schedule();
}
function zoom(value){
  V.zoom=clamp(value,1,3);
  V.controls.minus.disabled=V.zoom<=1;
  V.controls.plus.disabled=V.zoom>=3;
  if(V.zoom===1)V.dx=V.dy=0;
  schedule();
}
function reset(){
  spin(false);
  V.model.rotation.y=V.type==="track"?-2.24:-.83;
  V.pitch=V.type==='track' ? .273 : .32;
  zoom(1);
}
function turn(x,y){
  V.model.rotation.y+=x;
  V.pitch=clamp(V.pitch+y,-.45,1.52);
  schedule();
}
function viewer(){
  if(V)return;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:"low-power"});
  const el=renderer.domElement;
  el.className="u3-canvas";el.tabIndex=0;
  V={renderer,el,scene:new T.Scene(),cam:new T.PerspectiveCamera(26,1,.05,100),last:0,points:new Map()};
  V.io=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.target===V.box){V.visible=e.isIntersecting;schedule()}
  });
  V.ro=new ResizeObserver(size);
  document.addEventListener("visibilitychange",schedule);
  const points=V.points;
  function pair(){
    const [a,b]=points.values();
    return {span:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  }
  el.addEventListener("pointerdown",e=>{
    if(e.button!==0||points.size>=2)return;
    el.setPointerCapture(e.pointerId);
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    V.box.classList.add("u3-drag");spin(false);
  });
  el.addEventListener("pointermove",e=>{
    const old=points.get(e.pointerId);if(!old)return;
    const before=points.size===2?pair():null;
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(before){
      const after=pair();
      zoom(V.zoom*after.span/before.span);
      V.dx+=after.x-before.x;V.dy+=after.y-before.y;
    }else if(e.shiftKey&&V.zoom>1){
      V.dx+=e.clientX-old.x;V.dy+=e.clientY-old.y;schedule();
    }else turn((e.clientX-old.x)*5/V.w,(e.clientY-old.y)*3/V.h);
  });
  for(const action of ["pointerup","pointercancel","lostpointercapture"])el.addEventListener(action,e=>{
    points.delete(e.pointerId);if(!points.size)V.box.classList.remove("u3-drag");
  });
  el.addEventListener("dblclick",reset);
  el.addEventListener("wheel",e=>{
    if(!e.ctrlKey&&!V.dialog.open&&document.activeElement!==el)return;
    const next=clamp(V.zoom*Math.exp(-e.deltaY*(e.deltaMode ? .05 : .0016)),1,3);
    if(next!==V.zoom||e.ctrlKey||V.dialog.open)e.preventDefault();
    spin(false);zoom(next);
  },{passive:false});
  el.addEventListener("keydown",e=>{
    const step={ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key];
    if(step)turn(...step);
    else if(["=","+"].includes(e.key))zoom(V.zoom*1.25);
    else if(e.key==="-")zoom(V.zoom/1.25);
    else if(e.key==="Home"||e.key==="0")reset();
    else return;
    e.preventDefault();spin(false);
  });
}
function draw(){
  const {cam,model,center,w,h,zoom:z}=V;
  if(!model||!w||!h)return;
  // A perspective camera with optical zoom keeps near details in focus
  // without clipping through the vehicle. Reserve space for the controls.
  const height=V.height*Math.cos(V.pitch)+V.width*Math.abs(Math.sin(V.pitch))*(V.type==="track" ? .76 : .9);
  const frame=Math.max(V.width/(cam.aspect*.91),height/(h<420 ? .64 : .76));
  const dist=frame/(2*Math.tan(cam.fov*Math.PI/360))+.13*V.width;
  cam.position.set(0,center.y+Math.sin(V.pitch)*dist,Math.cos(V.pitch)*dist);
  cam.lookAt(0,center.y,0);
  cam.zoom=z;
  V.dx=clamp(V.dx,-w*(z-1)*.44,w*(z-1)*.44);
  V.dy=clamp(V.dy,-h*(z-1)*.44,h*(z-1)*.44);
  cam.setViewOffset(w,h,-V.dx,-V.dy+(V.type==="track" ? .064 : .035)*Math.min(w,h),w,h);
  V.renderer.render(V.scene,cam);
  if(V.layer.hidden)return;
  const positions=V.labs.map((lab,i)=>{
    const p=V.anchors[i].clone().applyMatrix4(model.matrixWorld).project(cam);
    return {lab,x:(1+p.x)*w/2,y:(1-p.y)*h/2,i};
  });
  const bottom={track:1,wheel4:0,rescue:2,heavy:2,evac:1}[V.type];
  const top=positions.filter(a=>a.i!==bottom).sort((a,b)=>a.x-b.x);
  const pad=w<520?12:22;
  for(const a of positions){
    const {lab,x,y}=a,low=a.i===bottom;
    const left=low?(y>h-115 ? x>w/2 : x<w/2):a===top[0];
    const width=lab.el.offsetWidth,ht=lab.el.offsetHeight;
    const lx=left?pad:w-width-pad;
    const ly=low?h-ht-(h<420?63:76):Math.max(56,h*.145);
    const ex=clamp(x,lx+12,lx+width-12),ey=low?ly:ly+ht;
    const visible=x>4&&y>4&&x<w-4&&y<h-48&&(V.zoom===1||(!low?y>ey+6:y<ey-6));
    for(const node of [lab.el,lab.line,lab.dot])node.style.visibility=visible?"visible":"hidden";
    lab.el.style.transform="translate("+lx+"px,"+ly+"px)";
    const bend=ey+(low?-1:1)*Math.min(Math.abs(y-ey)*.65,Math.max(15,Math.abs(y-ey)-Math.abs(x-ex)));
    lab.line.setAttribute("points",[ex,ey,ex,bend,x,y].join(" "));
    lab.dot.setAttribute("cx",x);lab.dot.setAttribute("cy",y);
  }
}

export function mount(box,{type,labels,lang,label}){
  if(!MODELS[type])return;
  try{viewer()}catch{return}
  if(V.model){
    V.io.disconnect();V.ro.disconnect();
    V.scene.remove(V.model);
    V.model.traverse(o=>o.geometry?.dispose());
    V.points.clear();
  }
  V.box=box;V.type=type;V.visible=false;
  const kit=new Kit();
  const anchors=MODELS[type](kit);
  V.model=kit.finish();
  V.scene.add(V.model);
  const bounds=new T.Box3().setFromObject(V.model);
  const extent=bounds.getSize(new T.Vector3());
  V.center=bounds.getCenter(new T.Vector3());
  V.width=Math.hypot(extent.x,extent.z);
  V.height=extent.y;
  V.anchors=anchors.map(a=>new T.Vector3(...a));
  V.el.setAttribute("aria-label",label);
  const uk=lang==="uk";
  V.ui=uk?{
    spin:"Автообертання",pause:"Призупинити обертання",minus:"Віддалити",plus:"Наблизити",
    labels:"Підписи деталей",reset:"Початковий ракурс",expand:"На весь екран",close:"Згорнути"
  }:{
    spin:"Auto-rotate",pause:"Pause rotation",minus:"Zoom out",plus:"Zoom in",
    labels:"Part labels",reset:"Reset view",expand:"Full screen",close:"Exit full screen"
  };
  const layer=V.layer=document.createElement("div");
  layer.className="u3-layer";layer.setAttribute("aria-hidden","true");
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("class","u3-lines");layer.append(svg);
  V.labs=labels.map(txt=>{
    const el=document.createElement("span");el.className="u3-lab";el.textContent=txt;layer.append(el);
    const line=document.createElementNS(svg.namespaceURI,"polyline"),dot=document.createElementNS(svg.namespaceURI,"circle");
    dot.setAttribute("r",3);svg.append(line,dot);return {el,line,dot};
  });
  const bar=document.createElement("div");
  bar.className="u3-tools";
  bar.innerHTML='<span>'+icon("orbit")+'360°</span>';
  V.controls={};
  const actions={
    spin:()=>spin(!V.spinning),
    labels:()=>{layer.hidden=!layer.hidden;V.controls.labels.setAttribute("aria-pressed",String(!layer.hidden));schedule()},
    minus:()=>zoom(V.zoom/1.25),plus:()=>zoom(V.zoom*1.25),reset,
    expand:()=>{if(dialog.open)dialog.close();else{
      parent.style.minHeight=box.offsetHeight+"px";dialog.append(box);dialog.showModal();updateButton("expand","close",V.ui.close);
      V.el.focus({preventScroll:true});size();
    }}
  };
  for(const [id,fn] of Object.entries(actions)){
    const btn=V.controls[id]=document.createElement("button");
    btn.type="button";btn.dataset.view=id;updateButton(id,id,V.ui[id]);
    btn.onclick=fn;bar.append(btn);
  }
  V.controls.labels.setAttribute("aria-pressed","true");
  const parent=box.parentNode,dialog=V.dialog=document.createElement("dialog");
  dialog.className="u3-dialog";dialog.setAttribute("aria-label",label);
  parent.append(dialog);
  dialog.addEventListener("close",()=>{
    if(V.box!==box)return;
    parent.prepend(box);parent.style.minHeight="";updateButton("expand","expand",V.ui.expand);
    V.controls.expand.focus({preventScroll:true});size();
  });
  box.prepend(V.el);box.append(layer,bar);box.classList.add("is3d");
  reset();V.io.observe(box);V.ro.observe(box);size();
}
