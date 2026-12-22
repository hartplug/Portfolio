/**
 * living-infrastructure.js: HARTPLUG hero particle system.
 *
 * PROVENANCE
 *  Recovered from living-system.js: shaders, five formation geometries, camera shots,
 *  quality ladder and generative audio. Edited there: palette, SIGNATURE camera distance and
 *  brightness, CONNECTION strand braiding, background uniform, streak tint, shader error handling.
 *  New reconstruction work: everything from mountLivingInfrastructure() down
 *  (page binding, playback, pause, previous/next, context recovery, reduced motion).
 *
 * One set of 20,480 particles moves through all five formations. ?ls-quality=min|low|med|high forces a level.
 */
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
const PERIOD = 6; // seconds per structure at 1× in AUTO mode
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
// Quality ladder used by the adaptive governor (index = level)
const QUAL = [
  { name: "MIN", pts: 4096, lines: 0, packets: 0, bloom: 0, dust: 300, px: 0.7e6 },
  { name: "LOW", pts: 8192, lines: 1, packets: 40, bloom: 0, dust: 600, px: 1.1e6 },
  { name: "MED", pts: 14336, lines: 2, packets: 80, bloom: 1, dust: 900, px: 1.8e6 },
  { name: "HIGH", pts: N, lines: 3, packets: 120, bloom: 2, dust: 1400, px: 2.8e6 },
];
const smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

/* ───────────── GLSL: scene ───────────── */
const HEAD = `
precision highp float;
attribute vec4 sA,sB,sC,sD,sE,pA,pB,pC,pD;
uniform float uI,uN,uM0,uMM,uD,uTime,uCamD,uF,uYaw,uPit,uRoll,uScale,uAspect,uDpr,uRad,uPush,uFocus,uAper,uArr,uSig,uSz;
uniform vec2 uPtr,uCenter; uniform vec3 uClick,uCol0,uCol1; uniform vec4 uSW,uEW0,uEW1,uEW2;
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
`;
const MAIN_P = `
void main(){
  float r=sA.w,k,z; vec3 x=world(sA.xyz,sB.xyz,sC.xyz,sD.xyz,sE.xyz,r);
  float wv=length(x)-fract(uTime*.26)*1.9,sg=uSW.w*exp(-wv*wv*70.);                  // Intelligence: a signal leaving the core
  float sy=x.y-(fract(uTime*.17)*2.8-1.4); sg+=(uSW.x*.8+uSW.y)*exp(-sy*sy*60.);                 // Foundation, Architecture: a scan rising through it
  float run=fract(sC.w*3.-uTime*.3)-.5; sg+=uSW.z*1.3*exp(-run*run*110.);                      // Connection: light running along the cable
  gl_Position=vec4(project(x,k,z),0.,1.);
  float hub=step(.9965,r)*(1.-dot(uSW,vec4(.7,.8,.75,.75))),b=clamp(abs(z-uFocus)*uAper,0.,1.)*(1.-uSig*.85)*(1.-dot(uSW,vec4(.75,.8,.75,.8)));     // circle of confusion
  gl_PointSize=min(64.,uDpr*uSz*k*mix(2.2,10.,hub)*(1.+b*3.2)*(1.+.35*uSig));
  vA=clamp(.35+(k-.8)*1.4,.1,1.)*mix(.6,1.,hub)/(1.+b*2.2)*(1.+uSig*2.1)*(1.+sg*1.6)*(1.+uSW.y*.7); vB=b;
  vC=mix(uCol0,uCol1,uMM);
}`;
const MAIN_L = `
void main(){
  vec3 x=world(sA.xyz,sB.xyz,sC.xyz,sD.xyz,sD.xyz,sA.w),y=world(pA.xyz,pB.xyz,pC.xyz,pD.xyz,pD.xyz,pA.w);
  float k,z; gl_Position=vec4(project(x,k,z),0.,1.);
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
  gl_Position=vec4(project(mix(x,y,tt),k,z),0.,1.);
  gl_PointSize=uDpr*k*15.;
  vA=step(length(x-y),mx)*sin(tt*3.14159)*dot(uSW,vec4(.35,.6,.6,.5))*.9; vB=0.;
  vC=mix(uCol0,uCol1,uMM);
}`;
const MAIN_D = `
void main(){ // atmospheric dust, drifting in front of and behind the subject
  vec3 x=sA.xyz*vec3(4.6,2.8,2.4)+vec3(sin(uTime*.07+sA.w*50.),cos(uTime*.05+sA.w*30.),sin(uTime*.04+sA.w*70.))*.3;
  float k,z; gl_Position=vec4(project(x,k,z),0.,1.);
  float b=clamp(abs(z-uFocus)*uAper*.8,0.,1.);
  gl_PointSize=min(64.,uDpr*k*(2.+b*10.));
  vA=(.06+.12*sA.w)/(1.+b*1.5); vB=b; vC=mix(uCol0,uCol1,uMM)*.6+vec3(.4);
}`;
const FRAG_P = `
precision mediump float; varying vec3 vC; varying float vA,vB;
void main(){
  float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard;
  float core=exp(-d*d*4.5),bok=(1.-smoothstep(.78,1.,d))*(.5+.5*smoothstep(.45,.95,d)); // soft core ↔ bokeh disc
  float g=mix(core,bok,vB)*vA;
  vec3 col=vC*g+vec3((1.-smoothstep(0.,.3,d))*vA*.6*(1.-vB));
  gl_FragColor=vec4(col,1.);
}`;
const FRAG_L = `
precision mediump float; varying vec3 vC; varying float vA,vB;
void main(){ gl_FragColor=vec4(vC*vA,1.); }`;

