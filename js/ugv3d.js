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
  wheel(r,w,x,y,z,acc){
    const side=Math.sign(z);
    this.cyl(r,w,x,y,z,"z",acc,40);
    this.cyl(r*.91,w+.024,x,y,z,"z",acc,40);
    this.cyl(r*.772,w+.037,x,y,z,"z",false,40);
    this.cyl(r*.698,w+.05,x,y,z,"z",false,40);
    for(let i=0;i<10;i++){
      const t=i*Math.PI/5;
      this.cyl(.015,.014,x+Math.cos(t)*r*.606,y+Math.sin(t)*r*.606,z+side*(w/2+.028),"z",false,6);
    }
    for(let j=0;j<32;j++)for(const row of [-1,1]){
      const a=(j+row*.2)*Math.PI/16;
      this.box(.047,.033,w*.476,x+r*Math.sin(a),y+r*Math.cos(a),z+w*row*.235,acc,[0,row*.28,-a]);
    }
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
    const span=2*(end-big), small=Math.min(span/road*.47,R*.54);
    for(let i=0;i<road;i++){
      const px=x0+span*((i+.5)/road-.5), py=y0+t+small;
      this.rod([px,py,z],[px-.075,y0+R+.06,z],.033);
      hub(px,py,small,5);
    }
  }
  finish() {
    const add = (arrs, mat, Kind = T.LineSegments) => { if (!arrs.length) return; const n = arrs.reduce((s, a) => s + a.length, 0), buf = new Float32Array(n); let o = 0; for (const a of arrs) { buf.set(a, o); o += a.length; } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(buf, 3)); this.group.add(new Kind(g, mat)); };
    add(this.faces, fillMat, T.Mesh); add(this.l, lineMat); add(this.f, faintMat); add(this.a, accMat);
    return this.group;
  }
}

