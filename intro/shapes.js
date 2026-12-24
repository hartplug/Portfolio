/* The changing shapes of the main page, on the office monitor for phones. Drawn by the office itself, so no second page has to run.
   PROVENANCE: the shapes, colours, cameras and shaders below are copied unchanged from js/living-infrastructure.js (positions go onto the monitor instead of the page);
   makeShapes() at the end is new. If the main page's shapes change, copy them again. */
const STATES = [
  { k: "FOUNDATION", c: [236, 222, 194], d: "A dense, stable core. The infrastructure everything else depends on." },
  { k: "ARCHITECTURE", c: [72, 200, 150], d: "Layers, nodes and pathways. Systems, cloud and engineering." },
  { k: "CONNECTION", c: [232, 160, 82], d: "Energy travels between nodes as connections form and dissolve." },
  { k: "INTELLIGENCE", c: [84, 198, 214], d: "Signals leave one core, reach every part and come back. Automation that responds." },
  { k: "SIGNATURE", c: [244, 234, 214], d: "Everything resolves into a single mark. The system, signed." },
];
const PAL = STATES.map((s) => Float32Array.from(s.c.map((v) => v / 255)));
const M = STATES.length;
const N = 20480; // shared out by globe(), tower(), cable() and network()
const PERIOD = 6;
const EW = [ // strength of the short lines that join neighbouring particles, per formation
  Float32Array.of(0.5, 0.75, 0.6, 0.5),
  Float32Array.of(0, 0, 0, 0),
  Float32Array.of(0, 0, 0, 0),
];
const CAMS = [
  { d: 3.3, yaw: 0.0, pit: 0.18, roll: 0.0, focus: 0.0 },
  { d: 4.5, yaw: 0.6, pit: -0.38, roll: 0.0, focus: 0.0 },
  { d: 3.3, yaw: -0.45, pit: 0.12, roll: 0.12, focus: -0.15 },
  { d: 3.55, yaw: 0.6, pit: 0.2, roll: -0.06, focus: 0.0 },
  { d: 4.3, yaw: 0.0, pit: 0.0, roll: 0.0, focus: 0.0 },
];
const smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };


const HEAD = `
precision highp float;
attribute vec4 sA,sB,sC,sD,sE,pA,pB,pC,pD;
uniform float uI,uN,uM0,uMM,uD,uTime,uCamD,uF,uYaw,uPit,uRoll,uScale,uAspect,uDpr,uRad,uPush,uFocus,uAper,uArr,uSig,uSz;
uniform vec2 uPtr,uCenter,uHalf; uniform vec3 uClick,uCol0,uCol1; uniform vec4 uSW,uEW0,uEW1,uEW2;
varying vec3 vC; varying float vA,vB;
vec3 sel(float k,vec3 a,vec3 b,vec3 c,vec3 d,vec3 e){return k<.5?a:k<1.5?b:k<2.5?c:k<3.5?d:e;}
vec3 world(vec3 a,vec3 b,vec3 c,vec3 d,vec3 e,float r){
  vec3 P=sel(uI,a,b,c,d,e),Q=sel(uN,a,b,c,d,e);
  float mp=smoothstep(0.,1.,uM0*1.55-r*.55),bump=mp*(1.-mp)*4.,h=r*6283.185;
  vec3 x=mix(P,Q,mp);
  x=x*(1.+bump*uD*.18)+vec3(sin(h*1.7+uTime*.9),cos(h*2.3+uTime*.7),sin(h*.9+uTime*1.1))*bump*uD*.3;
  float w=length(x)-uArr*1.8;                                   // lock-in shockwave travelling outward
  return x*(1.+exp(-w*w*6.)*exp(-uArr*1.6)*.07);
}
vec2 project(vec3 x,out float k,out float z){
  float cy=cos(uYaw),sy=sin(uYaw),cp=cos(uPit),sp=sin(uPit);
  float x1=x.x*cy+x.z*sy,z1=-x.x*sy+x.z*cy,y1=x.y*cp-z1*sp;
  z=x.y*sp+z1*cp;
  float s=uF/max(.4,uCamD+z); k=s/uScale;                       // true dolly: distance changes the framing
  vec2 asp=vec2(uAspect,1.),a=vec2(x1,y1)*s;
  float cr=cos(uRoll),sr=sin(uRoll);
  a=vec2(a.x*cr-a.y*sr,a.x*sr+a.y*cr);                          // dutch roll
  vec2 nd=a/asp+uCenter;
  vec2 d=(nd-uPtr)*asp; float L=length(d)+1e-4;
  nd+=d/L*pow(max(0.,1.-L/uRad),2.)*uPush/asp;
  vec2 e=(nd-uClick.xy)*asp; float LE=length(e)+1e-4,age=uTime-uClick.z,w=LE-age*.9;
  nd+=e/LE*exp(-w*w*60.)*exp(-age*1.6)*.1/asp;
  return nd;
}
vec4 glass(vec2 n){ return max(abs(n.x),abs(n.y))>.985?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(n*uHalf,0.,1.); } // onto the monitor, never past its edge
`;
const MAIN_P = `
void main(){
  float r=sA.w,k,z; vec3 x=world(sA.xyz,sB.xyz,sC.xyz,sD.xyz,sE.xyz,r);
  float wv=length(x)-fract(uTime*.26)*1.9,sg=uSW.w*exp(-wv*wv*70.);                  // Intelligence: a signal leaving the core
  float sy=x.y-(fract(uTime*.17)*2.8-1.4); sg+=(uSW.x*.8+uSW.y)*exp(-sy*sy*60.);                 // Foundation, Architecture: a scan rising through it
  float run=fract(sC.w*3.-uTime*.3)-.5; sg+=uSW.z*1.3*exp(-run*run*110.);                      // Connection: light running along the cable
  gl_Position=glass(project(x,k,z));
  float hub=step(.9965,r)*(1.-dot(uSW,vec4(.7,.8,.75,.75))),b=clamp(abs(z-uFocus)*uAper,0.,1.)*(1.-uSig*.85)*(1.-dot(uSW,vec4(.75,.8,.75,.8)));     // circle of confusion
  gl_PointSize=min(64.,uDpr*uSz*k*mix(2.2,10.,hub)*(1.+b*3.2)*(1.+.35*uSig));
  vA=clamp(.35+(k-.8)*1.4,.1,1.)*mix(.6,1.,hub)/(1.+b*2.2)*(1.+uSig*2.1)*(1.+sg*1.6)*(1.+uSW.y*.7); vB=b;
  vC=mix(uCol0,uCol1,uMM);
}`;
const MAIN_L = `
void main(){
  vec3 x=world(sA.xyz,sB.xyz,sC.xyz,sD.xyz,sD.xyz,sA.w),y=world(pA.xyz,pB.xyz,pC.xyz,pD.xyz,pD.xyz,pA.w);
  float k,z; gl_Position=glass(project(x,k,z));
  float t=sB.w,mx=t<.5?.3:t<1.5?.62:1.3; vec4 ew=t<.5?uEW0:t<1.5?uEW1:uEW2;
  float len=length(x-y),dis=1.-uSW.z*(.5+.5*sin(uTime*1.1+(sA.w+pA.w)*3000.))*.9;
  vA=pow(max(0.,1.-len/mx),2.)*dot(uSW,ew)*dis*.55*clamp(.4+(k-.8)*1.2,.15,1.)/(1.+clamp(abs(z-uFocus)*uAper,0.,1.));
  vB=0.; vC=mix(uCol0,uCol1,uMM);
}`;
const MAIN_K = `
void main(){
  vec3 x=world(sA.xyz,sB.xyz,sC.xyz,sD.xyz,sD.xyz,sA.w),y=world(pA.xyz,pB.xyz,pC.xyz,pD.xyz,pD.xyz,pA.w);
  float k,z,t=sB.w,ph=sC.w,mx=t<1.5?.62:1.3;
  float tt=fract(uTime*(.14+.2*fract(ph*7.))+ph);
  gl_Position=glass(project(mix(x,y,tt),k,z));
  gl_PointSize=uDpr*k*15.;
  vA=step(length(x-y),mx)*sin(tt*3.14159)*dot(uSW,vec4(.35,.6,.6,.5))*.9; vB=0.;
  vC=mix(uCol0,uCol1,uMM);
}`;
const MAIN_D = `
void main(){ // atmospheric dust, drifting in front of and behind the subject
  vec3 x=sA.xyz*vec3(4.6,2.8,2.4)+vec3(sin(uTime*.07+sA.w*50.),cos(uTime*.05+sA.w*30.),sin(uTime*.04+sA.w*70.))*.3;
  float k,z; gl_Position=glass(project(x,k,z));
  float b=clamp(abs(z-uFocus)*uAper*.8,0.,1.);
  gl_PointSize=min(64.,uDpr*k*(2.+b*10.));
  vA=(.06+.12*sA.w)/(1.+b*1.5); vB=b; vC=mix(uCol0,uCol1,uMM)*.6+vec3(.4);
}`;
const FRAG_P = `
precision mediump float; uniform float uGain; varying vec3 vC; varying float vA,vB;
void main(){
  float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard;
  float core=exp(-d*d*4.5),bok=(1.-smoothstep(.78,1.,d))*(.5+.5*smoothstep(.45,.95,d)); // soft core ↔ bokeh disc
  float g=mix(core,bok,vB)*vA;
  vec3 col=vC*g+vec3((1.-smoothstep(0.,.3,d))*vA*.6*(1.-vB));
  gl_FragColor=vec4(col*uGain,1.);
}`;
const FRAG_L = `
precision mediump float; uniform float uGain; varying vec3 vC; varying float vA,vB;
void main(){ gl_FragColor=vec4(vC*vA*uGain,1.); }`;