/* ───────────── GLSL: post-processing ───────────── */
const PVS = `attribute vec2 aP; varying vec2 vUv; void main(){ vUv=aP*.5+.5; gl_Position=vec4(aP,0.,1.); }`;
const FS_BRIGHT = `
precision mediump float; uniform sampler2D uT; varying vec2 vUv;
void main(){ vec3 c=texture2D(uT,vUv).rgb; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.3,.85,l),1.); }`;
const FS_BLUR = `
precision mediump float; uniform sampler2D uT; uniform vec2 uDir; varying vec2 vUv;
void main(){
  vec3 s=texture2D(uT,vUv).rgb*.227027;
  s+=(texture2D(uT,vUv+uDir*1.3846).rgb+texture2D(uT,vUv-uDir*1.3846).rgb)*.316216;
  s+=(texture2D(uT,vUv+uDir*3.2308).rgb+texture2D(uT,vUv-uDir*3.2308).rgb)*.070270;
  gl_FragColor=vec4(s,1.);
}`;
const FS_COMP = `
precision highp float;
uniform sampler2D uA,uB,uQ,uS; uniform float uKB,uKQ,uKS,uTime,uCA,uGrain,uBars,uFlash,uAspect,uMM; uniform vec3 uCol0,uCol1,uBg; varying vec2 vUv;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 c=vUv-.5,ca=c*vec2(uAspect,1.); float r2=dot(ca,ca);
  vec2 off=c*uCA*(.4+r2*2.);                                                         // chromatic aberration
  vec3 col=vec3(texture2D(uA,vUv+off).r,texture2D(uA,vUv).g,texture2D(uA,vUv-off).b);
  vec3 tint=mix(uCol0,uCol1,uMM);
  col+=texture2D(uB,vUv).rgb*.9*uKB+texture2D(uQ,vUv).rgb*1.1*uKQ;                             // bloom
  col+=texture2D(uS,vUv).rgb*mix(vec3(1.),tint,.6)*.55*uKS;                                      // anamorphic streak
  col+=tint*uFlash*exp(-r2*3.)*.35;                                                    // lock-in flash
  col+=tint*exp(-r2*2.2)*.05+uBg;                                     // ambient + page colour
  col=aces(col*1.15);
  col*=1.-smoothstep(.15,.95,r2)*.85;                                                  // vignette
  col+=(hash(vUv*vec2(1731.,977.)+fract(uTime)*91.)-.5)*uGrain;                        // film grain
  float h=mix(1.,min(1.,uAspect/2.39),uBars);                                          // letterbox
  col*=1.-smoothstep(h*.5,h*.5+.003,abs(c.y));
  gl_FragColor=vec4(col,1.);
}`;

/* ───────────── Geometry ───────────── */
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

function program(gl, vs, fs) { // throws on failure so the page can show its fallback
  const mk = (type, source) => {
    const o = gl.createShader(type);
    gl.shaderSource(o, source); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error("Shader: " + gl.getShaderInfoLog(o));
    return o;
  };
  const p = gl.createProgram(), v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
  gl.deleteShader(v); gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("Program: " + gl.getProgramInfoLog(p));
  p.u = {};
  return p;
}