// Shared faceted nose, skid plate and paired lamps. Front points along +X.
function chassis(k, length, width, top, wheels=[]) {
  const l=length/2, z=width/2, y=top, a=.72;
  k.prism([[-l+.12,y-.59],[l-.14,y-.59],[l,y-.32],[l,y-.24],[l-.27,y],[-l+.05,y],[-l,y-.14]],width-.24);
  k.prism([[-l+.05,y-.24],[l,y-.24],[l-.25,y],[-l+.05,y],[-l,y-.14]],width);
  k.box(length-.36,.035,width-.04,-.12,y+.01,0);
  // Front plate and radiator louvers, placed on the sloping face
  function front(w,h,d,x,py,pz,angle=a,acc=false){
    k.box(w,h,d,l+x,y+py,pz,acc,[0,0,angle]);
  }
  front(.028,.195,.51,-.115,-.12,0);
  for(let j=-2;j<=2;j++)front(.015,.018,.465,-.097-j*.021,-.115+j*.023,0);
  for(let j=-2;j<=2;j++)front(.018,.175,.036,-.053,-.447,j*.126,-.48);
  for(const s of [-1,1]){
    front(.026,.17,.176,-.108,-.12,s*(z-.158));
    for(const dz of [-.034,.034])front(.027,.116,.041,-.091,-.105,s*(z-.158)+dz);
    front(.064,.085,.065,-.06,-.46,s*(z-.21),-.48);
    k.put(new T.TorusGeometry(.047,.011,5,18),k.m(l-.024,y-.523,s*(z-.21),0,Math.PI/2,0),false,38);
    for(let i=0;i<7;i++){
      const px=-l+.12+i*(length-.48)/6;
      k.cyl(.014,.012,px,y-.16,s*z,"z",false,6);
    }
    for(const x of wheels){
      k.cyl(.09,z*1.65,x,.445,0);
      k.prism([[x-.54,y-.24],[x-.425,y-.059],[x+.38,y-.059],[x+.53,y-.24],
        [x+.49,y-.24],[x+.35,y-.104],[x-.4,y-.104],[x-.5,y-.24]],.345,s*(z-.02));
      k.wheel(.416,.294,x,.44,s*(z+.012),true);
    }
  }
}
function carrier(k,length=3.48){
  chassis(k,length,1.32,.966);
  for(const s of [-1,1]) {
    k.track(length-.28,.4,.15,.276,-.088,.03,.532*s,true,4);
    k.box(length-.56,.048,.312,-.135,.745,s*.524);
    for(let i=0;i<3;i++)k.cyl(.068,.225,-.84+i*.75,.58,s*.53,"z",true);
  }
}
function bed(k,front,back=-1.665){
  const len=front-back,mid=(front+back)/2;
  k.box(len,.045,1.235,mid,1.01,0);
  for(let i=0;i<17;i++)k.box(.012,.013,1.115,back+.065+i*(len-.13)/16,1.037,0);
  for(const s of [-1,1]){
    k.box(len,.092,.049,mid,1.074,s*.596);
    k.box(len,.042,.047,mid,1.296,s*.596);
    for(let i=0;i<=6;i++){
      const x=back+.02+i*(len-.04)/6;
      k.box(.04,.229,.042,x,1.186,s*.596);
      k.cyl(.011,.015,x,1.067,s*.624,"z",false,6);
      if(i%2===1)k.box(.106,.052,.032,x,1.006,s*.628);
    }
  }
  for(const x of [front,back]){
    k.box(.04,.092,1.232,x,1.074,0);
    k.box(.04,.042,1.232,x,1.296,0);
    k.box(.038,.2,.042,x,1.177,0);
  }
}
function mast(k,x,y,z,h){
  k.box(.105,.043,.104,x,y+.02,z);
  k.box(.044,h,.047,x,y+h/2,z);
  k.box(.118,.084,.17,x,y+h,z);
  for(const dz of [-.036,.036])k.cyl(.026,.027,x+.064,y+h,z+dz,"x",false,14);
}
function antenna(k,x,y,z,h){
  k.cyl(.031,.12,x,y+.06,z,"y",false,8);
  k.rod([x,y+.1,z],[x,y+h,z],.008);
}
function cargo(k,x,y,w,d,h){
  const l=w/2;
  k.prism([[x-l+.04,y],[x-l,y+.04],[x-l,y+h-.052],[x-l+.056,y+h],[x+l-.056,y+h],
    [x+l,y+h-.052],[x+l,y+.04],[x+l-.04,y]],d);
  k.box(w+.012,.028,d+.012,x,y+h*.58,0);
  for(const s of [-1,1]){
    const px=x+s*w*.29;
    k.box(.064,.014,d+.036,px,y+h+.009,0);
    for(const side of [-1,1]){
      k.box(.064,h+.017,.014,px,y+h/2,side*(d/2+.012));
      k.box(.05,.061,.025,px,y+h*.58,side*(d/2+.022));
    }
  }
  for(let j=-2;j<=2;j++)k.box(.022,.012,d*.92,x+j*w*.102,y+h+.006,0);
}
// Extrude the articulated links along their local axes.
function bar(k,a,b,thickness,depth,z=0,accent=false){
  k.box(Math.hypot(b[0]-a[0],b[1]-a[1]),thickness,depth,(a[0]+b[0])/2,(a[1]+b[1])/2,z,accent,
    [0,0,Math.atan2(b[1]-a[1],b[0]-a[0])]);
}
function joint(k,p,r,depth){
  for(const s of [1,.76,.38])k.cyl(r*s,depth+(1-s)*.07,...p,0,"z",false,24);
}
function pedestal(k,x,y){
  for(const [r,dy,h] of [[.28,.045,.09],[.225,.115,.064],[.198,.159,.028]])
    k.cyl(r,h,x,y+dy,0,"y",false,24);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    k.cyl(.014,.019,x+Math.cos(a)*.248,y+.1,Math.sin(a)*.248,"y",false,6);
  }
}
const MODELS={
  track(k){ // Scout
    carrier(k);bed(k,1.32);
    mast(k,1.31,1.305,-.584,.298);
    return [[-.8,1.29,.596],[.82,.24,.679],[1.31,1.61,-.584]];
  },
  wheel4(k){ // Atlas
    chassis(k,2.61,1.29,1.102,[-.815,.815]);
    for(const s of [-1,1]){
      const z=s*.56;
      k.rod([-1.23,1.266,z],[.6,1.266,z],.024);
      for(const x of [-1.23,-.52,.53])k.rod([x,1.102,z],[x+.048,1.266,z],.022);
      k.box(.052,.02,.32,.903,1.138,s*.345);
    }
    k.rod([-1.23,1.266,-.56],[-1.23,1.266,.56],.023);
    k.box(.512,.021,1.013,.77,1.14,0);
    for(const x of [.565,.969])for(const z of [-.447,.447])k.cyl(.021,.018,x,1.157,z,"y",false,6);
    for(const side of [-1,1]){
      k.prism([[-.29,.898],[.29,.898],[.232,.543],[-.232,.543]],.082,side*.552);
      k.box(.45,.036,.103,0,.551,side*.552);
    }
    cargo(k,-.568,1.139,.897,.83,.292);
    antenna(k,.343,1.134,-.432,.928);
    mast(k,.621,1.134,-.457,.252);
    return [[.815,.44,.813],[-.56,1.446,.24],[.622,1.386,-.457]];
  },
  evac(k){ // Lifeline
    carrier(k,3.54);
    for(const s of [-1,1]){
      for(const x of [-1.27,-.27,.79])k.cyl(.068,.111,x,1.035,s*.405,"y",false,8);
      const z=s*.537;
      for(const y of [1.14,1.29])k.rod([-1.4,y,z],[1.26,y,z],.024);
      for(const x of [-1.4,-.72,.42,1.26]){
        k.rod([x,1.026,z],[x-.044,1.29,z],.024);
        k.box(.084,.082,.05,x,1.052,z);
      }
      k.box(.15,.044,.015,-.12,.856,s*.666,true);
      k.box(.044,.15,.015,-.12,.856,s*.666,true);
      antenna(k,-1.56,1,s*.48,s>0 ? .67 : .81);
    }
    k.box(2.903,.061,1.034,-.121,1.12,0);
    k.box(2.114,.124,.893,-.251,1.214,0);
    k.box(.55,.115,.884,-1.33,1.342,0,false,[0,0,-.49]);
    for(const x of [-.77,-.155,.46])k.box(.116,.147,.913,x,1.215,0);
    cargo(k,1.01,1.154,.43,.843,.22);
    return [[-1.286,1.396,.24],[.79,1.056,.409],[.477,1.295,.537]];
  },
  heavy(k){ // Titan
    carrier(k,3.56);bed(k,.675);
    pedestal(k,1.036,1.008);
    const a=[1.036,1.302],b=[.112,2.073],c=[-1.126,1.67];
    k.box(.249,.228,.234,1.036,1.23,0);
    bar(k,a,b,.176,.169);bar(k,b,c,.135,.144);
    bar(k,[-.56,1.846],c,.099,.152);
    for(const s of [-1,1]){
      const z=s*.115;
      k.rod([1.112,1.378,z],[.525,1.971,z],.034);
      k.rod([.534,1.964,z],[.316,2.035,z],.018);
      k.rod([-.031,2.148,z],[-.73,1.928,z],.021);
      k.rod([-.716,1.932,z],[-1.131,1.727,z],.012);
      bar(k,[.872,1.267],[.43,1.633],.048,.043,z);
    }
    joint(k,a,.115,.282);joint(k,b,.119,.28);joint(k,c,.064,.189);
    k.rod([-1.125,1.66,0],[-1.125,1.413,0],.012);
    k.box(.057,.078,.067,-1.125,1.409,0);
    k.put(new T.TorusGeometry(.055,.015,6,15,5.03),k.m(-1.12,1.322,0,0,0,1.51),false,34);
    return [[.112,2.073,.142],[-.71,1.008,.603],[.75,.273,.67]];
  },
  rescue(k){ // Phoenix
    chassis(k,3.264,1.261,1.079,[-1.034,0,1.034]);
    for(const s of [-1,1]){
      const z=s*.49;
      antenna(k,-1.424,1.29,z,.795);
      k.box(1.04,.246,.564,-.966,1.229,s*.29);
      k.box(.977,.028,.522,-.968,1.36,s*.29);
      for(const x of [-1.43,-.5])k.box(.052,.211,.049,x,1.237,s*.577,true);
      k.box(.211,.067,.03,-.97,1.226,s*.58);
    }
    mast(k,-.203,1.092,.429,1.025);
    for(const [r,y,h] of [[.104,1.23,.24],[.073,1.524,.41],[.085,1.705,.051],[.05,1.898,.353]])
      k.cyl(r,h,-.203,y,.429,"y",false,12);
    k.box(.236,.14,.296,-.203,2.132,.429);
    for(const dz of [-.069,.069]){
      k.cyl(.048,.056,-.074,2.132,.429+dz,"x");
      k.cyl(.03,.062,-.069,2.132,.429+dz,"x");
      k.box(.083,.059,.104,-.167,1.922,.429+dz);
    }
    pedestal(k,.481,1.109);
    // The wrist projects beyond the body in the studio pose.
    const arm=new Kit();
    const a=[.485,1.387],b=[.924,1.918],c=[1.579,1.755];
    bar(arm,a,b,.144,.125);bar(arm,b,c,.113,.144);
    for(const z of [-.088,.088]){
      bar(arm,[.457,1.509],[.808,1.938],.035,.028,z);
      arm.rod([.944,2.004,z],[1.484,1.859,z],.016);
    }
    joint(arm,a,.126,.258);joint(arm,b,.091,.207);
    bar(arm,c,[1.847,1.691],.078,.097);
    arm.cyl(.089,.061,1.63,1.745,0,"x",true,10);
    for(const s of [-1,1]){
      const p=[1.815,1.695],q=[1.928,1.694+s*.149],r=[2.118,1.694+s*.147],u=[2.209,1.694+s*.088];
      bar(arm,p,q,.05,.068);bar(arm,q,r,.045,.063);bar(arm,r,u,.033,.046);
    }
    joint(arm,[1.821,1.69],.053,.144);
    const pose=k.m(.485,0,0,0,.45).multiply(new T.Matrix4().makeScale(1.16,1,1)).multiply(k.m(-.485,0,0));
    for(const key of ["faces","a","l","f"])for(const array of arm[key]){
      new T.BufferAttribute(array,3).applyMatrix4(pose);
      k[key].push(array);
    }
    return [new T.Vector3(1.821,1.693,.074).applyMatrix4(pose).toArray(),[-.203,2.13,.478],[1.034,.447,.815]];
  }
};

