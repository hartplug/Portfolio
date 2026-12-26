/* The HARTPLUG office. Every shape, material and shadow is made by our own code (see office-build): nothing is downloaded from elsewhere.
   The light was worked out ahead of time by following rays around the room; this file loads that and puts it on screen. Units are metres. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "./vendor/RoundedBoxGeometry.js";
import { MARK, PICTURE, drawMark, drawSymbol, drawCircuit, drawName, drawTag } from "./brand.js";
import { makeLamp } from "./lamp.js?v=127";
import { makeSky } from "./sky.js?v=134";
import { makeBack, makeMist } from "./extras.js?v=132";

export const SCREEN = { y: 1.2, z: -.13, h: .56 }; // the monitor's display; its width follows the visitor's window

const canvasTexture = (w, h, draw, { repeat, color = true } = {}) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = 8;
  return t;
};
const seeded = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;


const HERE = new URL("./room/", import.meta.url), V = "?v=66";
const plainPicture = (name, { colour = false, repeat = true } = {}) => new Promise((done, fail) => new THREE.TextureLoader().load(new URL(name + ".webp" + V, HERE).href, (t) => { if (colour) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; done(t); }, undefined, () => fail(new Error(name + " did not load"))));
/* Pictures are unpacked in the background where the browser can, so handing them to the graphics chip takes no time out of a movement */
const picture = async (name, how = {}) => {
  const { colour = false, repeat = true } = how; if (typeof createImageBitmap !== "function") return plainPicture(name, how);
  try {
    const got = await fetch(new URL(name + ".webp" + V, HERE).href); if (!got.ok) throw new Error(name); const bits = await createImageBitmap(await got.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
    const t = new THREE.Texture(bits); t.flipY = false; if (colour) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t;
  } catch { return plainPicture(name, how); }
};
const PACKED = 456352; // size of room-first.gz, for the percentage on the start screen
const counted = async (r, progress) => { // the same as r.arrayBuffer(), but says how far it is
  if (!progress || !r.body?.getReader) return r.arrayBuffer();
  const bits = [], reader = r.body.getReader(); let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; bits.push(value); got += value.length; progress(Math.min(99, Math.floor(got / PACKED * 100))); }
  return new Blob(bits).arrayBuffer();
};
const unzip = async (b) => { const h = new Uint8Array(b, 0, 2); return new Uint8Array(h[0] === 31 && h[1] === 139 ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b); };
const load = async (name, progress) => { const r = await fetch(new URL(name, HERE)); if (!r.ok) throw new Error("the room did not load"); return counted(r, progress); };
const TALK = ["Do it now.", "Start before you feel ready.", "Done today beats perfect tomorrow.", "Small steps. Every day.", "Build it. Then make it better.", "One task. Full attention.", "Make it work. Make it simple.", "Show up. Even on slow days.", "Hard now. Easy later.", "Finish what you started.", "Dream big. Ship small.", "Progress, not excuses.", "Discipline starts where the mood ends.", "Work quietly. Let results talk.", "Learn it. Build it. Share it.", "Ask better questions.", "Rest. Then go again.", "The best time is this minute.", "Stuck? Try one more way.", "Make today count."];
const zips = typeof DecompressionStream !== "undefined"; // older browsers get the whole room in one plain file

/* Materials: colour, roughness, metalness, surface picture and the size (in metres) one copy of it covers */
const LOOK = {
  wood: { map: "wood", normal: "wood-n", size: [1.6, .8], rough: 1, bump: .8, env: .8 }, floor: { map: "floor", normal: "floor-n", size: [2.4, 2.4], rough: .85, bump: .9, env: .9, color: "#8a8783" },
  plaster: { normal: "plaster-n", size: [1.3, 1.3], rough: 1, bump: .8, env: .3, color: "#4e4b4a" }, black: { normal: "powder-n", size: [.11, .11], rough: .95, metal: .2, bump: .22, env: .8, color: "#26272a" },
  brass: { normal: "metal-n", size: [.16, .16], rough: .62, metal: .85, bump: .12, env: 1.15, color: "#c59a66" }, leather: { normal: "leather-n", size: [.13, .13], rough: 1, bump: .55, env: .9, color: "#8d4c28" },
  cloth: { normal: "weave-n", size: [.03, .03], rough: 1, bump: .5, env: .35 }, paper: { normal: "metal-n", size: [.05, .012], rough: 1.6, bump: .9, env: .3, color: "#e6dcc8" },
  ceramic: { normal: "powder-n", size: [.6, .6], rough: .42, bump: .05, env: .9, color: "#e6dccb" }, plastic: { normal: "powder-n", size: [.04, .04], rough: 1.05, bump: .15, env: .6 },
  leaf: { map: "leaf", normal: "leaf-n", size: [1, 1], rough: 1, bump: .8, env: .8, two: true, color: "#c9d2bd" }, soil: { rough: .95, env: .2, color: "#33261c" }, coffee: { rough: .08, env: 1, color: "#1a0c05" },
  shade: { normal: "powder-n", size: [.2, .2], rough: .8, metal: .1, bump: .1, env: .8, color: "#c2662f" }, shadowline: { rough: 1, env: 0, color: "#050506" },
};