function makeAudio() { // generative score: a drone that follows the morph + a bell and sub thump on each lock-in
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC(), master = ctx.createGain(), lp = ctx.createBiquadFilter();
  master.gain.value = 0; lp.type = "lowpass"; lp.frequency.value = 300; lp.Q.value = 0.7;
  lp.connect(master); master.connect(ctx.destination);
  const ROOT = [55, 73.42, 82.41, 98, 110];
  const oscs = [[1, "sine", 0.5], [1.5, "triangle", 0.22], [2, "sine", 0.2], [3.01, "sine", 0.06]].map(([m, type, gain]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = ROOT[0] * m; g.gain.value = gain; o.connect(g); g.connect(lp); o.start();
    return { o, m };
  });
  const lfo = ctx.createOscillator(), lg = ctx.createGain();
  lfo.frequency.value = 0.07; lg.gain.value = 90; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
  return {
    ctx,
    on(v) { if (v) ctx.resume(); master.gain.setTargetAtTime(v ? 0.5 : 0, ctx.currentTime, 0.6); },
    update(i, n, mm, m0, vis) {
      const f = ROOT[i] * Math.pow(ROOT[n] / ROOT[i], mm), t = ctx.currentTime;
      oscs.forEach(({ o, m }) => o.frequency.setTargetAtTime(f * m, t, 0.25));
      lp.frequency.setTargetAtTime(260 + 900 * Math.sin(Math.PI * m0) - (vis ? 0 : 200), t, 0.3);
    },
    hit(idx) {
      const t = ctx.currentTime, f = ROOT[idx], o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(f * 2, t); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 1.3);
      [6, 9.01, 12.02].forEach((m, k) => {
        const b = ctx.createOscillator(), bg = ctx.createGain();
        b.type = "sine"; b.frequency.value = f * m;
        bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.05 / (k + 1), t + 0.01); bg.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
        b.connect(bg); bg.connect(master); b.start(t); b.stop(t + 2.7);
      });
    },
    close() { master.gain.setTargetAtTime(0, ctx.currentTime, 0.2); setTimeout(() => ctx.close(), 600); },
  };
}


const LABELS = [ // each label follows one particle through the morph
  { t: "NETWORKING", s: "VPC", on: 1, q: 0 },
  { t: "IAM", s: "ACCESS", on: 1, q: 1 },
  { t: "COMPUTE", s: "EC2", on: 1, q: 2 },
  { t: "STORAGE", s: "S3", on: 1, q: 3 },
  { t: "MONITORING", s: "CLOUDWATCH", on: 1, q: 4 },
  { t: "DEPLOYMENT WORKFLOWS", s: "", on: 2, at: 0.06 },
  { t: "AUTOMATION", s: "", on: 2, at: 0.5 },
  { t: "AI AGENT", s: "", on: 3, q: 1 },
  ...[["DOCUMENTS", 1], ["DATA", 5], ["TOOLS", 8], ["HUMAN REVIEW", 11]].map(([t, n]) => ({ t, s: "", on: 3, q: CORE + n * PER + 1 })),
];
const BASE = M * 200; // keeps the timeline positive when stepping backwards
const mod = (x) => ((x % M) + M) % M;