// Reuse one WebGL context across all tabs. Each model is one depth mesh
// plus a small number of line batches, even for the individual track links.
// Measured bounds of the original UI-kit renders at a common width of 298.
// [left, top, right, bottom, yaw, elevation]. Source images stay uncropped.
const views={
  scout:[30,139,271,278,-.813,.256],
  atlas:[44,52,252,217,-.775,.295],
  lifeline:[32,57,267,231,-.809,.294],
  titan:[34,68,257,231,-.78,.26],
  phoenix:[36,82,272,243,-.76,.245]
};
// Native coordinates of the five 900px-wide studio shots. The first path
// separates the tyre/track contact line from the soft shadow underneath.
// The second keeps lights and bright markings out of the backdrop key.
const studio = {
  scout: [
    "M0 340H900V685L815 696Q807 763 754 774Q721 782 695 770L638 786H621L566 795Q535 838 467 831L140 695Q102 682 88 611H0Z",
    "M580 661l31 -5 9 36 -29 4Z M775 632l25 -5 10 29 -25 7Z M620 750h19v36h-19Z M742 733h18v33h-18Z"
  ],
  atlas: [
    "M0 100H900V475L745 488Q742 572 675 578Q649 581 627 570L609 575 571 565 548 572Q536 654 468 652Q398 648 380 517L341 505 288 516Q272 586 221 586Q153 583 134 508H0Z",
    "M610 453l27 -7 2 31 -27 6Z M733 412l19 -6 2 29 -20 5Z M611 540h18v30h-18Z M715 501h14v34h-14Z"
  ],
  lifeline: [
    "M0 120H900V567L792 584 778 623Q734 652 682 647L665 655 614 665Q576 699 535 695L149 574Q111 562 103 505H0Z",
    "M303 438h37v39h-37Z M647 548l29 -7 3 35 -29 7Z M775 520l22 -5 3 29 -21 6Z M652 616h26v37h-26Z M764 588h17v33h-17Z"
  ],
  titan: [
    "M0 140H900V550L776 575Q769 654 677 646L654 640 602 659 542 669Q498 701 452 695L151 580Q115 569 99 490H0Z",
    "M558 548l27 -6 8 27 -28 6Z M739 516l25 -4 8 25 -24 5Z M591 628h20v29h-20Z M706 610h17v26h-17Z"
  ],
  phoenix: [
    "M0 190H900V560L709 598Q702 688 645 690Q613 692 598 672L554 681 480 680Q463 729 419 730Q367 729 348 648Q332 692 289 693Q242 691 227 630Q211 660 178 660Q130 658 116 603H0Z",
    "M519 552l28 -5 3 28 -28 6Z M674 528l23 -5 4 26 -25 6Z M344 324l16-2 0 13-15 2Z M399 322l15-1-2 12-14 1Z M541 646h19v34h-19Z M672 623h17v31h-17Z"
  ]
};
// Compose the original JPG in the browser. Its lower layer darkens the
// studio floor, while the keyed layer retains the original surface detail.
function studioView(image,id){
  const [footprint,highlights]=studio[id];
  const frame=document.createElementNS("http://www.w3.org/2000/svg","svg");
  const h=image.naturalHeight;
  frame.setAttribute("viewBox","0 0 900 "+h);
  frame.setAttribute("aria-hidden","true");
  frame.innerHTML=`
    <defs>
      <image id="u3-shot" width="900" height="${h}" href="${image.getAttribute('src')}"/>
      <clipPath id="u3-body"><path d="${footprint}"/></clipPath>
      <clipPath id="u3-lights"><path d="${highlights}"/></clipPath>
      <filter id="u3-shade" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
        <feColorMatrix values="0 0 0 0 0
                               0 0 0 0 0
                               0 0 0 0 0
                               -.23 -.55 -.22 .88 0"/>
      </filter>
      <filter id="u3-key" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
        <feColorMatrix result="keyed" values="1.13 0 0 0 0
                               0 1.13 0 0 0
                               0 0 1.13 0 0
                               -.8 -2.4 -.8 3.04 0"/>
        <feGaussianBlur stdDeviation="1.35" result="edge"/>
        <feComposite in="keyed" in2="edge" operator="in"/>
      </filter>
    </defs>
    <use href="#u3-shot" filter="url(#u3-shade)"/>
    <g clip-path="url(#u3-body)">
      <use href="#u3-shot" filter="url(#u3-key)"/>
      <use href="#u3-shot" clip-path="url(#u3-lights)"/>
    </g>`;
  return frame;
}
let V;
let preferPhoto=false;
function fitPhoto(){
  const [left,top,right,bottom]=V.view;
  const ratio=Math.min(V.w*.82/(right-left),(V.h-122)/(bottom-top),V.h*.65/(bottom-top));
  V.image.style.width=298*ratio+"px";
  V.image.style.left=(V.w-(left+right)*ratio)/2+"px";
  V.image.style.top=(V.h-(top+bottom)*ratio)/2+"px";
  V.photoWidth=(right-left)*ratio;
  V.photoHeight=(bottom-top)*ratio;
}
function changeMode(on){
  if(on===V.photo)return;
  spin(false);
  const {box,mode,controls,el}=V;
  if(on)V.pose=[V.zoom,V.dx,V.dy];
  V.photo=preferPhoto=on;
  if(on)zoom(1);
  else {zoom(V.pose[0]);V.dx=V.pose[1];V.dy=V.pose[2]}
  box.classList.toggle("is-photo",on);
  mode.forEach((btn,i)=>btn.setAttribute("aria-pressed",String(Boolean(i)===on)));
  controls.spin.hidden=controls.labels.hidden=on;
  el.setAttribute("aria-label",on?V.alt:V.label);
  draw();
}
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
  cam.aspect=w/h;fitPhoto();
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
  if(!V.photo)V.model.rotation.y=V.view[4];
  if(!V.photo)V.pitch=V.view[5];
  zoom(1);
}
function turn(x,y){
  if(V.photo){V.dx+=x*V.w*.4;V.dy+=y*V.h*.4;schedule();return}
  V.model.rotation.y+=x;
  V.pitch=clamp(V.pitch+y,-.45,1.52);
  schedule();
}
function viewer(){
  if(V)return;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:"low-power"});
  const el=renderer.domElement;
  el.className="u3-canvas";el.tabIndex=0;
  V={renderer,el,scene:new T.Scene(),cam:new T.PerspectiveCamera(14,1,.05,100),last:0,points:new Map()};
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
    }else if(V.photo||e.shiftKey&&V.zoom>1){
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
// Fit the resting projection once so that the two silhouettes crossfade in place.
// Store dimensions relative to viewport height so resizing does not re-scan vertices.
function measureView(cam,model){
  cam.clearViewOffset();
  cam.zoom=1;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  model.updateMatrixWorld(true);
  const projection=cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).multiply(model.matrixWorld);
  const positions=model.children[0].geometry.attributes.position;
  const bounds=new T.Box2(),p=new T.Vector3();
  for(let i=0;i<positions.count;i++){
    p.fromBufferAttribute(positions,i).applyMatrix4(projection);
    p.x*=cam.aspect;
    bounds.expandByPoint(p);
  }
  return {mid:bounds.getCenter(new T.Vector2()),span:bounds.getSize(new T.Vector2())};
}
function draw(){
  const {cam,model,center,w,h,zoom:z}=V;
  if(!model||!w||!h)return;
  if(V.photo){
    const mx=Math.max(0,(V.photoWidth*z-w*.9)/2),my=Math.max(0,(V.photoHeight*z-h*.8)/2);
    V.dx=clamp(V.dx,-mx,mx);V.dy=clamp(V.dy,-my,my);
    V.surface.style.transform="translate("+V.dx+"px,"+V.dy+"px) scale("+z+")";
    return;
  }
  const dist=V.width*3.65;
  cam.position.set(0,center.y+Math.sin(V.pitch)*dist,Math.cos(V.pitch)*dist);
  cam.lookAt(0,center.y,0);
  const {mid,span}=V.projection??=measureView(cam,model);
  const fit=Math.min(V.photoWidth/span.x,V.photoHeight/span.y);
  // Leave space for the full length when inspecting from above.
  const tilt=Math.max(0,Math.abs(V.pitch)-V.view[5]);
  cam.zoom=2*fit*z/(h*(1+.54*Math.sin(tilt)));
  V.dx=clamp(V.dx,-w*(z-1)*.44,w*(z-1)*.44);
  V.dy=clamp(V.dy,-h*(z-1)*.44,h*(z-1)*.44);
  cam.setViewOffset(w,h,-V.dx+mid.x*h*.5*cam.zoom,-V.dy-mid.y*h*.5*cam.zoom,w,h);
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
    const left=low?(w<490 || (y>h-115 ? x>w/2 : x<w/2)):a===top[0];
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

export function mount(box,{id,type,labels,lang,label}){
  if(!MODELS[type])return;
  try{viewer()}catch{return}
  if(V.model){
    V.io.disconnect();V.ro.disconnect();
    V.scene.remove(V.model);
    V.model.traverse(o=>o.geometry?.dispose());
    V.points.clear();
  }
  V.box=box;V.type=type;V.visible=false;V.photo=false;
  V.view=views[id];V.label=label;
  V.alt=(lang==="uk"?"Студійний рендер ":"Studio render of ")+id.toUpperCase();
  const kit=new Kit();
  const anchors=MODELS[type](kit);
  V.model=kit.finish();
  V.scene.add(V.model);
  const bounds=new T.Box3().setFromObject(V.model);
  const extent=bounds.getSize(new T.Vector3());
  V.center=bounds.getCenter(new T.Vector3());
  V.width=Math.hypot(extent.x,extent.z);
  V.projection=null;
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
  const panel=document.createElement("div");
  panel.className="u3-render";
  const surface=V.surface=document.createElement("div");
  const image=V.image=new Image();image.alt="";image.draggable=false;
  panel.append(surface);
  const switcher=document.createElement("div");
  switcher.className="u3-mode";switcher.setAttribute("role","group");
  switcher.setAttribute("aria-label",uk?"Вигляд моделі":"Model view");
  V.mode=(uk?["Креслення","Рендер"]:["Drawing","Render"]).map((name,i)=>{
    const btn=document.createElement("button");btn.type="button";btn.textContent=name;
    btn.setAttribute("aria-pressed",String(i===0));btn.disabled=i===1;
    btn.onclick=()=>changeMode(i===1);
    switcher.append(btn);return btn;
  });
  image.onload=()=>{
    if(V.box!==box || V.image!==image)return;
    V.image=studioView(image,id);
    surface.append(V.image);
    fitPhoto();
    V.mode[1].disabled=false;
    if(preferPhoto)changeMode(true);
  };
  image.onerror=()=>{switcher.hidden=true};
  image.src="media/home/p-"+id+".jpg";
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
  box.prepend(V.el);box.append(layer,panel,switcher,bar);box.classList.add("is3d");
  reset();V.io.observe(box);V.ro.observe(box);size();
}
