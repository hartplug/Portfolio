const ce=[{k:"FOUNDATION",c:[232,220,196],d:"A dense, stable core. The infrastructure everything else depends on."},{k:"ARCHITECTURE",c:[150,201,170],d:"Layers, nodes and pathways. Systems, cloud and engineering."},{k:"CONNECTION",c:[240,196,110],d:"Energy travels between nodes as connections form and dissolve."},{k:"INTELLIGENCE",c:[188,150,236],d:"Clusters reorganise and react. Automation that responds to activity."}],$=ce.map(r=>Float32Array.from(r.c.map(u=>u/255))),g=6480,ee=6,G=[Float32Array.of(.1,.55,.85,.5),Float32Array.of(0,.8,.55,.35),Float32Array.of(0,.6,.2,.5)],te=r=>(r=r<0?0:r>1?1:r,r*r*(3-2*r)),j=`
precision highp float;
attribute vec4 sA,sB,sC,sD,pA,pB,pC,pD;
uniform float uI,uN,uM0,uMM,uD,uTime,uYaw,uPit,uScale,uAspect,uDpr,uRad,uPush;
uniform vec2 uPtr; uniform vec3 uClick,uCol0,uCol1; uniform vec4 uSW,uEW0,uEW1,uEW2;
varying vec3 vC; varying float vA,vB,vH;
const float CAM=3.4;
vec3 sel(float k,vec3 a,vec3 b,vec3 c,vec3 d){return k<.5?a:k<1.5?b:k<2.5?c:d;}
vec3 world(vec3 a,vec3 b,vec3 c,vec3 d,float r){
  vec3 P=sel(uI,a,b,c,d),Q=sel(uN,a,b,c,d);
  float mp=smoothstep(0.,1.,uM0*1.55-r*.55),bump=mp*(1.-mp)*4.,h=r*6283.185;
  vec3 x=mix(P,Q,mp);
  return x*(1.+bump*uD*.18)+vec3(sin(h*1.7+uTime*.9),cos(h*2.3+uTime*.7),sin(h*.9+uTime*1.1))*bump*uD*.3;
}
vec2 project(vec3 x,out float k){
  float cy=cos(uYaw),sy=sin(uYaw),cp=cos(uPit),sp=sin(uPit);
  float x1=x.x*cy+x.z*sy,z1=-x.x*sy+x.z*cy,y1=x.y*cp-z1*sp,z2=x.y*sp+z1*cp;
  k=CAM/(CAM+z2);
  vec2 asp=vec2(uAspect,1.),nd=vec2(x1/uAspect,y1)*k*uScale;
  vec2 d=(nd-uPtr)*asp; float L=length(d)+1e-4;
  nd+=d/L*pow(max(0.,1.-L/uRad),2.)*uPush/asp;
  vec2 e=(nd-uClick.xy)*asp; float LE=length(e)+1e-4,age=uTime-uClick.z,w=LE-age*.9;
  nd+=e/LE*exp(-w*w*60.)*exp(-age*1.6)*.1/asp;
  return nd;
}
`,ie=`
void main(){
  float r=sA.w,k; vec3 x=world(sA.xyz,sB.xyz,sC.xyz,sD.xyz,r);
  gl_Position=vec4(project(x,k),0.,1.);
  float hub=step(.992,r),b=clamp(abs(k-1.)*2.6-.12,0.,1.)*mix(1.,.5,hub);
  gl_PointSize=min(60.,uDpr*k*mix(5.5,24.,hub)*(1.+b*.7));
  vA=clamp(.5+(k-.8)*1.2,.25,1.)*(1.-b*.35); vB=b; vH=hub;
  vC=mix(uCol0,uCol1,uMM);
}`,le=`
void main(){
  vec3 x=world(sA.xyz,sB.xyz,sC.xyz,sD.xyz,sA.w),y=world(pA.xyz,pB.xyz,pC.xyz,pD.xyz,pA.w);
  float k; gl_Position=vec4(project(x,k),0.,1.);
  float t=sB.w,mx=t<.5?.17:t<1.5?.5:1.3; vec4 ew=t<.5?uEW0:t<1.5?uEW1:uEW2;
  float len=length(x-y),dis=1.-uSW.z*(.5+.5*sin(uTime*1.1+(sA.w+pA.w)*3000.))*.9;
  vA=pow(max(0.,1.-len/mx),2.)*dot(uSW,ew)*dis*.4*clamp(.4+(k-.8)*1.2,.15,1.);
  vC=mix(uCol0,uCol1,uMM);
}`,ue=`
void main(){
  vec3 x=world(sA.xyz,sB.xyz,sC.xyz,sD.xyz,sA.w),y=world(pA.xyz,pB.xyz,pC.xyz,pD.xyz,pA.w);
  float k,ph=sC.w,mx=1.3;
  float tt=fract(uTime*(.14+.2*fract(ph*7.))+ph);
  gl_Position=vec4(project(mix(x,y,tt),k),0.,1.);
  gl_PointSize=uDpr*k*15.;
  vA=step(length(x-y),mx)*sin(tt*3.14159)*dot(uSW,vec4(0.,.7,1.,.8))*.9;
  vC=mix(uCol0,uCol1,uMM);
}`,fe=`
precision mediump float; varying vec3 vC; varying float vA;
void main(){
  float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard;
  vec3 col=vC*exp(-d*d*4.5)*vA+vec3((1.-smoothstep(0.,.3,d))*vA*.6);
  gl_FragColor=vec4(col,max(col.r,max(col.g,col.b)));
}`,me=`
precision mediump float; varying vec3 vC; varying float vA;
void main(){ vec3 col=vC*vA; gl_FragColor=vec4(col,max(col.r,max(col.g,col.b))); }`,de=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vC; varying float vA,vB,vH;
const vec3 L1=vec3(-.4,.6,.69),L2=vec3(.74,-.42,.53);
// procedural studio: soft key box, coloured rim light, horizon strip, backlight
vec3 env(vec3 d,vec3 tint){
  float key=smoothstep(.55,.92,dot(d,L1)),rim=pow(max(dot(d,L2),0.),8.);
  float hb=(d.y+.1)*5.,band=exp(-hb*hb)*.35;
  return vec3(.95,.97,1.)*key*1.4+tint*rim*1.6+vec3(.6,.7,1.)*band+tint*smoothstep(.2,1.,d.y)*.25+tint*smoothstep(0.,1.,-d.z)*.3;
}
void main(){
  vec2 p=(gl_PointCoord-.5)*2.; p.y=-p.y;
  float r2=dot(p,p); if(r2>1.) discard;
  vec3 n=vec3(p,sqrt(1.-r2)),I=vec3(0.,0.,-1.);
  vec3 tint=mix(vec3(1.),vC,.75),R=reflect(I,n);
  float F=.05+.95*pow(1.-n.z,3.2);                         // Fresnel
  vec3 t0=refract(I,n,.62),t1=refract(I,n,.66),t2=refract(I,n,.70); // chromatic dispersion
  vec3 tr=vec3(env(normalize(vec3(-t0.xy*1.5,t0.z)),tint).r,env(normalize(vec3(-t1.xy*1.5,t1.z)),tint).g,env(normalize(vec3(-t2.xy*1.5,t2.z)),tint).b);
  vec3 body=tr*mix(vec3(1.),vC*1.3,.5)*(.45+.5*(1.-n.z));
  float sh=1.-vB;                                          // out-of-focus beads lose their glints
  float spec=(pow(max(dot(R,normalize(L1)),0.),220.)*3.+pow(max(dot(R,normalize(L2)),0.),70.)*1.2)*sh;
  float caus=pow(1.-smoothstep(0.,.62,length(p+L1.xy*.5)),2.)*(.5+.8*vH)*sh; // focused caustic
  vec3 col=body*(1.-F)*.8+env(R,tint)*F*1.1+vec3(1.,.97,.92)*spec+vC*caus*.9+vC*exp(-r2*5.)*vH*1.4;
  float e=sqrt(r2),edge=mix(1.-smoothstep(.9,1.,e),1.-smoothstep(.25,1.,e),vB);
  float a=clamp((.2+.7*F+.25*vH)*edge*vA,0.,1.);
  gl_FragColor=vec4(col*edge*vA,a);
}`;function oe(r){let u=r;return()=>(u=Math.imul(u,1664525)+1013904223>>>0)/4294967296}function pe(){const r=oe(11),u=Math.PI*(3-Math.sqrt(5)),o=[0,1,2,3].map(()=>new Float32Array(g*3)),f=new Float32Array(g),w=Array.from({length:8},(n,a)=>{const s=1-2*(a+.5)/8,i=a*u*1.7,d=Math.sqrt(1-s*s);return[Math.cos(i)*d*.8,s*.8,Math.sin(i)*d*.8]});for(let n=0;n<g;n++){const a=n*3;f[n]=r();{const s=1-2*(n+.5)/g,i=Math.sqrt(1-s*s),d=n*u,l=.92*Math.cbrt(.1+.9*r());o[0][a]=Math.cos(d)*i*l,o[0][a+1]=s*l,o[0][a+2]=Math.sin(d)*i*l}{const s=Math.floor(n/1296),i=n%1296,d=i%36,l=Math.floor(i/36),b=1.8-s*.09;o[1][a]=(d/35-.5)*b,o[1][a+1]=(s/4-.5)*1.5+Math.sin(d*.35+l*.2+s)*.015,o[1][a+2]=(l/35-.5)*b}{const s=Math.floor(n/1620),i=n%1620/1620*Math.PI*2+s*1.5708,d=n*2.4,l=.02+.03*r();o[2][a]=(Math.sin(i)+2*Math.sin(2*i))*.31+Math.cos(d)*l,o[2][a+1]=(Math.cos(i)-2*Math.cos(2*i))*.31+Math.sin(d)*l,o[2][a+2]=-Math.sin(3*i)*.34+(r()-.5)*.06}{const s=w[Math.floor(n/810)];for(let i=0;i<3;i++)o[3][a+i]=s[i]+(r()+r()+r()-1.5)*.26}}const p=new Float32Array(g*16);for(let n=0;n<g;n++)for(let a=0;a<4;a++){const s=n*16+a*4;p[s]=o[a][n*3],p[s+1]=o[a][n*3+1],p[s+2]=o[a][n*3+2],p[s+3]=a===0?f[n]:0}const v=(n,a,s,i,d)=>{for(let l=0;l<4;l++)n.push(o[l][a*3],o[l][a*3+1],o[l][a*3+2],l===0?f[a]:l===1?i:l===2?d:0);for(let l=0;l<4;l++)n.push(o[l][s*3],o[l][s*3+1],o[l][s*3+2],l===0?f[s]:0)},E=[];for(const[n,a,s]of[[1,1,0],[36,2,1],[1296,4,2]])for(let i=0;i+n<g;i+=a)v(E,i,i+n,s,0),v(E,i+n,i,s,0);const x=[],M=oe(5);for(let n=0;n<120;n++){const a=[108,324,1296][n%3],s=Math.floor(M()*(g-a));v(x,s,s+a,2,M())}return{pts:p,lines:Float32Array.from(E),packets:Float32Array.from(x),nLine:E.length/32,nPack:x.length/32}}function re(r,u,o){const f=r.createShader(u);return r.shaderSource(f,o),r.compileShader(f),r.getShaderParameter(f,r.COMPILE_STATUS)?f:(console.error("LivingSystemGlass shader error:",r.getShaderInfoLog(f)),r.deleteShader(f),null)}function U(r,u,o){const f=re(r,r.VERTEX_SHADER,u),w=re(r,r.FRAGMENT_SHADER,o);if(!f||!w)return null;const p=r.createProgram();return r.attachShader(p,f),r.attachShader(p,w),r.linkProgram(p),r.deleteShader(f),r.deleteShader(w),r.getProgramParameter(p,r.LINK_STATUS)?(p.u={},p):(console.error("LivingSystemGlass link error:",r.getProgramInfoLog(p)),r.deleteProgram(p),null)}function ve(r={}){const u=r.canvas;if(!u||typeof u.getContext!="function")return null;const o=u.getContext("webgl",{alpha:!0,premultipliedAlpha:!0,antialias:!1,powerPreference:"high-performance"});if(!o)return null;const f=r.pointerTarget||u.parentElement||u,w=r.visibilityEl||f,p=r.scrollWrap||f,v=r.reducedMotion!==void 0?!!r.reducedMotion:window.matchMedia("(prefers-reduced-motion: reduce)").matches,E=typeof r.scale=="number"&&r.scale>.2&&r.scale<1.6?r.scale:.72,x=pe();let M=null,n=null,a=null,s=null,i=null,d=null,l=!1,b=!1;const Y=()=>{if(M=U(o,j+ie,de),n=U(o,j+le,me),a=U(o,j+ue,fe),!M||!n||!a)return!1;const t=c=>{const m=o.createBuffer();return o.bindBuffer(o.ARRAY_BUFFER,m),o.bufferData(o.ARRAY_BUFFER,c,o.STATIC_DRAW),m};return s=t(x.pts),i=t(x.lines),d=t(x.packets),o.enable(o.BLEND),o.clearColor(0,0,0,0),!0};if(!Y())return Z(),null;const z={uI:0,uN:1,uM0:0,uMM:0,uD:.5,uTime:0,uYaw:0,uPit:.3,uScale:.7,uAspect:1,uDpr:1,uRad:.32,uPush:.05},P=new Float32Array(4),e={u:0,t:0,jump:null,freeze:0,vis:!0,W:1,H:1,dpr:1,px:9,py:9,tx:0,ty:0,sx:0,sy:0,cx:0,cy:0,ct:-100,act:-1};let S=r.mode==="scroll"?"scroll":"auto",B=[.5,1,2].includes(r.speed)?r.speed:1,k=0,N=performance.now(),q=0,F=1,I=0;const C=t=>{t!==e.act&&(e.act=t,typeof r.onState=="function"&&r.onState(t))},ne=["sA","sB","sC","sD","pA","pB","pC","pD"],A=(t,c)=>c in t.u?t.u[c]:t.u[c]=o.getUniformLocation(t,c),D=(t,c,m,y,L)=>{o.useProgram(t),o.blendFunc(o.ONE,L);for(let h=0;h<8;h++)o.disableVertexAttribArray(h);o.bindBuffer(o.ARRAY_BUFFER,c),ne.slice(0,m).forEach((h,se)=>{const O=o.getAttribLocation(t,h);O>=0&&(o.enableVertexAttribArray(O),o.vertexAttribPointer(O,4,o.FLOAT,!1,y,se*16))});for(const h in z)o.uniform1f(A(t,h),z[h]);o.uniform2f(A(t,"uPtr"),e.px,e.py),o.uniform3f(A(t,"uClick"),e.cx,e.cy,e.ct),o.uniform3fv(A(t,"uCol0"),$[z.uI]),o.uniform3fv(A(t,"uCol1"),$[z.uN]),o.uniform4fv(A(t,"uSW"),P),o.uniform4fv(A(t,"uEW0"),G[0]),o.uniform4fv(A(t,"uEW1"),G[1]),o.uniform4fv(A(t,"uEW2"),G[2])},ae=(t,c)=>{if(S==="scroll"){const m=p.getBoundingClientRect(),y=Math.max(1,m.height-window.innerHeight),L=Math.min(1,Math.max(0,-m.top/y))*3;e.u+=(L-e.u)*(1-Math.exp(-t*5))}else c>=e.freeze&&(e.jump!=null?(e.u+=t*3/ee,e.u>=e.jump&&(e.u=e.jump,e.jump=null,e.freeze=c+6e3)):e.u+=t*B/ee)},R=()=>{const t=Math.floor(e.u),c=t+te((e.u-t-.2)/.6),m=Math.floor(c)%4,y=(m+1)%4,L=c-Math.floor(c),h=te(L);P.fill(0),P[m]=1-h,P[y]+=h,e.sx+=(e.tx-e.sx)*.05,e.sy+=(e.ty-e.sy)*.05,Object.assign(z,{uI:m,uN:y,uM0:L,uMM:h,uD:[.5,.6,.6,1.1][m],uTime:e.t,uYaw:e.t*.07+c*.45+e.sx*.45,uPit:.3-e.sy*.25,uScale:E*Math.min(e.W,e.H)/e.H,uAspect:e.W/e.H,uDpr:e.dpr,uPush:.05+.07*P[3]}),o.viewport(0,0,u.width,u.height),o.clear(o.COLOR_BUFFER_BIT),D(n,i,8,128,o.ONE),o.drawArrays(o.LINES,0,x.nLine),D(M,s,4,64,o.ONE_MINUS_SRC_ALPHA),o.drawArrays(o.POINTS,0,g),D(a,d,8,128,o.ONE),o.drawArrays(o.POINTS,0,x.nPack),q++,C(e.jump!=null?e.jump%4:L<.5?m:y)},W=t=>{k=requestAnimationFrame(W);const c=Math.min(.05,Math.max(0,(t-N)/1e3));if(N=t,!e.vis||l||b)return;v||(e.t+=c);const m=performance.now();ae(v?.016:c,v?1/0:t),R(),performance.now()-m>26?++I>90&&F>.55&&(F=Math.max(.55,F*.8),I=0,_()):I>0&&I--},_=()=>{const t=u.getBoundingClientRect();e.W=Math.max(1,t.width),e.H=Math.max(1,t.height);let c=Math.min(window.devicePixelRatio||1,2)*F;const m=e.W*e.H*c*c;m>22e5&&(c=Math.max(F,c*Math.sqrt(22e5/m))),e.dpr=c,u.width=Math.round(e.W*c),u.height=Math.round(e.H*c),v&&!l&&R()},H=t=>{const c=u.getBoundingClientRect();e.px=(t.clientX-c.left)/Math.max(1,c.width)*2-1,e.py=1-(t.clientY-c.top)/Math.max(1,c.height)*2,e.tx=Math.max(-1,Math.min(1,e.px)),e.ty=Math.max(-1,Math.min(1,e.py))},K=()=>{e.px=e.py=9,e.tx=e.ty=0},V=t=>{H(t),e.cx=e.px,e.cy=e.py,e.ct=e.t},Q=t=>{t.preventDefault(),l=!0,cancelAnimationFrame(k)},X=()=>{if(l=!1,!b){if(!Y()){typeof r.onContextFailure=="function"&&r.onContextFailure();return}_(),v?R():k=requestAnimationFrame(W)}};u.addEventListener("webglcontextlost",Q),u.addEventListener("webglcontextrestored",X);const J=new ResizeObserver(_);J.observe(u);let T=null;typeof IntersectionObserver=="function"&&(T=new IntersectionObserver(([t])=>{e.vis=t.isIntersecting},{threshold:0}),T.observe(w)),_(),v?(C(0),R()):(f.addEventListener("pointermove",H),f.addEventListener("pointerleave",K),f.addEventListener("pointerdown",V),k=requestAnimationFrame(W),C(0));function Z(){for(const t of[M,n,a])t&&o.deleteProgram(t);for(const t of[s,i,d])t&&o.deleteBuffer(t);M=n=a=s=i=d=null}return{selectShape(t){if(typeof t!="number"||t<0||t>3)return;if(v){e.u=t,e.jump=null,l||R(),e.act=-1,C(t);return}if(S==="scroll"){const m=p.getBoundingClientRect(),y=window.scrollY+m.top+t/3*Math.max(0,m.height-window.innerHeight);window.scrollTo({top:y,behavior:"smooth"}),C(t);return}if(Math.floor(e.u)%4===t&&e.u%1<.2){e.freeze=performance.now()+6e3,C(t);return}let c=Math.ceil(e.u-.001);for(;c%4!==t;)c++;e.jump=c,e.freeze=0,C(t)},setMode(t){t!=="scroll"&&t!=="auto"||S!==t&&(S=t,e.jump=null,t==="auto"&&(e.freeze=performance.now()+2e3),v||(N=performance.now()))},setSpeed(t){[.5,1,2].includes(t)&&(B=t)},get mode(){return S},get speed(){return B},get morphProgress(){return e.u%1},get progress(){return S==="scroll"?Math.min(1,e.u/3):e.u%1},get activeIndex(){return e.act<0?0:e.act},get frames(){return q},get contextLost(){return l},dispose(){b||(b=!0,cancelAnimationFrame(k),J.disconnect(),T&&T.disconnect(),v||(f.removeEventListener("pointermove",H),f.removeEventListener("pointerleave",K),f.removeEventListener("pointerdown",V)),u.removeEventListener("webglcontextlost",Q),u.removeEventListener("webglcontextrestored",X),l||Z())}}}export{ce as LSG_STATES,ve as createLivingSystemGlass};