function rng(seed) {
  let s = seed;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function textShape(str) { // sample the wordmark's pixels from an offscreen canvas
  const fs = 220, font = `800 ${fs}px "Inter Tight","Inter","Helvetica Neue",Arial,sans-serif`;
  const cv = document.createElement("canvas"), g = cv.getContext("2d");
  g.font = font;
  const gap = fs * 0.08, ws = [...str].map((ch) => g.measureText(ch).width);
  const w = Math.ceil(ws.reduce((a, b) => a + b, 0) + gap * (str.length - 1)) + 20, h = Math.ceil(fs * 1.05);
  cv.width = w; cv.height = h;
  g.font = font; g.fillStyle = "#fff";
  let x = 10;
  [...str].forEach((ch, i) => { g.fillText(ch, x, fs * 0.82); x += ws[i] + gap; });
  const d = g.getImageData(0, 0, w, h).data, px = [];
  let y0 = 1e9, y1 = -1;
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) if (d[(y * w + xx) * 4 + 3] > 128) { px.push(xx, y); if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (!px.length) { px.push(w / 2, h / 2); y0 = y1 = h / 2; }
  return { px, w, cy: (y0 + y1) / 2 };
}

const wire = (segs, count, jit, rand) => { // spread `count` particles along line segments [from, to, weight], in order
  const out = new Float32Array(count * 3), len = segs.map(([a, b, w = 1]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * w), sum = len.reduce((x, y) => x + y, 0);
  let k = 0, from = 0;
  for (let i = 0; i < count; i++) {
    const f = ((i + 0.5) / count) * sum;
    while (k < segs.length - 1 && f > from + len[k]) from += len[k++];
    const [a, b] = segs[k], t = Math.min(1, (f - from) / len[k]);
    for (let c = 0; c < 3; c++) out[i * 3 + c] = a[c] + (b[c] - a[c]) * t + (rand() - 0.5) * jit;
  }
  return out;
};
const ball = (out, at, n, R, c = [0, 0, 0], fill = false) => { // n particles on a sphere, or spread through it when `fill` is set
  for (let k = 0; k < n; k++) {
    const y = 1 - (2 * (k + 0.5)) / n, w = Math.sqrt(1 - y * y), a = k * Math.PI * (3 - Math.sqrt(5)), d = fill ? R * Math.pow((k * 0.7548777) % 1, 0.6) : R, o = (at + k) * 3;
    out[o] = c[0] + Math.cos(a) * w * d; out[o + 1] = c[1] + y * d; out[o + 2] = c[2] + Math.sin(a) * w * d;
  }
};

function globe(rand) { // FOUNDATION: a dense core, a fine inner sphere and a faceted outer frame
  const F = 3, R = 0.95, g = (1 + Math.sqrt(5)) / 2, out = new Float32Array(N * 3);
  const V = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const key = (v) => v.map((x) => Math.round(x * 1e3)).join(), joints = new Map(), edges = new Map();
  for (const [a, b, c] of faces) {
    const at = (i, j) => { // point (i, j) of the subdivided face, pushed out to the sphere
      const m = [0, 1, 2].map((x) => (V[a][x] * (F - i - j) + V[b][x] * i + V[c][x] * j) / F), l = Math.hypot(...m), v = m.map((x) => (x / l) * R);
      joints.set(key(v), v); return v;
    };
    for (let i = 0; i < F; i++) for (let j = 0; j < F - i; j++) {
      const t = [at(i, j), at(i + 1, j), at(i, j + 1)];
      for (const [p, q] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) edges.set([key(p), key(q)].sort().join("|"), [p, q]);
    }
  }
  const E = [...edges.values()], J = [...joints.values()], nE = 9600, nJ = J.length * 24, nS = 3000;
  out.set(wire(E, nE, 0.004, rand), 0);
  J.forEach((v, i) => ball(out, nE + i * 24, 24, 0.02, v));
  ball(out, nE + nJ, nS, 0.62);
  ball(out, nE + nJ + nS, N - nE - nJ - nS, 0.3, [0, 0, 0], true);
  return { out, paths: E };
}

const FLOORS = 5;
function tower(rand) { // ARCHITECTURE: five floors with server blocks, joined by columns
  const segs = [], columns = [], Y = (l) => (l / (FLOORS - 1) - 0.5) * 1.5, H = (l) => 0.94 - l * 0.14, corner = (l, i) => [[1, -1], [1, 1], [-1, 1], [-1, -1]][i % 4].map((v) => v * H(l));
  for (let l = 0; l < FLOORS; l++) {
    const y = Y(l), h = H(l), n = 8 - l;
    for (let i = 0; i < 4; i++) {
      const [x, z] = corner(l, i), [u, w] = corner(l, i + 1), e = 0.035;
      segs.push([[x, y, z], [u, y, w], 2.6], [[x, y - e, z], [u, y - e, w], 1.6]);            // slab edge
      if (l < FLOORS - 1) { const [a, b] = corner(l + 1, i), c = [[x, y, z], [a, Y(l + 1) - e, b], 1.6]; segs.push(c); columns.push(c); }
    }
    for (let i = 1; i < n; i++) { const v = -h + (2 * h * i) / n; segs.push([[v, y, -h], [v, y, h], 0.62], [[-h, y, v], [h, y, v], 0.62]); }
    const cell = (2 * h) / n, spots = [[1, 1], [n - 2, 1], [1, n - 2], [n - 2, n - 2], [Math.floor(n / 2), Math.floor(n / 2)]].slice(0, l === FLOORS - 1 ? 1 : 5);
    spots.forEach(([i, j], k) => {                                                           // server blocks standing on the grid
      const x0 = -h + i * cell + cell * 0.14, z0 = -h + j * cell + cell * 0.14, d = cell * 0.72, t = 0.09 + 0.05 * ((k + l) % 3);
      const c = [[x0, z0], [x0 + d, z0], [x0 + d, z0 + d], [x0, z0 + d]];
      for (let m = 0; m < 4; m++) {
        const [a, b] = c[m], [u, w] = c[(m + 1) % 4];
        segs.push([[a, y, b], [a, y + t, b], 1.7], [[a, y + t, b], [u, y + t, w], 1.7], [[a, y + t / 2, b], [u, y + t / 2, w], 1]);
      }
      if (l < FLOORS - 1 && k === 4) { const m = [[x0 + d / 2, y + t, z0 + d / 2], [x0 + d / 2, Y(l + 1), z0 + d / 2], 1.6]; segs.push(m); columns.push(m); }
    });
  }
  const out = new Float32Array(N * 3); out.set(wire(segs, N, 0.0035, rand));
  for (let l = 0; l < FLOORS; l++) { const [x, z] = corner(l, 0); out.set([x, Y(l), z], l * 3); } // the first five particles carry the labels
  return { out, paths: columns };
}

function cable(rand) { // CONNECTION: long strands sweeping round a trefoil path, with a bright line and joints inside
  const out = new Float32Array(N * 3), along = new Float32Array(N), STR = 8, per = 1980, fil = 3000, JOINTS = 12, start = STR * per + fil, each = Math.floor((N - start) / JOINTS);
  const at = (t, u, v) => { // u across the path, v perpendicular to both
    const tx = Math.cos(t) + 4 * Math.cos(2 * t), ty = -Math.sin(t) + 4 * Math.sin(2 * t), tz = -3.29 * Math.cos(3 * t), tl = Math.hypot(tx, ty, tz), nl = Math.hypot(tx, ty), nx = ty / nl, ny = -tx / nl;
    const bx = (-tz * ny) / tl, by = (tz * nx) / tl, bz = (tx * ny - ty * nx) / tl;
    return [(Math.sin(t) + 2 * Math.sin(2 * t)) * 0.31 + nx * u + bx * v, (Math.cos(t) - 2 * Math.cos(2 * t)) * 0.31 + ny * u + by * v, -Math.sin(3 * t) * 0.36 + bz * v];
  };
  const T = Math.PI * 2;
  for (let q = 0; q < N; q++) {
    const th = 0.0035; let t, u = 0, v = 0;
    if (q < STR * per) { const k = Math.floor(q / per), w = ((t = ((q % per) / per) * T) * 3) + (k * T) / STR; u = Math.cos(w) * 0.12; v = Math.sin(w) * 0.12; }
    else if (q < start) t = ((q - STR * per) / fil) * T;
    else t = ((Math.min(JOINTS - 1, Math.floor((q - start) / each)) + 0.5) / JOINTS) * T;
    out.set(at(t, u + (rand() - 0.5) * th, v + (rand() - 0.5) * th), q * 3); along[q] = t / T;
  }
  for (let i = 0; i < JOINTS; i++) ball(out, start + i * each, i < JOINTS - 1 ? each : N - start - i * each, 0.036, at(((i + 0.5) / JOINTS) * T, 0, 0));
  const paths = Array.from({ length: 48 }, (_, i) => [at((i / 48) * T, 0, 0), at(((i + 1) / 48) * T, 0, 0)]);
  return { out, along, paths, line: (t) => STR * per + Math.round(t * fil) };
}

const CORE = 2600, NODES = 14, PER = 270; // particles in the core, number of nodes, particles in each node
function network() { // INTELLIGENCE: one core, fourteen nodes on a sphere, straight links to the core and arcs between neighbours
  const G = Math.PI * (3 - Math.sqrt(5)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const nodes = Array.from({ length: NODES }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / NODES, w = Math.sqrt(1 - y * y), a = i * G + 0.4, R = 0.9 + 0.12 * Math.sin(i * 2.3);
    return { c: [Math.cos(a) * w * R, y * R, Math.sin(a) * w * R], r: 0.05 + 0.028 * (1 + Math.sin(i * 1.9)) };
  });
  const links = nodes.map((n, i) => ({ a: -1, b: i, n: dist(n.c, [0, 0, 0]) })), seen = new Set();
  nodes.forEach((n, i) => nodes.map((m, j) => [dist(n.c, m.c), j]).sort((x, y) => x[0] - y[0]).slice(1, 4).forEach(([d, j]) => {
    const key = Math.min(i, j) * 99 + Math.max(i, j);
    if (!seen.has(key)) { seen.add(key); links.push({ a: i, b: j, n: d }); }
  }));
  const total = links.reduce((sum, l) => sum + l.n, 0), first = CORE + NODES * PER;
  let at = 0; for (const l of links) { l.from = at / total; at += l.n; l.to = at / total; }
  const shell = (k, n, R, c, out, o) => { // evenly spread points on a sphere
    const y = 1 - (2 * (k + 0.5)) / n, w = Math.sqrt(1 - y * y), a = k * G;
    out[o] = c[0] + Math.cos(a) * w * R; out[o + 1] = c[1] + y * R; out[o + 2] = c[2] + Math.sin(a) * w * R;
  };
  return {
    nodes,
    place(q, j, out, o) {
      if (q < CORE) return shell(q, CORE, q % 5 < 3 ? 0.235 : 0.15 * j[0], [0, 0, 0], out, o);
      if (q < first) { const k = q - CORE, n = nodes[Math.floor(k / PER)]; return shell(k % PER, PER, n.r * (k % 4 ? 1 : 0.35), n.c, out, o); }
      const f = (q - first + 0.5) / (N - first), l = links.find((x) => f < x.to) || links[links.length - 1], t = (f - l.from) / (l.to - l.from);
      const b = nodes[l.b].c, thin = 0.0055;
      if (l.a < 0) { const e = 0.24 / l.n + (1 - 0.24 / l.n) * t; for (let a = 0; a < 3; a++) out[o + a] = b[a] * e + (j[a] - 0.5) * thin; return; }
      const c = nodes[l.a].c, m = [0, 1, 2].map((a) => c[a] + (b[a] - c[a]) * t), len = Math.hypot(...m), R = Math.hypot(...c) * (1 - t) + Math.hypot(...b) * t;
      for (let a = 0; a < 3; a++) out[o + a] = (m[a] / len) * R + (j[a] - 0.5) * thin;
    },
  };
}

function build(word) {
  const r = rng(11), G = Math.PI * (3 - Math.sqrt(5)), txt = textShape(word);
  const sh = [0, 1, 2, 3, 4].map(() => new Float32Array(N * 3));
  const way = new Float32Array(N), rnd = new Float32Array(N), perm = new Uint32Array(N);
  // perm: structural index q → particle p. Shuffled so that ANY prefix of particles is an even
  // sample of every structure — that is what lets the quality governor draw fewer particles.
  for (let i = 0; i < N; i++) perm[i] = i;
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  const mind = network(), extra = rng(29), solid = globe(extra), floors = tower(extra), rope = cable(extra);
  for (let q = 0; q < N; q++) {
    const p = perm[q], o = p * 3; rnd[p] = r();
    r(); r(); // two numbers the earlier shapes used; kept so the last two formations stay identical
    for (let a = 0; a < 3; a++) { sh[0][o + a] = solid.out[q * 3 + a]; sh[1][o + a] = floors.out[q * 3 + a]; sh[2][o + a] = rope.out[q * 3 + a]; }
    way[p] = rope.along[q];
    { // Intelligence: a core, its nodes and the links between them (nine random numbers, as before, so the other shapes stay identical)
      mind.place(q, Array.from({ length: 9 }, r), sh[3], o);
    }
    { // Signature: the wordmark, sampled from its pixels
      const k = Math.floor(r() * (txt.px.length / 2)) * 2, sc = 2.6 / txt.w;
      sh[4][o] = (txt.px[k] - txt.w / 2) * sc + (r() - 0.5) * 0.004;
      sh[4][o + 1] = -(txt.px[k + 1] - txt.cy) * sc + (r() - 0.5) * 0.004;
      sh[4][o + 2] = (r() - 0.5) * 0.1;
    }
  }
  const pts = new Float32Array(N * 20);
  for (let p = 0; p < N; p++) for (let s = 0; s < 5; s++) {
    const o = p * 20 + s * 4;
    pts[o] = sh[s][p * 3]; pts[o + 1] = sh[s][p * 3 + 1]; pts[o + 2] = sh[s][p * 3 + 2]; pts[o + 3] = s === 0 ? rnd[p] : s === 2 ? way[p] : 0;
  }
  const vert = (arr, p, q, type, phase) => { // one vertex = own shapes + partner shapes
    for (let s = 0; s < 4; s++) arr.push(sh[s][p * 3], sh[s][p * 3 + 1], sh[s][p * 3 + 2], s === 0 ? rnd[p] : s === 1 ? type : s === 2 ? phase : 0);
    for (let s = 0; s < 4; s++) arr.push(sh[s][q * 3], sh[s][q * 3 + 1], sh[s][q * 3 + 2], s === 0 ? rnd[q] : 0);
  };
  const L = [], ranges = [];
  for (const [off, stride, type] of [[4, 4, 0]]) {
    for (let q = 0; q + off < N; q += stride) { const a = perm[q], b = perm[q + off]; vert(L, a, b, type, 0); vert(L, b, a, type, 0); }
    ranges.push(L.length / 32);
  }
  ranges.push(ranges[0], ranges[0]); // every quality level above MIN draws the same short lines
  const K = [], pr = rng(5);
  for (let i = 0; i < 120; i++) {
    const type = i % 2 ? 2 : 1, off = type === 1 ? 256 : 4096, q = Math.floor(pr() * (N - off));
    vert(K, perm[q], perm[q + off], type, pr());
    const o = K.length - 32, n = mind.nodes[(i >> 1) % NODES].c, out = i % 4 < 2; // on Intelligence, pulses run along the core links
    const ends = type === 2 ? [0.25, 1] : [0.45, 1];
    [solid, floors, rope].forEach(({ paths }, s) => { // and on the first three, along their own frame, columns and cable
      const [from, to] = paths[Math.floor((i * paths.length) / 120 + i * 7) % paths.length];
      for (let a = 0; a < 3; a++) { K[o + s * 4 + a] = from[a]; K[o + 16 + s * 4 + a] = to[a]; }
    });
    for (let a = 0; a < 3; a++) { K[o + 12 + a] = n[a] * ends[out ? 0 : 1]; K[o + 28 + a] = n[a] * ends[out ? 1 : 0]; }
  }
  return { sh, rnd, perm, rope, pts, lines: Float32Array.from(L), packets: Float32Array.from(K), nLine: L.length / 32, nPack: K.length / 32, ranges };
}


export function makeShapes(T, w, h) {
  const g = new T.Group(), geo = build("HARTPLUG"), PTS = N, H = 700, size = new T.Vector2(), at = new T.Vector3();
  const v3 = () => new T.Vector3(), U = {}; for (const k of ["uM0", "uMM", "uD", "uTime", "uCamD", "uF", "uYaw", "uPit", "uRoll", "uFocus", "uAper", "uSig", "uI", "uN"]) U[k] = { value: 0 };
  Object.assign(U, { uScale: { value: 1 }, uAspect: { value: w / h }, uDpr: { value: 1 }, uRad: { value: .3 }, uPush: { value: 0 }, uArr: { value: 99 }, uSz: { value: 1 }, uGain: { value: 1.35 }, uPtr: { value: new T.Vector2(9, 9) }, uCenter: { value: new T.Vector2(.4, .04) }, uHalf: { value: new T.Vector2(w / 2, h / 2) }, uClick: { value: new T.Vector3(0, 0, -100) }, uCol0: { value: v3() }, uCol1: { value: v3() }, uSW: { value: new T.Vector4() } });
  EW.forEach((e, i) => { U["uEW" + i] = { value: new T.Vector4(...e) }; });
  const glow = (vs, fs) => new T.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor });
  const NAMES = ["sA", "sB", "sC", "sD", "pA", "pB", "pC", "pD"], shape = (data, names, count) => { const b = new T.BufferGeometry(), all = new T.InterleavedBuffer(data, names.length * 4); names.forEach((n, i) => b.setAttribute(n, new T.InterleavedBufferAttribute(all, 4, i * 4))); b.setDrawRange(0, count); return b; };
  const put = (o, order) => { o.frustumCulled = false; o.renderOrder = order; o.raycast = () => {}; g.add(o); return o; };
  // The page's soft light in the colour of the shape: across the glass, and closer round the shape (where the page adds its bloom)
  put(new T.Mesh(new T.PlaneGeometry(w, h), glow("varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", "uniform vec3 uCol0,uCol1; uniform float uMM,uAspect,uSig; varying vec2 vUv; void main(){ vec2 c=(vUv-.5)*vec2(uAspect,1.),d=(vUv-vec2(.7,.52))*vec2(uAspect,1.); float r=dot(c,c); vec3 t=mix(uCol0,uCol1,uMM); gl_FragColor=vec4(t*(.07*exp(-r*2.2)*(1.-smoothstep(.15,.95,r)*.85)+.075*exp(-dot(d,d)*(9.-4.*uSig))),1.); }")), 1);
  const dust = new Float32Array(500 * 4); for (let i = 0; i < dust.length; i++) dust[i] = i % 4 === 3 ? Math.random() : Math.random() * 2 - 1;
  put(new T.Points(shape(dust, ["sA"], 500), glow(HEAD + MAIN_D, FRAG_P)), 2);
  put(new T.LineSegments(shape(geo.lines, NAMES, geo.ranges[0]), glow(HEAD + MAIN_L, FRAG_L)), 2);
  put(new T.Points(shape(geo.pts, ["sA", "sB", "sC", "sD", "sE"], PTS), glow(HEAD + MAIN_P, FRAG_P)), 2);
  put(new T.Points(shape(geo.packets, NAMES, geo.nPack), glow(HEAD + MAIN_K, FRAG_P)), 2);

  let u = 0, t = 0, jump = null, rate = 1, hold = 2, rest = 0, since = 99; const mod = (x) => ((x % M) + M) % M, scale = .74 * Math.min(H * w / h * .62, H) / H;
  U.uScale.value = scale; U.uF.value = scale * 3.4; U.uSz.value = Math.pow(N / PTS, .3) * Math.min(1, scale * H / 620);
  const go = (i) => { let d = mod(i - u); if (d > M / 2) d -= M; jump = Math.round(u + d); rate = Math.max(.5, Math.abs(jump - u) / 3.2); };
  return {
    group: g, next() { go((Math.round(mod(jump ?? u)) + 1) % M); }, first() { go(0); if (Math.abs(jump - u) > .01) rate = Math.max(rate, Math.abs(jump - u) / 1.3); }, get at() { return mod(u); }, show(n) { u = n; hold = 1e9; },
    tick(dt, renderer, camera, still) { // the same clock, cameras and pauses as the main page
      t += still ? 0 : dt; since += dt;
      if (jump != null) { const left = jump - u, step = dt * rate; if (Math.abs(left) <= step) { u = mod(jump); jump = null; hold = 6; } else u += Math.sign(left) * step; }
      else if (!still) { if (hold > 0) hold -= dt; else u += dt / PERIOD; if (u > M) u -= M; }
      const fl = Math.floor(u), c = fl + smooth((u - fl - .2) / .6), i = mod(Math.floor(c)), n = (i + 1) % M, m0 = c - Math.floor(c), mm = smooth(m0), mx = (k) => CAMS[i][k] + (CAMS[n][k] - CAMS[i][k]) * mm;
      const sw = [0, 0, 0, 0]; if (i < 4) sw[i] = 1 - mm; if (n < 4) sw[n] += mm; const sig = (i === 4 ? 1 - mm : 0) + (n === 4 ? mm : 0);
      const near = Math.round(c); if (Math.abs(c - near) < .003 && mod(near) !== rest) { rest = mod(near); since = 0; }
      const V = { uI: i, uN: n, uM0: m0, uMM: mm, uD: [.5, .6, .6, 1.1, 1][i], uTime: t, uCamD: mx("d") + Math.sin(t * .4) * .05, uYaw: mx("yaw") + Math.sin(t * .09) * .4 * (1 - sig) + Math.sin(t * .7) * .012, uPit: mx("pit") + Math.sin(t * .9 + 1) * .01, uRoll: mx("roll") + Math.sin(t * .6) * .004, uFocus: mx("focus") + Math.sin(t * .5) * .05, uAper: 1.25 * (1 + .6 * Math.sin(Math.PI * m0)), uSig: sig, uArr: still ? 99 : Math.min(20, since) };
      for (const k in V) U[k].value = V[k];
      U.uSW.value.set(...sw); U.uCol0.value.fromArray(PAL[i]); U.uCol1.value.fromArray(PAL[n]);
      renderer.getDrawingBufferSize(size); g.getWorldPosition(at); U.uDpr.value = h * size.y / (2 * Math.tan(camera.fov * Math.PI / 360) * Math.max(.3, at.distanceTo(camera.position))) / H; // dots as big as on the page, seen from here
    },
  };
}
