/* The HARTPLUG office. Every shape, material and shadow is made by our own code (see office-build): nothing is downloaded from elsewhere.
   The light was worked out ahead of time by following rays around the room; this file loads that and puts it on screen. Units are metres. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "./vendor/RoundedBoxGeometry.js";
import { MARK, PICTURE, drawMark, drawCircuit, drawName, drawTag } from "./brand.js";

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
const picture = (name, { colour = false, repeat = true } = {}) => new Promise((done, fail) => new THREE.TextureLoader().load(new URL(name + ".webp" + V, HERE).href, (t) => { if (colour) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; done(t); }, undefined, () => fail(new Error(name + " did not load"))));
const PACKED = 456352; // size of room-first.gz, for the percentage on the start screen
const counted = async (r, progress) => { // the same as r.arrayBuffer(), but says how far it is
  if (!progress || !r.body?.getReader) return r.arrayBuffer();
  const bits = [], reader = r.body.getReader(); let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; bits.push(value); got += value.length; progress(Math.min(99, Math.floor(got / PACKED * 100))); }
  return new Blob(bits).arrayBuffer();
};
const unzip = async (b) => { const h = new Uint8Array(b, 0, 2); return new Uint8Array(h[0] === 31 && h[1] === 139 ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b); };
const load = async (name, progress) => { const r = await fetch(new URL(name, HERE)); if (!r.ok) throw new Error("the room did not load"); return counted(r, progress); };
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
  const light = (n) => /^(wood|floor|rug|leaf|plaster)/.test(n) ? n + "-s" : n, final = (n) => lite ? light(n) : n, slots = [];
  const evenly = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1), towards = {}; evenly.needsUpdate = true;
  const smooth = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); smooth.wrapS = smooth.wrapT = THREE.RepeatWrapping; smooth.needsUpdate = true;
  const scaled = (t, s) => { const c = t.clone(); c.repeat.set(1 / s[0], 1 / s[1]); return c; };
  const small = (n) => /^(wood|floor|rug)$/.test(n) ? n + "-t" : light(n), wanted = new Map(), want = (n, o) => { const k = small(n); if (!wanted.has(k)) wanted.set(k, picture(k, o)); return wanted.get(k); };
  const [head, bin] = await Promise.all([fetch(new URL("room.json" + V, HERE)).then((r) => r.json()), zips ? load("room-first.gz?v=78", progress).then(unzip) : load("room.bin" + V).then((b) => new Uint8Array(b)), ...Object.values(LOOK).map((l) => l.map && want(l.map, { colour: true })), want("rug", { colour: true, repeat: false }), ...["floor", "back", "left", "desk"].map((n) => want2("light-" + n))]);
  function want2(n) { wanted.set(n, picture(n, { repeat: false })); return wanted.get(n); }
  const pic = {}; for (const [k, p] of wanted) pic[k] = await p;

  /* The stored light replaces the usual guess at soft light. Live lamps only add their shine. */
  const shaded = (look, size, { plane = null, baked = true, still = 0 } = {}) => {
    const m = new THREE.MeshStandardMaterial({ color: look.color || "#ffffff", roughness: look.rough, metalness: look.metal || 0, envMapIntensity: look.env ?? 1, side: look.two ? THREE.DoubleSide : THREE.FrontSide });
    if (look.map) { m.map = scaled(pic[small(look.map)], size); if (final(look.map) !== small(look.map)) slots.push({ m, key: "map", name: final(look.map), size }); }
    if (look.normal) { m.normalMap = scaled(smooth, look.nsize || size); m.normalScale.setScalar(look.bump ?? 1); slots.push({ m, key: "normalMap", name: final(look.normal), size: look.nsize || size }); }
    m.defines = { ...m.defines, ...(plane ? { LIGHT_PICTURE: 1 } : baked ? { LIGHT_POINTS: 1 } : {}) };
    m.onBeforeCompile = (s) => {
      if (plane) { s.uniforms.uLight = { value: pic["light-" + plane] }; s.uniforms.uDir = towards[plane] ||= { value: evenly }; }
      s.uniforms.uStill = { value: still };
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
#ifdef LIGHT_POINTS
attribute vec4 aLight; attribute vec4 aDir; attribute vec4 aTint; varying vec3 vL; varying vec3 vD; varying vec3 vT;
#endif
#ifdef LIGHT_PICTURE
attribute vec2 aSpot; varying vec2 vSpot;
#endif`).replace("#include <begin_vertex>", `#include <begin_vertex>
#ifdef LIGHT_POINTS
vL = aLight.rgb * aLight.rgb * aLight.rgb; vD = aDir.rgb * 2. - 1.; vT = pow(aTint.rgb, vec3(2.2));
#endif
#ifdef LIGHT_PICTURE
vSpot = aSpot;
#endif`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
uniform float uStill;
#ifdef LIGHT_POINTS
varying vec3 vL; varying vec3 vD; varying vec3 vT;
#endif
#ifdef LIGHT_PICTURE
varying vec2 vSpot; uniform sampler2D uLight; uniform sampler2D uDir;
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
vec3 baked = vec3(uStill), toward = vec3(0.);
#ifdef LIGHT_POINTS
baked = vL * ${head.max.toFixed(1)}; toward = vD;
#endif
#ifdef LIGHT_PICTURE
{ vec3 q = texture2D(uLight, vSpot).rgb; baked = q * q * q * ${head.max.toFixed(1)}; toward = texture2D(uDir, vSpot).rgb * 2. - 1.; }
#endif
{ vec3 td = (viewMatrix * vec4(toward, 0.)).xyz; float flat0 = max(dot(nonPerturbedNormal, td), .3); baked *= clamp(1. + (dot(normal, td) - dot(nonPerturbedNormal, td)) / flat0 * .8, .4, 1.7); }
reflectedLight.directDiffuse = vec3(0.); irradiance = baked;
float open = smoothstep(-.15, 1.6, dot(baked, vec3(.2126, .7152, .0722))); reflectedLight.directSpecular *= open;

#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * mix(.12, 1., open);
#endif
`);
    };
    m.customProgramCacheKey = () => (plane ? "P" : baked ? "V" : "N") + (look.normal ? "n" : "") + (look.map ? "m" : "");
    return m;
  };

  /* The room's shapes */
  const packed = bin, sides = [];
  if (zips) for (const p of head.parts) for (let i = 0, n = p.count, r = p.light, g = r + n, b = g + n; i < n; i++) { packed[g + i] += packed[r + i]; packed[b + i] += packed[g + i]; } // green was stored as its step from red, blue as its step from green
  const from = (T, at, n, k = 1, packed = bin) => { // undo the packing: columns of small steps back into plain numbers
    const out = new T(n), rows = n / k, z = T.BYTES_PER_ELEMENT; let o = at; for (let c = 0; c < k; c++, o += rows * z) { let v = 0; for (let i = 0; i < rows; i++) { let d = packed[o + i]; if (z > 1) d |= packed[o + rows + i] << 8; if (z > 2) d |= packed[o + rows * 2 + i] << 16 | packed[o + rows * 3 + i] << 24; v = v + d | 0; out[i * k + c] = v; } } return out; };
  for (const p of head.parts) {
    const g = new THREE.BufferGeometry(), c = p.count, attr = (n, T, at, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(from(T, at, c * k, k), k, norm));
    attr("position", Uint16Array, p.pos, 4, true); attr("normal", Int8Array, p.nor, 4, true); attr("uv", Int16Array, p.uv, 2, false); attr("aLight", Uint8Array, p.light, 4, true); if (zips) { g.setAttribute("aDir", new THREE.BufferAttribute(new Uint8Array(c * 4).fill(128), 4, true)); sides.push([g.attributes.aDir, c * 4]); } else attr("aDir", Uint8Array, p.dir, 4, true); attr("aTint", Uint8Array, p.col, 4, true);
    g.setIndex(new THREE.BufferAttribute(from(p.wide ? Uint32Array : Uint16Array, p.idx, p.tris), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(.5, .5, .5), 1);
    const look = LOOK[p.mat], mesh = new THREE.Mesh(g, shaded(look, (look.size || [1, 1]).map((s) => s * 4000))); mesh.position.set(...p.lo); mesh.scale.set(...p.size); mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
    scene.add(mesh);
  }
  const flat = (p, look, y = 0, disc = null) => {
    const g = new THREE.BufferGeometry(), P = [], U = [], S = [], I = [], n = [p.u[1] * p.v[2] - p.u[2] * p.v[1], p.u[2] * p.v[0] - p.u[0] * p.v[2], p.u[0] * p.v[1] - p.u[1] * p.v[0]], l = Math.hypot(...n), pt = (a, b, uv) => { P.push(...p.o.map((o, k) => o + p.u[k] * a + p.v[k] * b + n[k] / l * y)); S.push(a, b); U.push(...uv); };
    if (disc) { const [cx, cz, r] = disc, one = (x, z) => pt((x - p.o[0]) / p.u[0], (z - p.o[2]) / p.v[2], [(x - cx) / r / 2 + .5, .5 - (z - cz) / r / 2]); one(cx, cz); for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2; one(cx + Math.cos(a) * r, cz + Math.sin(a) * r); } for (let i = 1; i <= 96; i++) I.push(0, i + 1, i); }
    else { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) pt(a, b, [a * p.uv[0], b * p.uv[1]]); I.push(0, 1, 2, 0, 2, 3); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setAttribute("aSpot", new THREE.Float32BufferAttribute(S, 2)); g.setAttribute("normal", new THREE.Float32BufferAttribute(P.map((_, i) => n[i % 3] / l), 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, shaded(look, look.size, { plane: p.name })); scene.add(m); return m;
  };
  for (const p of head.planes) flat(p, { ...LOOK[p.mat], ...(p.name === "desk" ? { color: p.tint } : {}) });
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
  const paintSign = (g, w) => {
    const h = markH * px, x = w / 2, top = markTop + h + 74; g.clearRect(0, 0, w, 1024); g.save();
    const shade = (cy, rx, ry, a) => { g.save(); g.translate(x, cy); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgb(10 4 2 / ${a})`); q.addColorStop(.55, `rgb(10 4 2 / ${a * .7})`); q.addColorStop(1, "rgb(10 4 2 / 0)"); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    shade(markTop + h * .52, 820, 340, .62); shade(top + 95, 960, 190, .55); // a soft shadow on the slats, so the copper stands off the warm wood
    g.shadowColor = "#ff7a2b"; g.shadowBlur = 60; drawMark(g, x, markTop, h, "#ff9a55"); g.shadowBlur = 20; drawMark(g, x, markTop, h, "#ff9a55"); g.shadowBlur = 0; drawCircuit(g, art, x, markTop, h, 2);
    g.shadowColor = "rgb(8 3 1 / .9)"; g.shadowBlur = 16; g.shadowOffsetY = 7; drawName(g, x, top, 1420); g.shadowColor = "#ff7a2b"; g.shadowBlur = 12; g.shadowOffsetY = 0; const cap = drawName(g, x, top, 1420);
    g.shadowColor = "rgb(8 3 1 / .9)"; g.shadowBlur = 10; drawTag(g, x, top + cap + 50, 1290, "#efd9c0"); g.restore();
  }, sign = canvasTexture(2048, 1024, paintSign);
  add(new THREE.PlaneGeometry(2048 / px, signH), new THREE.MeshBasicMaterial({ map: sign, transparent: true, toneMapped: false, depthWrite: false }), 0, signY, -1.132, scene, false).renderOrder = 2;
  const outline = (pts, S) => new S(pts.map(([x, y]) => new THREE.Vector2(x, -y))), solid = new THREE.ExtrudeGeometry(MARK.pieces.map((p) => { const s = outline(p.outline, THREE.Shape); s.holes = p.holes.map((q) => outline(q, THREE.Path)); return s; }), { depth: 58, bevelEnabled: false, curveSegments: 1 });
  const size = markH / MARK.h, topY = signY + signH / 2 - markTop / px; solid.translate(-MARK.w / 2, 0, 0); solid.scale(size, size, size);
  add(solid, [std("#c98a5f", .36, .55, { emissive: "#c06a35", emissiveIntensity: .4 }), std("#7a3f20", .4, .8, { emissive: "#8a3a12", emissiveIntensity: .5 })], 0, topY, -1.128);
  if (art.symbol) { // its face: the same copper picture the footer shows
    const face = new THREE.Texture(art.symbol); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 8; face.needsUpdate = true;
    add(new THREE.PlaneGeometry(PICTURE.w * markH, PICTURE.h * markH), new THREE.MeshBasicMaterial({ map: face, color: new THREE.Color().setScalar(1.18), transparent: true, toneMapped: false, depthWrite: false }), PICTURE.x * markH, topY - (PICTURE.top + PICTURE.h / 2) * markH, -1.128 + 58 * size + .001, scene, false).renderOrder = 3;
  }

  const city = canvasTexture(1024, 640, (g, w, h) => {
    const r = seeded(44), sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#070b16"); sky.addColorStop(.6, "#142235"); sky.addColorStop(1, "#4a3426"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(230,235,255,${r() * .6})`; g.fillRect(r() * w, r() * h * .5, 1.6, 1.6); }
    for (let layer = 0; layer < 3; layer++) for (let x = -20; x < w;) {
      const bw = 34 + r() * 70, bh = (.2 + r() * .34) * h * (1 - layer * .2), v = 26 - layer * 8;
      g.fillStyle = `rgb(${v},${v + 5},${v + 13})`; g.fillRect(x, h - bh, bw, bh);
      for (let wy = h - bh + 9; wy < h; wy += 13) for (let wx = x + 6; wx < x + bw - 7; wx += 11) if (r() < .27) { g.fillStyle = r() < .8 ? `rgba(255,${180 + r() * 50},120,${.35 + r() * .6})` : "rgba(130,220,225,.7)"; g.fillRect(wx, wy, 4, 6); }
      x += bw + r() * 14;
    }
  });
  const pane = add(new THREE.PlaneGeometry(2.5, 1.55), new THREE.MeshBasicMaterial({ map: city, color: "#d8d8d8" }), -3.285, 1.62, 1.1); pane.rotation.y = Math.PI / 2;

  /* Monitor */
  const { y: sy, z: sz, h: sh } = SCREEN, monitor = new THREE.Group(); scene.add(monitor);
  box(screenW + .02, sh + .02, .022, mat.black, 0, sy, sz - .0125, monitor, .006);
  box(screenW * .55, sh * .55, .05, mat.black, 0, sy, sz - .045, monitor, .02);
  box(.05, .003, .003, mat.brass, 0, sy - sh / 2 - .005, sz - .0012, monitor);
  const screen = add(new THREE.PlaneGeometry(screenW, sh), new THREE.MeshBasicMaterial({ color: 0, opacity: 0, transparent: true, blending: THREE.NoBlending, fog: false }), 0, sy, sz, monitor);
  screen.renderOrder = 1;
  const rim = halo(screenW * 1.75, sh * 2.1, 0, sy, sz - .09, "#8fb7b4", .2);

  /* Bulb */
  const top = .7575; add(new THREE.SphereGeometry(.026, 24, 16), new THREE.MeshBasicMaterial({ color: "#ffe9c8", toneMapped: false }), -.632, 1.232, -.045);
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
  shine("#ffab66", 1.1, 3, -.632, 1.2, -.045); shine("#e8e6ff", 5, 9, .6, 3.6, 2.6);

  /* What shiny things reflect: this room, seen from above the desk */
  const reflections = (renderer) => {
    const lamps = new THREE.Group(), card = (c, i, w, h, x, y, z, rx, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide, toneMapped: false })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); lamps.add(m); };
    card("#ffb67c", 20, 3.3, .05, 0, 2.62, -1.08, 0); card("#ffcf9f", 24, .1, .1, -.62, 1.2, 0, 0); card("#c9d2e6", 1.5, 3.8, 2.6, .6, 4.1, 2.6, Math.PI / 2); card("#9db6e8", 1.6, 2.4, 1.5, -3.2, 1.62, 1.1, 0, Math.PI / 2); card("#2fd9ae", .8, .5, 1.7, 2.42, 1, -.3, 0); card("#ffb67c", 9, .86, .03, -2.42, 1.25, -.98, 0); card("#b8c4c8", .5, screenW, sh, 0, sy, sz + .01, 0);
    scene.add(lamps); const hidden = [screen, rim, bulbHalo].filter((o) => o.visible); hidden.forEach((o) => { o.visible = false; }); const fog = scene.fog; scene.fog = null; scene.position.set(-.1, -1.25, -.75); scene.updateMatrixWorld(true);
    const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(scene, .01, .05, 30).texture; g.dispose(); scene.position.set(0, 0, 0); scene.remove(lamps); scene.fog = fog; hidden.forEach((o) => { o.visible = true; }); scene.updateMatrixWorld(true); scene.environment = t;
  };

  let blink = 0;
  const animate = (t) => {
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
      const t = await picture(name, { colour: mine[0].key === "map", repeat: name !== "rug" }); await t.image.decode?.();
      for (const s of mine) { const next = scaled(t, s.size), old = s.m[s.key]; renderer.initTexture(next); s.m[s.key] = next; old.dispose(); }
    } catch { /* that surface simply stays as it is */ }
  };
  return { repaint, finish, scene, screen, monitor, rim, animate, face, reflections };
}