export function mountLivingInfrastructure(root) {
  const q = (s) => root.querySelector(s), qa = (s) => [...root.querySelectorAll(s)];
  const track = q("[data-li-track]"), stage = q("[data-li-stage]"), cv = q("[data-li-canvas]");
  const life = new AbortController(), on = (el, type, fn, opt = {}) => el.addEventListener(type, fn, { ...opt, signal: life.signal });
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let reduce = motion.matches;
  const S = { mode: "auto", speed: 1, cinema: false, sound: false, paused: false };
  let audio = null, raf = 0, last = performance.now(), gl = null, G = null, T = null, dead = false, frames = 0;

  const st = { u: BASE, t: 0, rt: 0, jump: null, rate: 0, hold: 0, vis: true, W: 1, H: 1, dpr: 1, px: 9, py: 9, tx: 0, ty: 0, sx: 0, sy: 0, cx: 0, cy: 0, ct: -100, ox: 0, oy: 0, act: -1, lastRest: 0, arrT: -99, bars: 0, fc: 0, dirty: true };
  const S1 = { uI: 0, uN: 1, uM0: 0, uMM: 0, uD: 0.5, uTime: 0, uCamD: 3, uF: 2.4, uYaw: 0, uPit: 0.2, uRoll: 0, uScale: 0.7, uAspect: 1, uDpr: 1, uRad: 0.3, uPush: 0.05, uFocus: 0, uAper: 1.25, uArr: 99, uSig: 0, uSz: 1 };
  const sw = new Float32Array(4), bg = new Float32Array([0.031, 0.031, 0.047]);
  const pageColour = (base) => base.forEach((v, i) => { bg[i] = v / 255; }); // canvas background follows the theme
  const base0 = getComputedStyle(document.documentElement).getPropertyValue("--canvas").trim().split(/\s+/).map(Number);
  if (base0.length === 3 && base0.every(Number.isFinite)) pageColour(base0);
  addEventListener("hartplug:theme", (event) => pageColour(event.detail.canvas));

  // ---------- controls ----------
  const pips = qa("[data-li-state]"), pauseBtn = q("[data-li-pause]"), panel = q("[data-li-panel]"), gear = q("[data-li-settings]"), live = q("[data-li-live]"), fill = q("[data-li-progress]");
  const paintActive = (a) => {
    pips.forEach((b, i) => b.setAttribute("aria-pressed", String(i === a)));
    root.style.setProperty("--li-tone", STATES[a].c.join(" "));
    q("[data-li-index]").textContent = "0" + (a + 1);
    q("[data-li-name]").textContent = STATES[a].k;
    q("[data-li-desc]").textContent = STATES[a].d;
  };
  const paintUI = () => {
    qa("[data-li-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.liMode === S.mode)));
    qa("[data-li-speed]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.liSpeed === S.speed)));
    q("[data-li-speeds]").hidden = S.mode !== "auto" || reduce;
    q("[data-li-modes]").hidden = reduce;
    q("[data-li-cinema]").setAttribute("aria-pressed", String(S.cinema));
    const snd = q("[data-li-sound]"); snd.setAttribute("aria-pressed", String(S.sound)); snd.textContent = S.sound ? "Sound on" : "Sound off";
    pauseBtn.hidden = reduce;
    pauseBtn.setAttribute("aria-label", S.paused ? "Play animation" : "Pause animation");
    pauseBtn.dataset.paused = String(S.paused);
    track.classList.toggle("is-scroll", S.mode === "scroll" && !reduce);
    st.dirty = true;
  };
  const announce = (i) => { live.textContent = `Formation ${i + 1} of ${M}: ${STATES[i].k}. ${STATES[i].d}`; };

  // move to formation idx; dir forces a direction, otherwise the shorter way round
  const go = (idx, dir = 0) => {
    announce(idx);
    if (S.mode === "scroll" && !reduce) {
      const top = window.scrollY + track.getBoundingClientRect().top + (idx / (M - 1)) * (track.offsetHeight - stage.offsetHeight);
      window.scrollTo({ top, behavior: "smooth" });
      return;
    }
    const from = st.jump ?? st.u;
    let d = mod(idx - from);
    if (dir < 0 || (dir === 0 && d > M / 2)) d -= M;
    const target = Math.round(from + d);
    if (reduce) { st.u = target; st.jump = null; st.dirty = true; return; }
    st.jump = target;
    st.rate = Math.max(0.5, Math.abs(target - st.u) / 3.2); // about 2s for one step, never over 3.2s
  };
  const current = () => Math.round(mod(st.jump ?? st.u)) % M;

  pips.forEach((b, i) => on(b, "click", () => go(i)));
  on(q("[data-li-prev]"), "click", () => go((current() + M - 1) % M, -1));
  on(q("[data-li-next]"), "click", () => go((current() + 1) % M, 1));
  on(pauseBtn, "click", () => { S.paused = !S.paused; paintUI(); });
  qa("[data-li-speed]").forEach((b) => on(b, "click", () => { S.speed = +b.dataset.liSpeed; paintUI(); }));
  qa("[data-li-mode]").forEach((b) => on(b, "click", () => {
    if (S.mode === b.dataset.liMode) return;
    S.mode = b.dataset.liMode; st.jump = null; st.u = BASE + mod(st.u); st.hold = 2;
    paintUI(); measure(); onScroll();
  }));
  on(q("[data-li-cinema]"), "click", () => { S.cinema = !S.cinema; paintUI(); });
  on(q("[data-li-sound]"), "click", () => {
    S.sound = !S.sound;
    if (S.sound && !audio) audio = makeAudio();
    if (audio) audio.on(S.sound); else S.sound = false;
    paintUI();
  });
  const openPanel = (open) => { panel.hidden = !open; gear.setAttribute("aria-expanded", String(open)); };
  on(gear, "click", () => openPanel(panel.hidden));
  on(document, "keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { openPanel(false); gear.focus(); } });
  on(document, "pointerdown", (e) => { if (!panel.hidden && !e.target.closest("[data-li-dock]")) openPanel(false); });
  on(document, "visibilitychange", () => { if (!audio) return; if (document.hidden) audio.ctx.suspend(); else if (S.sound) audio.ctx.resume(); });
  on(motion, "change", () => { reduce = motion.matches; st.jump = null; st.u = BASE + Math.round(mod(st.u)); if (reduce) S.mode = "auto"; paintUI(); measure(); });

  const fail = (reason) => {
    console.warn("Living Infrastructure unavailable:", reason);
    cancelAnimationFrame(raf); dead = true;
    root.classList.remove("is-ready"); root.classList.add("is-fallback");
    q("[data-li-fallback]").hidden = false; q("[data-li-bar]").hidden = true;
  };

  // ---------- WebGL ----------
  if (new URLSearchParams(location.search).get("ls-webgl") !== "off") gl = cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) { fail("no WebGL"); return { destroy() { life.abort(); } }; }

  const mobile = matchMedia("(pointer:coarse)").matches && innerWidth < 900;
  let level = mobile ? 2 : 3;
  if ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4) level = Math.min(level, 2);
  if (navigator.connection?.saveData) level = Math.min(level, 1);
  const dbg = gl.getExtension("WEBGL_debug_renderer_info"), gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
  if (/swiftshader|llvmpipe|software|microsoft basic/i.test(gpu)) level = 0;
  const forced = { min: 0, low: 1, med: 2, high: 3 }[new URLSearchParams(location.search).get("ls-quality")];
  if (forced !== undefined) level = forced;
  let QL = QUAL[level], warm = 2, cool = 0, acc = 0, cnt = 0;

  const geo = build("HARTPLUG"), { sh, rnd, perm } = geo;
  const dust = new Float32Array(1400 * 4);
  for (let i = 0; i < dust.length; i++) dust[i] = i % 4 === 3 ? Math.random() : Math.random() * 2 - 1;

  const setupGL = () => {
    const buf = (d) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
    G = {
      pts: buf(geo.pts), lines: buf(geo.lines), pack: buf(geo.packets), dust: buf(dust), quad: buf(Float32Array.of(-1, -1, 1, -1, -1, 1, 1, 1)),
      P: program(gl, HEAD + MAIN_P, FRAG_P), L: program(gl, HEAD + MAIN_L, FRAG_L), K: program(gl, HEAD + MAIN_K, FRAG_P), D: program(gl, HEAD + MAIN_D, FRAG_P),
      bright: program(gl, PVS, FS_BRIGHT), blur: program(gl, PVS, FS_BLUR), comp: program(gl, PVS, FS_COMP),
    };
    gl.clearColor(0, 0, 0, 1);
  };
  const NAMES = ["sA", "sB", "sC", "sD", "pA", "pB", "pC", "pD"], NAMES5 = ["sA", "sB", "sC", "sD", "sE"];
  const U = (p, n) => (n in p.u ? p.u[n] : (p.u[n] = gl.getUniformLocation(p, n)));
  const target = (w, h) => {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  const freeTargets = () => { if (T) for (const k in T) { gl.deleteTexture(T[k].t); gl.deleteFramebuffer(T[k].f); } T = null; };
  const resize = () => {
    const r = stage.getBoundingClientRect();
    st.W = Math.max(1, r.width); st.H = Math.max(1, r.height);
    st.room = Math.max(120, q(".hero-copy").getBoundingClientRect().top - r.top - 72); // stacked layout: space between header and text
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (st.W * st.H * dpr * dpr > QL.px) dpr = Math.sqrt(QL.px / (st.W * st.H));
    st.dpr = dpr; cv.width = Math.round(st.W * dpr); cv.height = Math.round(st.H * dpr);
    if (gl.isContextLost()) return;
    freeTargets();
    const W = cv.width, H = cv.height;
    T = { A: target(W, H), B: target(W / 2, H / 2), C: target(W / 2, H / 2), Q1: target(W / 4, H / 4), Q2: target(W / 4, H / 4) };
    st.dirty = true;
  };
  const setLevel = (l) => { level = l; QL = QUAL[l]; S1.uSz = Math.pow(N / QL.pts, 0.3); resize(); };

  const use = (p, buf, names, stride) => {
    gl.useProgram(p); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    names.forEach((n, i) => { const l = gl.getAttribLocation(p, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, stride, i * 16); } });
    for (const k in S1) gl.uniform1f(U(p, k), S1[k]);
    gl.uniform2f(U(p, "uPtr"), st.px, st.py); gl.uniform2f(U(p, "uCenter"), st.ox, st.oy);
    gl.uniform3f(U(p, "uClick"), st.cx, st.cy, st.ct);
    gl.uniform3fv(U(p, "uCol0"), PAL[S1.uI]); gl.uniform3fv(U(p, "uCol1"), PAL[S1.uN]);
    gl.uniform4fv(U(p, "uSW"), sw);
    EW.forEach((w, i) => gl.uniform4fv(U(p, "uEW" + i), w));
  };
  const pass = (p, dst, srcs, setU) => {
    gl.useProgram(p);
    for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.quad);
    const l = gl.getAttribLocation(p, "aP"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null);
    gl.viewport(0, 0, dst ? dst.w : cv.width, dst ? dst.h : cv.height);
    srcs.forEach((s, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, s.t); });
    gl.uniform1i(U(p, "uT"), 0);
    if (setU) setU();
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const blur = (src, dst, dx, dy) => pass(G.blur, dst, [src], () => gl.uniform2f(U(G.blur, "uDir"), dx / src.w, dy / src.h));

  // ---------- labels: the vertex shader's maths, repeated on the CPU for the labelled particles ----------
  const layer = q("[data-li-labels]");
  const nodes = LABELS.map((lb) => {
    const el = document.createElement("span"), dot = document.createElement("i"), b = document.createElement("b");
    el.className = "li-node"; el.style.setProperty("--c", STATES[lb.on].c.join(" "));
    b.textContent = lb.t; el.append(dot, b);
    if (lb.s) { const em = document.createElement("em"); em.textContent = lb.s; b.append(em); }
    layer.append(el);
    return { el, p: perm[lb.q ?? geo.rope.line(lb.at)], on: lb.on, near: false, shown: false };
  });
  const nodePos = (p) => {
    const A = sh[S1.uI], B = sh[S1.uN], o = p * 3, r = rnd[p], mp = smooth(S1.uM0 * 1.55 - r * 0.55), bump = mp * (1 - mp) * 4, h = r * 6283.185, t = S1.uTime, D = S1.uD;
    let x = A[o] + (B[o] - A[o]) * mp, y = A[o + 1] + (B[o + 1] - A[o + 1]) * mp, z = A[o + 2] + (B[o + 2] - A[o + 2]) * mp;
    const g = 1 + bump * D * 0.18, k = bump * D * 0.3;
    x = x * g + Math.sin(h * 1.7 + t * 0.9) * k; y = y * g + Math.cos(h * 2.3 + t * 0.7) * k; z = z * g + Math.sin(h * 0.9 + t * 1.1) * k;
    const w = Math.hypot(x, y, z) - S1.uArr * 1.8, sk = 1 + Math.exp(-w * w * 6) * Math.exp(-S1.uArr * 1.6) * 0.07;
    x *= sk; y *= sk; z *= sk;
    const cy = Math.cos(S1.uYaw), sy = Math.sin(S1.uYaw), cp = Math.cos(S1.uPit), sp = Math.sin(S1.uPit);
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy, y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    const s = S1.uF / Math.max(0.4, S1.uCamD + z2), cr = Math.cos(S1.uRoll), sr = Math.sin(S1.uRoll), ax = x1 * s, ay = y1 * s;
    return [(ax * cr - ay * sr) / S1.uAspect + st.ox, ax * sr + ay * cr + st.oy, z2];
  };

  // ---------- frame ----------
  const sc = { y: window.scrollY, top: 0, span: 1 };
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const rdt = (now - last) / 1000, dt = Math.min(0.05, rdt); last = now;
    if (!st.vis || !T || !G) return;
    if (reduce && !st.dirty) return; // still image: draw only when something changed
    st.dirty = false;

    if (!reduce && rdt < 0.25 && forced === undefined) { // step quality down if ~45fps can't be held
      acc += rdt; cnt++;
      if (cnt >= 45) {
        const avg = acc / cnt; acc = cnt = 0;
        if (warm > 0) warm--; else if (cool > 0) cool--; else if (avg > 1 / 44 && !(avg > .0315 && avg < .0355) && level > 0) { setLevel(level - 1); cool = 2; }
      }
    }
    st.rt += dt;                               // real clock: lock-in effects always finish, even when paused
    if (!S.paused && !reduce) st.t += dt;      // scene clock

    if (S.mode === "scroll" && !reduce) {
      const goal = BASE + Math.min(1, Math.max(0, (sc.y - sc.top) / sc.span)) * (M - 1);
      st.u += (goal - st.u) * (1 - Math.exp(-dt * 5));
    } else if (st.jump != null) {              // visitor's choice, honoured while paused too
      const left = st.jump - st.u, step = dt * st.rate;
      if (Math.abs(left) <= step) { st.u = BASE + mod(st.jump); st.jump = null; st.hold = 6; } else st.u += Math.sign(left) * step;
    } else if (!S.paused && !reduce) {
      if (st.hold > 0) st.hold -= dt; else st.u += (dt * S.speed) / PERIOD;
      if (st.u > BASE + M) st.u -= M;
    }

    const fl = Math.floor(st.u), c = fl + smooth((st.u - fl - 0.2) / 0.6);
    const i = mod(Math.floor(c)), n = (i + 1) % M, m0 = c - Math.floor(c), mm = smooth(m0);
    sw.fill(0); if (i < 4) sw[i] = 1 - mm; if (n < 4) sw[n] += mm;
    const wSig = (i === 4 ? 1 - mm : 0) + (n === 4 ? mm : 0);

    const ri = Math.round(c);
    if (Math.abs(c - ri) < 0.003) {
      const idx = mod(ri);
      if (idx !== st.lastRest) { st.lastRest = idx; st.arrT = st.rt; if (audio && S.sound) audio.hit(idx); }
    }
    const arr = reduce ? 99 : Math.min(20, st.rt - st.arrT);

    const t = st.t, K0 = CAMS[i], K1 = CAMS[n], mx = (a, b) => a + (b - a) * mm;
    st.sx += (st.tx - st.sx) * 0.05; st.sy += (st.ty - st.sy) * 0.05;
    const wide = st.W >= 900 && st.W / st.H > 1.1;
    st.bars += ((S.cinema && st.W / st.H > 1.3 ? 1 : 0) - st.bars) * (reduce ? 1 : 1 - Math.exp(-dt * 3));
    const scale = wide ? (0.74 * Math.min(st.W * 0.62, st.H)) / st.H : Math.min(st.W * 0.66, st.room * 0.88) / st.H;
    S1.uSz = Math.pow(N / QL.pts, 0.3) * Math.min(1, Math.max(0.42, (scale * st.H) / 620)); // finer particles in a smaller scene
    st.ox = wide ? 0.4 : 0; st.oy = wide ? 0.04 : 1 - (2 * (72 + st.room / 2)) / st.H;
    Object.assign(S1, {
      uI: i, uN: n, uM0: m0, uMM: mm, uD: [0.5, 0.6, 0.6, 1.1, 1.0][i], uTime: t,
      uCamD: mx(K0.d, K1.d) + Math.sin(t * 0.4) * 0.05,
      uYaw: mx(K0.yaw, K1.yaw) + Math.sin(t * 0.09) * 0.4 * (1 - wSig) + st.sx * (0.3 - 0.18 * wSig) + Math.sin(t * 0.7) * 0.012,
      uPit: mx(K0.pit, K1.pit) - st.sy * 0.18 + Math.sin(t * 0.9 + 1) * 0.01,
      uRoll: mx(K0.roll, K1.roll) + Math.sin(t * 0.6) * 0.004,
      uFocus: mx(K0.focus, K1.focus) + Math.sin(t * 0.5) * 0.05,
      uAper: 1.25 * (1 + 0.6 * Math.sin(Math.PI * m0)),
      uScale: scale, uF: scale * 3.4, uAspect: st.W / st.H, uDpr: st.dpr, uPush: 0.05 + 0.07 * sw[3], uArr: arr, uSig: wSig,
    });
    const act = m0 < 0.5 ? i : n;
    if (act !== st.act) { st.act = act; paintActive(act); }
    if (audio && S.sound && ++st.fc % 5 === 0) audio.update(i, n, mm, m0, st.vis);
    fill.style.transform = `scaleX(${(m0 < 0.5 || n ? Math.min(1, (i + m0) / (M - 1)) : 1 - m0).toFixed(3)})`;

    const mxp = (st.px * 0.5 + 0.5) * st.W, myp = (0.5 - st.py * 0.5) * st.H;
    const placed = []; // a label that would cover an earlier one fades out until there is room
    for (const nd of nodes) {
      const wt = sw[nd.on];
      if (wt < 0.02 || !wide) { if (nd.shown) { nd.el.style.opacity = 0; nd.shown = false; } continue; }
      const [nx, ny, z] = nodePos(nd.p), X = (nx * 0.5 + 0.5) * st.W, Y = (0.5 - ny * 0.5) * st.H;
      nd.el.style.transform = `translate3d(${X.toFixed(1)}px,${Y.toFixed(1)}px,0) translateY(-50%)`;
      nd.w ||= nd.el.offsetWidth;
      const clash = X + nd.w > st.W - 14 || placed.some((o) => X < o.X + o.w + 10 && o.X < X + nd.w + 10 && Math.abs(Y - o.Y) < 28);
      if (!clash) placed.push({ X, Y, w: nd.w });
      nd.fade = (nd.fade ?? 1) + ((clash ? 0 : 1) - (nd.fade ?? 1)) * 0.16;
      nd.el.style.opacity = (nd.fade * wt * Math.min(1, Math.max(0.4, 0.8 - z * 0.4))).toFixed(3); nd.shown = true;
      const near = (X - mxp) ** 2 + (Y - myp) ** 2 < 4900;
      if (near !== nd.near) { nd.near = near; nd.el.classList.toggle("is-near", near); }
    }

    // scene, then bloom and streak, then final grade
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.A.f); gl.viewport(0, 0, T.A.w, T.A.h); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    use(G.D, G.dust, NAMES.slice(0, 1), 16); gl.drawArrays(gl.POINTS, 0, QL.dust);
    if (QL.lines > 0) { use(G.L, G.lines, NAMES, 128); gl.drawArrays(gl.LINES, 0, geo.ranges[QL.lines - 1]); }
    use(G.P, G.pts, NAMES5, 80); gl.drawArrays(gl.POINTS, 0, QL.pts);
    if (QL.packets > 0) { use(G.K, G.pack, NAMES, 128); gl.drawArrays(gl.POINTS, 0, Math.min(geo.nPack, QL.packets)); }
    gl.disable(gl.BLEND);
    if (QL.bloom >= 1) { pass(G.bright, T.B, [T.A]); blur(T.B, T.C, 1.2, 0); blur(T.C, T.B, 0, 1.2); }
    if (QL.bloom >= 2) { blur(T.B, T.Q1, 1.5, 0); blur(T.Q1, T.Q2, 0, 1.5); blur(T.Q2, T.Q1, 5, 0); blur(T.Q1, T.C, 11, 0); }
    pass(G.comp, null, [T.A, T.B, T.Q2, T.C], () => {
      const p = G.comp, f = (k, v) => gl.uniform1f(U(p, k), v);
      ["uA", "uB", "uQ", "uS"].forEach((nm, k) => gl.uniform1i(U(p, nm), k));
      f("uTime", t); f("uCA", S.cinema ? 0.004 : 0.0012); f("uGrain", S.cinema ? 0.05 : 0.02); f("uBars", st.bars);
      f("uFlash", reduce ? 0 : Math.exp(-arr * 2.6) * 0.35); f("uAspect", st.W / st.H); f("uMM", mm);
      f("uKB", QL.bloom >= 1 ? 1 : 0); f("uKQ", QL.bloom >= 2 ? 1 : 0); f("uKS", QL.bloom >= 2 ? 1 : 0);
      gl.uniform3fv(U(p, "uCol0"), PAL[i]); gl.uniform3fv(U(p, "uCol1"), PAL[n]); gl.uniform3fv(U(p, "uBg"), bg);
    });
    if (!frames++) root.classList.add("is-ready");
  };

  // ---------- pointer, scroll, size ----------
  on(stage, "pointermove", (e) => {
    if (reduce) return;
    const r = stage.getBoundingClientRect();
    st.px = ((e.clientX - r.left) / r.width) * 2 - 1; st.py = 1 - ((e.clientY - r.top) / r.height) * 2;
    st.tx = Math.max(-1, Math.min(1, st.px)); st.ty = Math.max(-1, Math.min(1, st.py));
  }, { passive: true });
  on(stage, "pointerleave", () => { st.px = st.py = 9; st.tx = st.ty = 0; });
  on(stage, "pointerdown", (e) => {
    if (reduce || S.paused || e.target.closest("button,a,[data-li-panel]")) return;
    const r = stage.getBoundingClientRect();
    st.cx = ((e.clientX - r.left) / r.width) * 2 - 1; st.cy = 1 - ((e.clientY - r.top) / r.height) * 2; st.ct = st.t;
  });
  function measure() { sc.top = track.getBoundingClientRect().top + window.scrollY; sc.span = Math.max(1, track.offsetHeight - stage.offsetHeight); }
  function onScroll() { sc.y = window.scrollY; }
  on(window, "scroll", onScroll, { passive: true });
  let timer = 0, lw = stage.clientWidth, lh = stage.clientHeight;
  const ro = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (Math.abs(w - lw) > 1 || Math.abs(h - lh) > 1) { lw = w; lh = h; resize(); }
      measure();
    }, 150);
  });
  ro.observe(stage);
  document.fonts?.ready.then(() => { if (!dead) resize(); }); // text height settles once fonts load
  const io = new IntersectionObserver(([e]) => { st.vis = e.isIntersecting; }); io.observe(stage);

  on(cv, "webglcontextlost", (e) => { e.preventDefault(); cancelAnimationFrame(raf); G = T = null; });
  on(cv, "webglcontextrestored", () => { if (dead) return; try { setupGL(); resize(); last = performance.now(); raf = requestAnimationFrame(frame); } catch (err) { fail(err); } });

  paintActive(0); paintUI();
  try { setupGL(); } catch (err) { fail(err); return { destroy() { life.abort(); ro.disconnect(); io.disconnect(); } }; }
  setLevel(level); measure();
  raf = requestAnimationFrame(frame);

  return {
    get debug() { return { formation: STATES[Math.max(0, st.act)].k, u: +mod(st.u).toFixed(3), frames, quality: QL.name, particles: QL.pts, gpu, paused: S.paused, reduce, mode: S.mode, glError: gl.getError() }; },
    gl,
    destroy() {
      dead = true; cancelAnimationFrame(raf); clearTimeout(timer); life.abort(); ro.disconnect(); io.disconnect();
      if (audio) audio.close();
      if (G) { freeTargets(); for (const k in G) (G[k] instanceof WebGLProgram ? gl.deleteProgram(G[k]) : gl.deleteBuffer(G[k])); G = null; }
      layer.replaceChildren();
    },
  };
}

const heroRoot = document.querySelector("[data-living-infrastructure]");
if (heroRoot) {
  const hero = mountLivingInfrastructure(heroRoot);
  if (new URLSearchParams(location.search).has("debug")) window.__hero = hero;
}

const clock = document.querySelector("[data-abuja-time]");
if (clock) {
  const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });
  const tick = () => { clock.textContent = `${fmt.format(new Date())} WAT`; };
  tick(); setInterval(tick, 15000);
}