export async function buildOffice({ screenW, lite, art, progress }) {
  const scene = new THREE.Scene(), rnd = (() => { let s = 7; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296; })(), seeded = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296, m4 = new THREE.Matrix4(), tint = new THREE.Color();
  scene.background = new THREE.Color("#08080c");
  scene.fog = new THREE.Fog("#08080c", 9, 19);
  /* The room opens with small colour pictures and smooth surfaces, so the visitor isn't kept waiting. finish() then puts the full pictures in. */
  const light = (n) => /^(floor|rug|leaf|plaster)/.test(n) ? n + "-s" : n, final = (n) => lite ? light(n) : n, slots = [];
  const evenly = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1), towards = {}; evenly.needsUpdate = true;
  const smooth = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); smooth.wrapS = smooth.wrapT = THREE.RepeatWrapping; smooth.needsUpdate = true;
  const scaled = (t, s) => { const c = t.clone(); c.repeat.set(1 / s[0], 1 / s[1]); return c; };
  const small = (n) => /^(wood|floor|rug)$/.test(n) ? n + "-t" : light(n), wanted = new Map(), want = (n, o) => { const k = small(n); if (!wanted.has(k)) wanted.set(k, picture(k, o)); return wanted.get(k); };
  const [head, bin] = await Promise.all([fetch(new URL("room.json" + V, HERE)).then((r) => r.json()), zips ? load("room-first.gz?v=78", progress).then(unzip) : load("room.bin" + V).then((b) => new Uint8Array(b)), ...Object.values(LOOK).map((l) => l.map && want(l.map, { colour: true })), want("rug", { colour: true, repeat: false }), ...["floor", "back", "left", "desk"].map((n) => want2("light-" + n))]);
  function want2(n) { wanted.set(n, picture(n, { repeat: false })); return wanted.get(n); }
  const pic = {}; for (const [k, p] of wanted) pic[k] = await p;
  const early = zips ? load("rest.gz?v=132") : null; early?.catch(() => {}); // the plants, the sofa and the pictures: fetched while this half is being built, so Start never waits for the line

  /* The window: daylight falls into the room by the hour. How it spreads was worked out once in plain white; the hour gives it colour and strength. */
  const sky = makeSky(THREE), dayPic = {}, noDay = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); noDay.needsUpdate = true;

  /* The desk lamp can be switched. The room's light was worked out twice, lamp lit and lamp dark, and the desk also with the mug and books lifted away; the page mixes between them. */
  const uLamp = { value: 1 }, uGone = { value: new THREE.Vector3() }, dark = {}, lit = {}, whole = { on: { value: null }, off: { value: null }, day: { value: null }, mix: { value: 0 } }, stuff = {}, bare = { on: { value: null }, off: { value: null } }, darkSides = [];

  /* The stored light replaces the usual guess at soft light. Live lamps only add their shine. */
  const shaded = (look, size, { plane = null, baked = true, still = 0 } = {}) => {
    const m = new THREE.MeshStandardMaterial({ color: look.color || "#ffffff", roughness: look.rough, metalness: look.metal || 0, envMapIntensity: look.env ?? 1, side: look.two ? THREE.DoubleSide : THREE.FrontSide });
    if (look.map) { m.map = scaled(pic[small(look.map)], size); if (final(look.map) !== small(look.map)) slots.push({ m, key: "map", name: final(look.map), size }); }
    if (look.normal) { m.normalMap = scaled(smooth, look.nsize || size); m.normalScale.setScalar(look.bump ?? 1); slots.push({ m, key: "normalMap", name: final(look.normal), size: look.nsize || size }); }
    m.defines = { ...m.defines, ...(plane ? { LIGHT_PICTURE: 1, ...(plane === "desk" ? { DESK_PICTURE: 1 } : {}), ...(plane === "floor" ? { FLOOR_PICTURE: 1 } : {}) } : baked ? { LIGHT_POINTS: 1 } : {}) };
    m.onBeforeCompile = (s) => {
      if (plane) { s.uniforms.uLight = lit[plane] ||= { value: pic["light-" + plane] }; if (plane === "floor") { s.uniforms.uWholeOn = whole.on; s.uniforms.uWholeOff = whole.off; s.uniforms.uWholeDay = whole.day; s.uniforms.uWhole = whole.mix; for (const k of ["on", "off"]) whole[k].value ||= pic["light-floor"]; whole.day.value ||= noDay; } s.uniforms.uDir = towards[plane] ||= { value: evenly }; s.uniforms.uDayPic = dayPic[plane] ||= { value: noDay }; s.uniforms.uDark = dark[plane] ||= { value: pic["light-" + plane] }; }
      if (plane === "desk") { s.uniforms.uGone = uGone; s.uniforms.uBare = bare.on; s.uniforms.uBareDark = bare.off; bare.on.value ||= pic["light-desk"]; bare.off.value ||= pic["light-desk"]; }
      s.uniforms.uLamp = uLamp; s.uniforms.uDay = sky.uDay; s.uniforms.uSun = sky.uSun; s.uniforms.uBeam = sky.uBeam;
      s.uniforms.uStill = { value: still };
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
varying vec3 vAt;
#ifdef LIGHT_POINTS
varying float vDay; uniform float uLamp; attribute vec4 aDark; attribute vec4 aLight; attribute vec4 aDir; attribute vec4 aTint; varying vec3 vL; varying vec3 vD; varying vec3 vT;
#endif
#ifdef LIGHT_PICTURE
attribute vec2 aSpot; varying vec2 vSpot;
#endif`).replace("#include <begin_vertex>", `#include <begin_vertex>
vAt = (modelMatrix * vec4(transformed, 1.)).xyz;
#ifdef LIGHT_POINTS
vDay = aDark.a * aDark.a * aDark.a; vL = mix(aDark.rgb * aDark.rgb * aDark.rgb, aLight.rgb * aLight.rgb * aLight.rgb, uLamp); vD = aDir.rgb * 2. - 1.; vT = pow(aTint.rgb, vec3(2.2));
#endif
#ifdef LIGHT_PICTURE
vSpot = aSpot;
#endif`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
uniform float uStill; uniform float uLamp; varying vec3 vAt; uniform vec3 uDay; uniform vec3 uSun; uniform vec3 uBeam;
float beam(vec3 p) { // is this point in the patch of sun? Follow the light back to the window, past its bars and the desk top
  float t = (-3.24 - p.x) / uSun.x; if (t < .02) return 0.; vec3 h = p + uSun * t; float w = .012 + .012 * t; vec2 bars = smoothstep(vec2(.012 - w * .5), vec2(.012 + w), abs(h.zz - vec2(.68, 1.52)));
  float a = smoothstep(.85 - w, .85 + w, h.y) * (1. - smoothstep(2.39 - w, 2.39 + w, h.y)) * smoothstep(-.15 - w, -.15 + w, h.z) * (1. - smoothstep(2.35 - w, 2.35 + w, h.z)) * bars.x * bars.y;
  if (p.y < .7) { float k = (.735 - p.y) / uSun.y; vec2 q = abs((p + uSun * k).xz); a *= 1. - (1. - smoothstep(1.13, 1.17, q.x)) * (1. - smoothstep(.44, .48, q.y)); } return a; }
#ifdef LIGHT_POINTS
varying vec3 vL; varying vec3 vD; varying vec3 vT; varying float vDay;
#endif
#ifdef LIGHT_PICTURE
varying vec2 vSpot; uniform sampler2D uDayPic; uniform sampler2D uLight; uniform sampler2D uDir; uniform sampler2D uDark; vec3 cube(sampler2D t) { vec3 q = texture2D(t, vSpot).rgb; return q * q * q; }
#ifdef FLOOR_PICTURE
uniform sampler2D uWholeOn; uniform sampler2D uWholeOff; uniform sampler2D uWholeDay; uniform float uWhole;
#endif
#ifdef DESK_PICTURE
uniform sampler2D uBare; uniform sampler2D uBareDark; uniform vec3 uGone;
#endif
#endif`).replace("#include <color_fragment>", `
#ifdef LIGHT_POINTS
diffuseColor.rgb *= vT;
#endif`).replace("#include <roughnessmap_fragment>", `float roughnessFactor = roughness;
#ifdef USE_NORMALMAP
roughnessFactor *= texture2D( normalMap, vNormalMapUv ).b * 1.25;
#endif
roughnessFactor = min(roughnessFactor, 1.);`).replace("#include <normal_fragment_maps>", `
#ifdef USE_NORMALMAP
vec3 mapN; mapN.xy = (texture2D( normalMap, vNormalMapUv ).xy * 2. - 1.) * normalScale; mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); normal = normalize( tbn * mapN );
#endif`).replace("#include <lights_fragment_maps>", `
vec3 baked = vec3(uStill * mix(.6, 1., uLamp)), toward = vec3(0.);
#ifdef LIGHT_POINTS
baked = (vL + vDay * uDay) * ${head.max.toFixed(1)}; toward = vD;
#endif
#ifdef LIGHT_PICTURE
{ baked = mix(cube(uDark), cube(uLight), uLamp);
#ifdef DESK_PICTURE
baked = mix(baked, mix(cube(uBareDark), cube(uBare), uLamp), mix(mix(uGone.x, uGone.y, smoothstep(.755, .785, vSpot.x)), uGone.z, (1. - smoothstep(.34, .351, vSpot.y)) * step(.715, vSpot.x)));
#endif
#ifdef FLOOR_PICTURE
baked = mix(baked, mix(cube(uWholeOff), cube(uWholeOn), uLamp), uWhole); baked += mix(cube(uDayPic).g, cube(uWholeDay).g, uWhole) * uDay;
#else
baked += cube(uDayPic).g * uDay;
#endif
baked *= ${head.max.toFixed(1)}; toward = texture2D(uDir, vSpot).rgb * 2. - 1.; }
#endif
{ vec3 td = (viewMatrix * vec4(toward, 0.)).xyz; float flat0 = max(dot(nonPerturbedNormal, td), .3); baked *= clamp(1. + (dot(normal, td) - dot(nonPerturbedNormal, td)) / flat0 * .8, .4, 1.7); }
if (uBeam.r > .01) baked += uBeam * beam(vAt) * max(0., dot(normal, (viewMatrix * vec4(uSun, 0.)).xyz));
reflectedLight.directDiffuse = vec3(0.); irradiance = baked;
float open = smoothstep(-.15, 1.6, dot(baked, vec3(.2126, .7152, .0722))); reflectedLight.directSpecular *= open;

#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * mix(.12, 1., open);
#endif
`);
    };
    m.customProgramCacheKey = () => (plane ? plane === "desk" ? "D" : plane === "floor" ? "F" : "P" : baked ? "V" : "N") + (look.normal ? "n" : "") + (look.map ? "m" : "");
    return m;
  };

  /* The room's shapes */
  const packed = bin, sides = [];
  if (zips) for (const p of head.parts) for (let i = 0, n = p.count, r = p.light, g = r + n, b = g + n; i < n; i++) { packed[g + i] += packed[r + i]; packed[b + i] += packed[g + i]; } // green was stored as its step from red, blue as its step from green
  const from = (T, at, n, k = 1, packed = bin) => { // undo the packing: columns of small steps back into plain numbers
    const out = new T(n), rows = n / k, z = T.BYTES_PER_ELEMENT; let o = at; for (let c = 0; c < k; c++, o += rows * z) { let v = 0; for (let i = 0; i < rows; i++) { let d = packed[o + i]; if (z > 1) d |= packed[o + rows + i] << 8; if (z > 2) d |= packed[o + rows * 2 + i] << 16 | packed[o + rows * 3 + i] << 24; v = v + d | 0; out[i * k + c] = v; } } return out; };
  const without = (ix, pos, p) => { const keep = [], mid = (i, k) => (pos.array[ix[i] * 4 + k] + pos.array[ix[i + 1] * 4 + k] + pos.array[ix[i + 2] * 4 + k]) / 3 / 65535 * p.size[k] + p.lo[k]; for (let i = 0; i < ix.length; i += 3) { const x = mid(i, 0), y = mid(i, 1), z = mid(i, 2); if (!(x > -.96 && x < -.5 && y > .756 && y < 1.4 && z > -.24 && z < .1)) keep.push(ix[i], ix[i + 1], ix[i + 2]); } return new ix.constructor(keep); }; // the first, simpler lamp stays out
  for (const p of head.parts) {
    const g = new THREE.BufferGeometry(), c = p.count, attr = (n, T, at, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(from(T, at, c * k, k), k, norm));
    attr("position", Uint16Array, p.pos, 4, true); attr("normal", Int8Array, p.nor, 4, true); attr("uv", Int16Array, p.uv, 2, false); attr("aLight", Uint8Array, p.light, 4, true); if (zips) { g.setAttribute("aDir", new THREE.BufferAttribute(new Uint8Array(c * 4).fill(128), 4, true)); sides.push([g.attributes.aDir, c * 4]); } else attr("aDir", Uint8Array, p.dir, 4, true); attr("aTint", Uint8Array, p.col, 4, true);
    g.setAttribute("aDark", new THREE.BufferAttribute(new Uint8Array(c * 4), 4, true)); darkSides.push(g.attributes);
    if (p.mat === "shade") continue; // the lamp is modelled in lamp.js
    g.setIndex(new THREE.BufferAttribute(p.mat === "brass" ? without(from(p.wide ? Uint32Array : Uint16Array, p.idx, p.tris), g.attributes.position, p) : from(p.wide ? Uint32Array : Uint16Array, p.idx, p.tris), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(.5, .5, .5), 1);
    const look = LOOK[p.mat], mesh = new THREE.Mesh(g, stuff["m:" + p.mat] = shaded(look, (look.size || [1, 1]).map((s) => s * 4000))); mesh.position.set(...p.lo); mesh.scale.set(...p.size); mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
    scene.add(mesh);
  }
  const flat = (p, look, y = 0, disc = null, hole = null, into = scene) => {
    const g = new THREE.BufferGeometry(), P = [], U = [], S = [], I = [], n = [p.u[1] * p.v[2] - p.u[2] * p.v[1], p.u[2] * p.v[0] - p.u[0] * p.v[2], p.u[0] * p.v[1] - p.u[1] * p.v[0]], l = Math.hypot(...n), pt = (a, b, uv) => { P.push(...p.o.map((o, k) => o + p.u[k] * a + p.v[k] * b + n[k] / l * y)); S.push(a, b); U.push(...uv); };
    if (disc) { const [cx, cz, r] = disc, one = (x, z) => pt((x - p.o[0]) / p.u[0], (z - p.o[2]) / p.v[2], [(x - cx) / r / 2 + .5, .5 - (z - cz) / r / 2]); one(cx, cz); for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2; one(cx + Math.cos(a) * r, cz + Math.sin(a) * r); } for (let i = 1; i <= 96; i++) I.push(0, i + 1, i); }
    else if (hole) { const A = [0, hole[0], hole[1], 1], B = [0, hole[2], hole[3], 1]; for (const b of B) for (const a of A) pt(a, b, [a * p.uv[0], b * p.uv[1]]); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (i !== 1 || j !== 1) { const k = j * 4 + i; I.push(k, k + 1, k + 5, k, k + 5, k + 4); } }
    else { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) pt(a, b, [a * p.uv[0], b * p.uv[1]]); I.push(0, 1, 2, 0, 2, 3); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setAttribute("aSpot", new THREE.Float32BufferAttribute(S, 2)); g.setAttribute("normal", new THREE.Float32BufferAttribute(P.map((_, i) => n[i % 3] / l), 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, shaded(look, look.size, { plane: p.name })); into.add(m); stuff[disc ? "rug" : p.name] = m; return m;
  };
  for (const p of head.planes) flat(p, { ...LOOK[p.mat], ...(p.name === "desk" ? { color: p.tint } : {}) }, 0, null, p.name === "left" ? [.3426, .8056, .29138, .82586] : null);
  flat(head.planes.find((p) => p.name === "floor"), { map: "rug", normal: "weave-n", size: [1, 1], nsize: [.0385, .0385], rough: 1, bump: .7, env: .1 }, .004, [.1, .75, 1.75]);

  /* Small live things: sign, window view, screen, lights that glow */
  const std = (color, roughness = .7, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: .8, ...more });
  const mat = { black: shaded({ ...LOOK.black, color: "#1c1d20" }, [.2, .2], { baked: false, still: .5 }), brass: std("#b98a58", .4, 1), glow: new THREE.MeshBasicMaterial({ color: "#ffb070", toneMapped: false }) };
  const add = (geo, material, x, y, z, parent = scene, cast = true) => {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z);
    m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  };
  const box = (w, h, d, material, x, y, z, parent, r = 0) => add(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
  // Built from numbers, not a canvas: Safari's private mode adds noise to canvas pictures, which showed as speckles.
  const soft = new Uint8Array(128 * 128 * 4).fill(255);
  for (let i = 0; i < 128 * 128; i++) { const r = Math.min(1, Math.max(0, (Math.hypot(i % 128 - 63.5, Math.floor(i / 128) - 63.5) - 6) / 57)); soft[i * 4 + 3] = 255 * (r < .5 ? 1 - r * 1.2 : .8 * (1 - r)); }
  const blob = new THREE.DataTexture(soft, 128, 128); blob.colorSpace = THREE.SRGBColorSpace; blob.magFilter = blob.minFilter = THREE.LinearFilter; blob.needsUpdate = true;
  const halo = (w, h, x, y, z, color, opacity, ry = 0) => {
    const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: blob, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), x, y, z, scene, false);
    m.receiveShadow = false; m.rotation.y = ry; return m;
  };


  const strip = box(3.3, .012, .034, mat.glow, 0, 2.664, -1.12); box(.87, .006, .012, mat.glow, -2.42, 1.2555, -1.0);
  halo(4.2, 1.1, 0, 2.55, -1.1, "#ff8a3a", .2); halo(1.3, .5, -2.42, 1.2, -1.0, "#ff8a3d", .16);
  add(new THREE.TorusGeometry(.075, .009, 16, 64), mat.glow, -2.2, 1.392, -1.07);
  /* Sign */
  const signH = .56, px = 1024 / signH, signY = 1.85, markH = .272, markTop = 116; // the plane holds the glow, circuit lines and lettering; the symbol itself is solid and stands in front
  const crisp = (m, by = .8) => { m.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace("#include <map_fragment>", THREE.ShaderChunk.map_fragment.replace("texture2D( map, vMapUv )", `texture2D( map, vMapUv, -${by.toFixed(2)} )`)); }; m.customProgramCacheKey = () => "crisp" + by; return m; }; // keeps fine edges when a picture is shown small
  const paintSign = (g, w) => {
    const h = markH * px, x = w / 2, top = markTop + h + 74; g.clearRect(0, 0, w, 1024); g.save();
    const shade = (cy, rx, ry, a) => { g.save(); g.translate(x, cy); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgb(10 4 2 / ${a})`); q.addColorStop(.55, `rgb(10 4 2 / ${a * .7})`); q.addColorStop(1, "rgb(10 4 2 / 0)"); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    shade(markTop + h * .52, 900, 380, .78); shade(top + 95, 1010, 215, .74); // a soft shadow on the slats, so the copper stands off the warm wood
    g.shadowColor = "#ff7a2b"; g.shadowBlur = 60; drawMark(g, x, markTop, h, "#ff9a55"); g.shadowBlur = 20; drawMark(g, x, markTop, h, "#ff9a55"); g.shadowBlur = 0; drawCircuit(g, art, x, markTop, h, 2);
    g.shadowColor = "rgb(8 3 1 / .9)"; g.shadowBlur = 16; g.shadowOffsetY = 7; drawName(g, x, top, 1420); g.shadowColor = "#ff7a2b"; g.shadowBlur = 12; g.shadowOffsetY = 0; const cap = drawName(g, x, top, 1420);
    g.shadowColor = "rgb(8 3 1 / .9)"; g.shadowBlur = 10; drawTag(g, x, top + cap + 50, 1290, "#efd9c0"); g.restore();
  }, sign = canvasTexture(2048, 1024, paintSign);
  add(new THREE.PlaneGeometry(2048 / px, signH), crisp(new THREE.MeshBasicMaterial({ map: sign, transparent: true, toneMapped: false, depthWrite: false })), 0, signY, -1.132, scene, false).renderOrder = 2;
  const outline = (pts, S) => new S(pts.map(([x, y]) => new THREE.Vector2(x, -y))), solid = new THREE.ExtrudeGeometry(MARK.pieces.map((p) => { const s = outline(p.outline, THREE.Shape); s.holes = p.holes.map((q) => outline(q, THREE.Path)); return s; }), { depth: 58, bevelEnabled: false, curveSegments: 1 });
  const size = markH / MARK.h, topY = signY + signH / 2 - markTop / px; solid.translate(-MARK.w / 2, 0, 0); solid.scale(size, size, size);
  add(solid, [std("#c98a5f", .36, .55, { emissive: "#c06a35", emissiveIntensity: .4 }), std("#7a3f20", .4, .8, { emissive: "#8a3a12", emissiveIntensity: .5 })], 0, topY, -1.128);
  if (art.symbol) { // its face: the same copper picture the footer shows
    const face = new THREE.Texture(art.symbol); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 8; face.needsUpdate = true;
    add(new THREE.PlaneGeometry(PICTURE.w * markH, PICTURE.h * markH), crisp(new THREE.MeshBasicMaterial({ map: face, color: new THREE.Color().setScalar(1.18), transparent: true, toneMapped: false, depthWrite: false })), PICTURE.x * markH, topY - (PICTURE.top + PICTURE.h / 2) * markH, -1.128 + 58 * size + .001, scene, false).renderOrder = 3;
  }

  const pane = add(new THREE.PlaneGeometry(2.5, 1.55), sky.material, -3.285, 1.62, 1.1, scene, false); pane.rotation.y = Math.PI / 2; pane.visible = false; // only for clicks
  const glass = new THREE.BufferGeometry(); glass.setAttribute("position", new THREE.Float32BufferAttribute([-1.25, -.775, 0, 3.75, -.775, 0, -1.25, 2.325, 0], 3)); // one triangle, trimmed in the shader, so no seam can show across the view
  const view = add(glass, sky.material, -3.285, 1.62, 1.1, scene, false); view.rotation.y = Math.PI / 2; view.onBeforeRender = sky.before; view.renderOrder = -2; scene.add(sky.plane.group);

  /* Monitor */
  const { y: sy, z: sz, h: sh } = SCREEN, monitor = new THREE.Group(); scene.add(monitor);
  box(screenW + .02, sh + .02, .022, mat.black, 0, sy, sz - .0125, monitor, .006);
  monitor.add(makeBack(THREE, { RoundedBox: RoundedBoxGeometry, screenW, screen: SCREEN, max: head.max, shaded, LOOK, brass: mat.brass, glow: mat.glow, symbol: solid })); // made to be looked at from behind
  box(.05, .003, .003, mat.brass, 0, sy - sh / 2 - .005, sz - .0012, monitor);
  const screen = add(new THREE.PlaneGeometry(screenW, sh), new THREE.MeshBasicMaterial({ color: 0, opacity: 0, transparent: true, blending: THREE.NoBlending, fog: false }), 0, sy, sz, monitor);
  screen.renderOrder = 1;
  const rim = halo(screenW * 1.75, sh * 2.1, 0, sy, sz - .09, "#8fb7b4", .2);

  /* Bulb */
  const top = .7575; const bulb = add(new THREE.SphereGeometry(.026, 24, 16), new THREE.MeshBasicMaterial({ color: "#ffe9c8", toneMapped: false }), -.632, 1.232, -.045);
  const desk = makeLamp(THREE, { lite }); scene.add(desk.group); bulb.geometry.dispose(); bulb.geometry = desk.bulb; bulb.rotation.z = desk.tilt;
  const bulbHalo = halo(.62, .62, -.63, top + .455, 0, "#ff9a4d", .3);

  /* Server lights */
  const rack = new THREE.Group(); rack.position.set(2.42, 0, -.75); scene.add(rack);
  const leds = new THREE.InstancedMesh(new THREE.CircleGeometry(.0042, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), 15 * 9), glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(.034, .034), new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 15 * 9), base = [];
  for (let u = 0; u < 15; u++) for (let l = 0; l < 9; l++) { const i = u * 9 + l, x = l < 6 ? -.235 + l * .02 : .13 + (l - 6) * .03, y = .19 + u * .116 + (l % 2 ? .014 : -.014); leds.setMatrixAt(i, m4.makeTranslation(x, y, .3632)); glow.setMatrixAt(i, m4.makeTranslation(x, y, .3642)); base[i] = new THREE.Color(rnd() < .1 ? "#ff8a3d" : rnd() < .4 ? "#35d6d0" : "#2fd98a"); leds.setColorAt(i, base[i]); glow.setColorAt(i, base[i]); }
  rack.add(leds, glow); halo(1.2, 2.2, 2.42, 1, -.34, "#1fbf9a", .07);

  /* Steam */
  const steam = [0, 1, 2].map((i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob, color: "#cfc6b8", transparent: true, opacity: 0, depthWrite: false })); s.userData.o = i / 3; scene.add(s); return s; });


  /* Lamps that only add shine; the light itself is already stored */
  const shine = (c, i, d, x, y, z) => { const p = new THREE.PointLight(c, i, d, 2); p.position.set(x, y, z); scene.add(p); return p; };
  const bulbShine = shine("#ffab66", 1.1, 3, -.632, 1.2, -.045); shine("#e8e6ff", 5, 9, .6, 3.6, 2.6);

  const papers = [], outdoors = new THREE.DirectionalLight("#ffffff", 0); outdoors.position.set(-3.2, 2.1, 1.6); outdoors.target.position.set(-.1, .8, .2); scene.add(outdoors, outdoors.target); // for the robot and other live things
  const paintDay = () => { const [r, g, b] = sky.light, m = Math.max(r, g, b); outdoors.color.setRGB(r / m, g / m, b / m); outdoors.intensity = .62 * m * sky.strength * (m > 1 ? .5 : 1 - .5 * m); const p = Math.min(.68, .42 + .08 * m * sky.strength); for (const q of papers) q.color.setScalar(p); };

  /* The browser builds its drawing programs in the background, so nothing has to wait for them in the middle of a movement. mirror: the kind used for reflections */
  const probe = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }), anyCamera = new THREE.PerspectiveCamera();
  const warm = async (renderer, mirror = false) => {
    const target = renderer.getRenderTarget(), tone = renderer.toneMapping, fog = scene.fog; if (mirror) { renderer.setRenderTarget(probe); renderer.toneMapping = THREE.NoToneMapping; scene.fog = null; }
    renderer.compile(scene, anyCamera); if (mirror) { renderer.setRenderTarget(target); renderer.toneMapping = tone; scene.fog = fog; }
    const all = [...renderer.info.programs]; for (let i = 0; i < 100 && !all.every((p) => p.isReady?.() ?? true); i++) await new Promise((r) => setTimeout(r, 40));
  };
  let still = async () => {}; // waits while the camera is on the move: set by the page
  const gentle = () => new Promise((r) => setTimeout(r, 50)); // small steps may go on during a movement, one at a time
  /* What shiny things reflect: this room, seen from above the desk */
  const reflections = (renderer, lit = true, without = []) => {
    const lamps = new THREE.Group(), card = (c, i, w, h, x, y, z, rx, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide, toneMapped: false })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); lamps.add(m); };
    card("#ffb67c", 20, 3.3, .05, 0, 2.62, -1.08, 0); if (lit) card("#ffcf9f", 24, .1, .1, -.62, 1.2, 0, 0); card("#c9d2e6", 1.5, 3.8, 2.6, .6, 4.1, 2.6, Math.PI / 2); { const [r, g, b] = sky.light, m = Math.max(r, g, b); card(new THREE.Color(.62 + (r / m - .62) * sky.strength, .71 + (g / m - .71) * sky.strength, .91 + (b / m - .91) * sky.strength), 1.6 + 2.4 * m * sky.strength, 2.4, 1.5, -3.2, 1.62, 1.1, 0, Math.PI / 2); } card("#2fd9ae", .8, .5, 1.7, 2.42, 1, -.3, 0); card("#ffb67c", 9, .86, .03, -2.42, 1.25, -.98, 0); card("#b8c4c8", .5, screenW, sh, 0, sy, sz + .01, 0);
    scene.add(lamps); const hidden = [screen, rim, bulbHalo, room.root, ...without].filter((o) => o.visible); hidden.forEach((o) => { o.visible = false; }); const fog = scene.fog; scene.fog = null; scene.position.set(-.1, -1.25, -.75); scene.updateMatrixWorld(true);
    const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(scene, .01, .05, 30).texture; g.dispose(); scene.position.set(0, 0, 0); scene.remove(lamps); scene.fog = fog; hidden.forEach((o) => { o.visible = true; }); scene.updateMatrixWorld(true); if (lit) scene.environment = t; return t;
  };

  /* The other half of the room. It is fetched once the first half is on screen, so the arrival finds the plants, the sofa and the pictures in place. Walls and ceiling that would stand in the way are left out until the camera is inside. */
  const root = new THREE.Group(), leaf = new THREE.Group(), HINGE = [.51, 0, 4.2225]; root.visible = false; scene.add(root); leaf.position.set(...HINGE); root.add(leaf);
  const frames = []; let pause = 4;
  let mist = null, ajar = 0, wide = 0, hands = null, spill = null;
  const live = (geo, m, x, y, z, ry = 0, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); root.add(o); return o; }, plain = (more) => new THREE.MeshBasicMaterial({ toneMapped: false, ...more });
  /* The vase on the cabinet was stored with too few pieces for a close look: a smooth one goes over it, lit by the light stored for the old one */
  const mend = (old) => {
    const g = new THREE.LatheGeometry(new THREE.SplineCurve([[.052, 0], [.077, .03], [.09, .09], [.073, .16], [.038, .2], [.0345, .235], [.042, .252], [.0385, .252], [.029, .236], [.03, .205]].map((q) => new THREE.Vector2(...q))).getPoints(30), 40), at = g.attributes.position, o = old.geometry.attributes, near = [], C = [3.05, .64, .15];
    { const P = o.position, sx = old.scale.x, sy2 = old.scale.y, sz2 = old.scale.z, ox = old.position.x - C[0], oy = old.position.y - C[1], oz = old.position.z - C[2]; for (let i = 0; i < P.count; i++) { const x = P.getX(i) * sx + ox, y = P.getY(i) * sy2 + oy, z = P.getZ(i) * sz2 + oz; if (x * x + z * z < .01 && y > -.01 && y < .27) near.push(i, x, y, z); } }
    const step = 4 * Math.max(1, Math.round(near.length / 4 / 60)), names = ["aLight", "aDark", "aDir", "aTint"].filter((n) => o[n]), sum = {}; if (!near.length) return; for (const n of names) sum[n] = new o[n].array.constructor(at.count * o[n].itemSize);
    const A = at.array, weigh = new Float64Array(near.length / step + 2), add4 = names.map((n) => [sum[n], o[n].array, o[n].itemSize]);
    for (let i = 0; i < at.count; i++) { let all = 0; const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2]; for (let k = 0, m = 0; k < near.length; k += step, m++) { const a = near[k + 1] - x, b = near[k + 2] - y, c = near[k + 3] - z, d = a * a + b * b + c * c, w = 1 / (d * d + 1e-8); weigh[m] = w; all += w; }
      for (let q = 0; q < add4.length; q++) { const to = add4[q][0], src = add4[q][1], z2 = add4[q][2]; for (let e = 0; e < z2; e++) { let t = 0; for (let k = 0, m = 0; k < near.length; k += step, m++) t += weigh[m] * src[near[k] * z2 + e]; to[i * z2 + e] = Math.round(t / all); } } }
    for (const n in sum) g.setAttribute(n, new THREE.BufferAttribute(sum[n], o[n].itemSize, o[n].normalized)); const m = new THREE.Mesh(g, old.material); m.position.set(...C); root.add(m);
  };
  /* For the view from above, every piece is put in order: the room itself, then what hangs on the right wall, on the front wall and on the ceiling, so those can be left out */
  const parts = [], extras = [[], []]; let seen = "", frontWall = null, paperShade = null, shadeGlow = null;
  const sorted = (from, at, p) => {
    const bins = [[], [], []], [x0, y0, z0] = p.lo, [sx, sy1, sz1] = p.size, k = at.length === 0 ? 0 : 1 / 65535;
    for (let i = 0; i < from.length; i += 3) { let x = 9, y = 9, z = 9; for (let c = 0; c < 3; c++) { const v = from[i + c] * 4; x = Math.min(x, x0 + at[v] * k * sx); y = Math.min(y, y0 + at[v + 1] * k * sy1); z = Math.min(z, z0 + at[v + 2] * k * sz1); } const to = bins[y > 2.6 || z > 4.02 ? 2 : x > 3.2 ? 1 : 0]; to.push(from[i], from[i + 1], from[i + 2]); }
    const index = new from.constructor(from.length); let n = 0; for (const q of bins) { index.set(q, n); n += q.length; } return { index, all: n, right: bins[0].length + bins[1].length, base: bins[0].length };
  };
  const openUp = (how) => { // "" everything, "right" without ceiling and front wall, "base" also without the right wall
    if (how === seen) return; seen = how; for (const [g, c] of parts) g.setDrawRange(0, c[how || "all"]); leaf.visible = !how; if (frontWall) frontWall.visible = !how; if (paperShade) paperShade.material.color.set(how ? "#8a5632" : "#ffffff"); if (shadeGlow) shadeGlow.visible = !!how;
    if (!extras[0].length) for (const o of root.children) { if (o === leaf || o === room.door || parts.some(([g]) => g === o.geometry)) continue; if (o.position.y > 2.6 || o.position.z > 4.02 || o === spill) extras[0].push(o); else if (o.position.x > 3.2) extras[1].push(o); }
    for (const o of extras[0]) o.visible = !how; for (const o of extras[1]) if (o.userData.back === undefined) o.visible = how !== "base" && (o.renderOrder !== 1 || frames[o.userData.frame]?.fade > 0);
  };
  const room = { root, ready: false, door: null, open(v) { wide = v; }, get ajar() { return ajar; },
    see(camera) { const p = camera.position, inside = room.ready && (room.above || p.z < 4.16 && p.y < 2.86 && p.x < 3.26); if (inside !== root.visible) root.visible = inside; if (room.ready) openUp(room.above && !(p.z < 4.16 && p.y < 2.6 && p.x < 3.26) ? p.x > 3.2 ? "base" : "right" : ""); if (whole.on.ok) whole.mix.value = inside ? 1 : 0; },
    async load(settled, renderer) {
      if (!zips) return; // the oldest browsers keep the open room
      const [h, b, ...t] = await Promise.all([fetch(new URL("rest.json?v=132", HERE)).then((r) => r.json()), early.then(unzip), ...["light-front", "light-right", "light-ceiling", "day-front", "day-right", "day-ceiling", "whole-floor", "whole-dark-floor", "whole-day-floor"].map((n) => picture(n, { repeat: false }))]);
      const quick = !!room.above, rest = quick ? () => new Promise((r) => setTimeout(r, 0)) : gentle; await settled; await rest(); const wall = stuff.back.material; for (const x of t) { renderer.initTexture(x); await rest(); }
      for (const p of h.parts) {
        const g = new THREE.BufferGeometry(), c = p.count, attr = (n, T, at, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(from(T, at, c * k, k, b), k, norm));
        attr("position", Uint16Array, p.pos, 4, true); attr("normal", Int8Array, p.nor, 4, true); attr("uv", Int16Array, p.uv, 2, false); attr("aLight", Uint8Array, p.light, 4, true); attr("aDir", Uint8Array, p.dir, 4, true); attr("aTint", Uint8Array, p.col, 4, true);
        const on = g.attributes.aLight.array, both = on.slice(); for (let i = 0, v = 0; i < c; i++) { v = v + b[p.day + i] & 255; both[i * 4 + 3] = v; } g.setAttribute("aDark", new THREE.BufferAttribute(both, 4, true)); // the desk lamp barely reaches this half
        const order = from(p.wide ? Uint32Array : Uint16Array, p.idx, p.tris, 1, b), cuts = p.zone === "door" ? null : sorted(order, g.attributes.position.array, p); g.setIndex(new THREE.BufferAttribute(cuts ? cuts.index : order, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(.5, .5, .5), 1);
        const door = p.zone === "door", m = new THREE.Mesh(g, stuff["m:" + p.mat]); m.position.set(...p.lo.map((v, k) => v - (door ? HINGE[k] : 0))); m.scale.set(...p.size); if (cuts) parts.push([g, cuts]); if (p.mat === "shade") paperShade = m; (door ? leaf : root).add(m); if (p.mat === "ceramic") mend(m); await rest();
      }
      h.planes.forEach((p, i) => { pic["light-" + p.name] = t[i]; (dayPic[p.name] ||= {}).value = t[i + 3]; const m = flat(p, { ...LOOK.plaster, ...(p.name === "ceiling" ? { color: "#5a5654" } : {}) }, 0, null, p.name === "front" ? [.4227, .5773, 0, .7655] : null, root); m.material.normalMap.dispose(); m.material.normalMap = wall.normalMap; if (p.name === "front") frontWall = m; });
      whole.on.value = t[6]; whole.off.value = t[7]; whole.day.value = t[8]; whole.on.ok = true;
      /* Lamps that glow */
      live(new THREE.PlaneGeometry(2.6, 1.46), plain({ color: "#efe9e2" }), .3, 2.884, 2, 0, Math.PI / 2); for (const [x, z] of [[-2.3, 3.72], [0, 3.72], [2.2, 3.72], [2.86, 1.62], [2.86, 2.98]]) { live(new THREE.CircleGeometry(.05, 28), plain({ color: "#ffe2b8" }), x, 2.877, z, 0, Math.PI / 2); }
      const glow = (w, hh, x, y, z, ry, a, c = "#ff9a4d") => live(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map: blob, color: c, transparent: true, opacity: a, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), x, y, z, ry);
      live(new THREE.SphereGeometry(.034, 20, 14), plain({ color: "#ffe9c8" }), 2.92, 1.5, 3.8); glow(1.1, 1.1, 2.86, 1.48, 3.62, Math.PI * 1.15, .3); live(new THREE.CylinderGeometry(.134, .199, .298, 64, 1, true), plain({ color: "#d98a4c", transparent: true, opacity: .5, side: THREE.FrontSide, depthWrite: false }), 2.92, 1.49, 3.8);
      /* What is behind the door: a warm corridor */
      const hall = canvasTexture(256, 256, (g) => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, "#ffd9a0"); q.addColorStop(.45, "#f0a765"); q.addColorStop(1, "#7a3f1c"); g.fillStyle = q; g.fillRect(0, 0, 256, 256); });
      live(new THREE.PlaneGeometry(3.6, 2.9), plain({ map: hall }), -.4, 1.3, 5.3, Math.PI); live(new THREE.PlaneGeometry(2.4, 1.1), plain({ color: "#3a1f10" }), -.2, .004, 4.78, 0, -Math.PI / 2);
      spill = live(new THREE.PlaneGeometry(1.5, 2), new THREE.MeshBasicMaterial({ map: blob, color: "#ff9d50", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), -.35, .012, 3.6, 0, -Math.PI / 2);
      /* Sign over the door */
      const exit = canvasTexture(512, 192, (g, w, hh) => { g.fillStyle = "#120c08"; g.fillRect(0, 0, w, hh); g.font = '700 118px "Space Grotesk", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffb27a"; g.shadowColor = "#ff7a2b"; g.shadowBlur = 34; g.fillText("EXIT", w / 2, hh / 2 + 6); g.fillText("EXIT", w / 2, hh / 2 + 6); });
      const lid = new THREE.Mesh(new RoundedBoxGeometry(.4, .16, .045, 3, .006), mat.black); lid.position.set(0, 2.45, 4.176); root.add(lid); live(new THREE.PlaneGeometry(.38, .1425), plain({ map: exit }), 0, 2.45, 4.1525, Math.PI); glow(.95, .55, 0, 2.45, 4.14, Math.PI, .16);
      /* Pictures: painted here, in ink and copper */
      const paper = (w, hh, draw) => { const m = plain({ map: canvasTexture(w, hh, (g) => { const q = g.createLinearGradient(0, 0, w, hh); q.addColorStop(0, "#efe5d3"); q.addColorStop(1, "#e2d4bb"); g.fillStyle = q; g.fillRect(0, 0, w, hh); g.lineCap = g.lineJoin = "round"; draw(g, w, hh); }) }); papers.push(m); return m; };
      const night = plain({ map: canvasTexture(1024, 1320, (g, w, hh) => { g.fillStyle = "#100e10"; g.fillRect(0, 0, w, hh); const q = g.createRadialGradient(w / 2, 500, 20, w / 2, 500, 620); q.addColorStop(0, "rgb(240 128 60 / .34)"); q.addColorStop(1, "rgb(240 128 60 / 0)"); g.fillStyle = q; g.fillRect(0, 0, w, hh); drawCircuit(g, art, w / 2, 330, 330, 2); drawSymbol(g, art, w / 2, 330, 330); const cap = drawName(g, w / 2, 800, 700); drawTag(g, w / 2, 800 + cap + 44, 700, "#d8cbb4"); }) }); papers.push(night);
      live(new THREE.PlaneGeometry(.9, 1.16), night, -2.3, 1.62, 4.172, Math.PI);
      mist = makeMist(THREE, { calm: matchMedia("(prefers-reduced-motion: reduce)").matches }); root.add(mist.group); // the diffuser on the window ledge
      /* Three frames that keep you going: one of them changes every few seconds. Our own words, no borrowed quotes. */
      await document.fonts?.load('700 80px "Space Grotesk"').catch(() => {});
      const inks = [["#efe5d3", "#2b1a10", "#d9692a"], ["#17110e", "#f3e9d8", "#f0803c"], ["#c9602a", "#fff4e4", "#2b1409"], ["#24483d", "#f1ead8", "#f0a765"]], write = (g, text, [ground, ink, mark]) => {
        const w = 520, hh = 700, words = text.split(" "); g.fillStyle = ground; g.fillRect(0, 0, w, hh); g.fillStyle = ink; g.textAlign = "left"; g.textBaseline = "alphabetic"; let size = 116, rows; const breaks = () => { rows = [""]; for (const q of words) { const t = (rows.at(-1) + " " + q).trim(); if (g.measureText(t).width <= w - 92 || !rows.at(-1)) rows[rows.length - 1] = t; else rows.push(q); } return rows.length * size * 1.04 > 470 || rows.some((r) => g.measureText(r).width > w - 92); };
        do { size -= 4; g.font = `700 ${size}px "Space Grotesk", sans-serif`; } while (breaks() && size > 40); rows.forEach((r, k) => g.fillText(r, 46, 60 + size * (.82 + k * 1.04))); g.fillStyle = mark; g.fillRect(46, hh - 82, 86, 12); };
      let turnOf = 0, used = 0; const order = [...TALK.keys()].sort(() => Math.random() - .5), upNext = () => TALK[order[used++ % order.length]];
      for (let i = 0; i < 3; i++) { const sheets = [0, 1].map((k) => { const c = document.createElement("canvas"); c.width = 520; c.height = 700; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const m = plain({ map, }); papers.push(m); const o = live(new THREE.PlaneGeometry(.52, .7), m, 3.272 - k * .0015, 1.78, 1.6 + i * .7, -Math.PI / 2); o.userData.frame = i; if (k) { o.renderOrder = 1; o.visible = false; } return { m, o, map, g: c.getContext("2d") }; });
        const f = { sheets, look: i, fade: 0, text: "", change(still) { if (f.fade) return; f.text = upNext(); f.look = (f.look + 1 + (i === 1)) % inks.length; write(sheets[1].g, f.text, inks[f.look]); sheets[1].map.needsUpdate = true; f.fade = still ? 1 : 1e-4; } }; f.text = upNext(); write(sheets[0].g, f.text, inks[i]); sheets[0].map.needsUpdate = true; frames.push(f); }
      /* Seen from outside on the way in, the floor lamp's shade glows softly. The pictures stay on their walls and are only seen from inside the room. */
      const warmth = canvasTexture(8, 256, (g) => { const q = g.createLinearGradient(0, 0, 0, 256); for (const [k, c] of [[0, "#6f3d20"], [.3, "#a8673a"], [.72, "#e0a062"], [.94, "#f3c48c"], [1, "#8a5230"]]) q.addColorStop(k, c); g.fillStyle = q; g.fillRect(0, 0, 8, 256); }); shadeGlow = new THREE.Mesh(new THREE.CylinderGeometry(.139, .204, .3, 64, 1, true), plain({ map: warmth })); shadeGlow.position.set(2.92, 1.49, 3.8); shadeGlow.visible = false; root.add(shadeGlow);
      room.pictures = root.children.filter((o) => o.userData.frame === +o.userData.frame);
      room.turnPage = (i, still) => { frames[i].change(still); pause = 7; }; room.next = (still) => { frames[turnOf++ % 3].change(still); };
      /* The clock shows the visitor's own time */
      const dial = paper(512, 512, (g, w) => { g.fillStyle = "#f0e7d6"; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * Math.PI / 30); g.fillStyle = i % 5 ? "#8b7862" : "#2b1a10"; g.fillRect(i % 5 ? -1.5 : -5, -236, i % 5 ? 3 : 10, i % 5 ? 12 : 34); g.restore(); } g.fillStyle = "#d9692a"; g.font = '700 26px "Space Grotesk", sans-serif'; g.textAlign = "center"; g.fillText("HARTPLUG", 0, 92); });
      live(new THREE.CircleGeometry(.214, 64), dial, 2.2, 1.95, 4.164, Math.PI); hands = [[.0085, .115, "#1c120b", 0], [.006, .165, "#1c120b", .002], [.0025, .185, "#d9692a", .004]].map(([w, l, c, z]) => { const s = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(w, l, .002).translate(0, l * .38, 0), plain({ color: c })); s.add(m); s.position.set(2.2, 1.95, 4.158 - z); s.rotation.y = Math.PI; root.add(s); return s; });
      live(new THREE.CircleGeometry(.011, 24), plain({ color: "#b98a58" }), 2.2, 1.95, 4.15, Math.PI);
      room.door = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.5)); room.door.position.set(0, 1.25, 4.1); room.door.rotation.y = Math.PI; room.door.visible = false; root.add(room.door); room.door.updateWorldMatrix(true, false); // only for the pointer
      await warm(renderer); await rest(); room.ready = true; paintDay();
    },
    tick(t, dt, still) { if (!root.visible) return; mist?.tick(t, sky.light); ajar += (wide - ajar) * (still ? 1 : Math.min(1, dt * 3.2)); leaf.rotation.y = ajar * .42;
      if (room.next) { pause -= dt; if (pause < 0) { pause = 4; room.next(still); } for (const f of frames) if (f.fade) { f.fade = Math.min(1, f.fade + (still ? 1 : dt / .9)); const [a, b] = f.sheets; const k = Math.max(.002, f.fade * f.fade * (3 - 2 * f.fade)); b.o.visible = true; b.o.scale.y = k; b.o.position.y = 1.78 + .35 * (1 - k); b.map.repeat.y = k; b.map.offset.y = 1 - k; if (f.fade === 1) { a.g.drawImage(b.g.canvas, 0, 0); a.map.needsUpdate = true; b.o.visible = false; f.fade = 0; } } } if (spill) spill.material.opacity = ajar * .3; if (hands) { const d = new Date(), h = sky.fixed === undefined ? d.getHours() + d.getMinutes() / 60 : sky.hour, m = h % 1 * 60, s = d.getSeconds() + (still ? 0 : d.getMilliseconds() / 1000); hands[0].rotation.z = -h / 12 * Math.PI * 2; hands[1].rotation.z = -(m + (sky.fixed === undefined ? s / 60 : 0)) / 60 * Math.PI * 2; hands[2].rotation.z = -Math.floor(s) / 60 * Math.PI * 2; } },
  };

  /* Switching the lamp */
  const bright = new THREE.Color("#ffe9c8"), unlit = new THREE.Color("#4a4036"), mirrors = {}; let since = 9;
  const level = (v) => { if (v === uLamp.value) return; uLamp.value = v; bulb.material.color.lerpColors(unlit, bright, v); bulbHalo.material.opacity = .3 * v; bulbShine.intensity = 1.1 * v; desk.light(v); const m = v > .4 ? mirrors.on : mirrors.off; if (m && scene.environment !== m) scene.environment = m; };
  const lamp = { on: true, ready: false,
    flip(instant) { if (!lamp.ready) return false; lamp.on = !lamp.on; since = 0; if (instant) level(lamp.on ? 1 : 0); return true; },
    async prepare(renderer, without) { // fetched once the visitor is already in the room, so it never delays Start
      if (!zips) return; // the oldest browsers keep the lamp lit
      const [b, ...t] = await Promise.all([load("room-lamp.gz?v=89").then(unzip), ...["dark-floor", "dark-back", "dark-left", "dark-desk", "bare-desk", "bare-dark-desk"].map((n) => picture(n, { repeat: false }))]);
      let at = 0; for (const g of darkSides) { const n = g.aLight.count, on = g.aLight.array, off = g.aDark.array; for (let c = 0; c < 3; c++, at += n) for (let i = 0; i < n; i++) off[i * 4 + c] = on[i * 4 + c] - b[at + i]; g.aDark.needsUpdate = true; } // stored as how much darker each point gets
      for (const x of t) { renderer.initTexture(x); await new Promise((r) => setTimeout(r, 30)); } ["floor", "back", "left", "desk"].forEach((n, i) => { dark[n].value = t[i]; }); bare.on.value = t[4]; bare.off.value = t[5];
      const rest = () => new Promise((r) => setTimeout(r, 120)); await sky.loaded; while (sky.loading && sky.strength < 1) await rest(); await warm(renderer, true); await still(); mirrors.on = reflections(renderer, true, without); await rest(); await still(); uLamp.value = 0; mirrors.off = reflections(renderer, false, without); uLamp.value = 1; lamp.ready = true;
    } };
  sky.load = () => (sky.loaded = (async () => { // begins as soon as the start screen is ready
    if (!zips) return; const [b, ...t] = await Promise.all([load("room-day.gz?v=92").then(unzip), ...["floor", "back", "left2", "desk"].map((n) => picture("day-" + n, { repeat: false }))]);
    let at = 0; for (const g of darkSides) { const n = g.aLight.count, a = g.aDark.array; let v = 0; for (let i = 0; i < n; i++) { v = v + b[at + i] & 255; a[i * 4 + 3] = v; } at += n; g.aDark.needsUpdate = true; }
    ["floor", "back", "left", "desk"].forEach((n, i) => { (dayPic[n] ||= {}).value = t[i]; }); sky.loading = true;
  })().catch((e) => console.warn("The room keeps its evening light:", e)));
  /* the city outside, for a computer or a phone; made ready off to the side so nothing stutters */
  sky.dress = async (renderer) => { const small = lite || renderer.capabilities.maxTextureSize < 4096;
    const get = async (n) => { const r = await fetch(new URL(`room/city-${n}${small ? "-s" : ""}.webp?v=127`, import.meta.url)); if (!r.ok) throw new Error("no city"); const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: "premultiply", imageOrientation: "flipY", colorSpaceConversion: "none" }), x = new THREE.Texture(b); x.flipY = false; x.anisotropy = 2; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.needsUpdate = true; renderer.initTexture(x); b.close?.(); return x; };
    await sky.city(async (n) => { const a = await get(n); sky.rest.then(() => get("round-" + n)).then((b) => { a.mate = b; }).catch(() => {}); return a; }); /* the city further round follows once everything else is in place */ try { const [{ makeTraffic }, map, deep] = await Promise.all([import("./traffic.js?v=127"), get("road"), get("deep").catch(() => null)]); sky.live(makeTraffic(THREE, sky.u, { small }), map, deep); } catch (e) { console.warn("The roads stay quiet:", e); } };
  sky.rest = new Promise((r) => { sky.further = r; });
  sky.settle = () => { sky.fade(1); paintDay(); };
  const clockTick = () => { if (sky.fixed === undefined) { const d = new Date(); sky.set(d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600, d); } paintDay(); };
  sky.at = (h) => { sky.fixed = h; if (h === undefined) clockTick(); else { sky.set(h); paintDay(); } }; clockTick(); let looked = 0; sky.moved = paintDay; // the northern lights and the fireworks reach into the room
  const gone = (mug, books, note) => uGone.value.set(mug, books, note).multiplyScalar(lamp.ready ? 1 : 0);

  let blink = 0, was = 0;
  const animate = (t, seen, still) => {
    sky.tick(t, seen, still); room.tick(t, Math.min(.1, t - was), still); if (t - looked > 20) { looked = t; clockTick(); } if (sky.loading && sky.strength < 1) { sky.fade(Math.min(1, sky.strength + Math.min(.05, t - was) * .7)); paintDay(); }
    since += Math.min(.1, t - was); was = t; if (since < 1) level(lamp.on ? since < .07 ? .55 : since < .15 ? .12 : Math.min(1, .12 + (since - .15) * 5) : Math.max(0, 1 - since * 9)); // a small flicker as it comes on
    if (t - blink > .14) { blink = t; for (let n = 0; n < 12; n++) { const i = Math.floor(Math.random() * base.length); tint.copy(base[i]).multiplyScalar(Math.random() < .4 ? .15 : 1); leds.setColorAt(i, tint); glow.setColorAt(i, tint); } leds.instanceColor.needsUpdate = glow.instanceColor.needsUpdate = true; }
    for (const s of steam) { const k = (t * .16 + s.userData.o) % 1; s.position.set(.5 + Math.sin(k * 5 + s.userData.o * 9) * .014, top + .1 + k * .2, -.02); s.scale.setScalar(.035 + k * .08); s.material.opacity = Math.sin(k * Math.PI) * .11; }
  };
  const behind = new THREE.Vector3(), face = (camera) => { bulbHalo.quaternion.copy(camera.quaternion); camera.getWorldDirection(behind); bulbHalo.position.set(-.625, 1.225, -.03).addScaledVector(behind, .15); }; // the glow sits behind the shade
  const repaint = () => { paintSign(sign.image.getContext("2d"), 2048); sign.needsUpdate = true; }; // for a font that arrives late
  const finish = async (renderer) => {
    const put = (key) => Promise.all([...new Set(slots.filter((s) => s.key === key).map((s) => s.name))].map((name) => surface(renderer, name, slots.filter((s) => s.name === name))));
    const sided = Promise.all([zips && load("room-rest.gz?v=78").then(unzip).then((b) => { let at = 0; for (const [a, n] of sides) { a.array.set(from(Uint8Array, at, n, 4, b)); a.needsUpdate = true; at += n; } }), ...["floor", "back", "left", "desk"].map(async (n) => { const t = await picture("dir-" + n, { repeat: false }); (towards[n] ||= {}).value = t; })]).catch(() => {}); // which way the light comes from: only shows once the surfaces have their grain
    await put("map"); await sided; await put("normalMap");
  };
  const surface = async (renderer, name, mine) => {
    try {
      const t = await picture(name, { colour: mine[0].key === "map", repeat: name !== "rug" }); await t.image.decode?.(); await gentle();
      for (const s of mine) { const next = scaled(t, s.size), old = s.m[s.key]; await gentle(); renderer.initTexture(next); s.m[s.key] = next; old.dispose(); }
    } catch { /* that surface simply stays as it is */ }
  };
  return { warm, set still(f) { still = f; }, sky, pane, room, lamp, gone, repaint, finish, scene, screen, monitor, rim, animate, face, reflections };
}
