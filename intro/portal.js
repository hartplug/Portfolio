/* Two rings of sparks the robot steps through. Each ring is a real window: it shows the place where the other one stands, as it is right now, and nothing else: never a ring inside a ring. */
export function makePortals(T, scene, { touch = false } = {}) {
  const clamp = (v) => Math.min(1, Math.max(0, v)), soft = (t) => t * t * (3 - 2 * t), SIDE = 1.6, COUNT = touch ? 70 : 130;
  const ringShader = {
    vertexShader: "varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
      varying vec2 p; uniform float uTime, uDraw, uOpen, uHave; uniform sampler2D uView;
      float hash(vec2 q){ return fract(sin(dot(q, vec2(41.3, 289.1))) * 43758.5453); }
      void main(){
        float r = length(p), a = atan(p.y, p.x), turn = fract(.25 - a / 6.2831853), R = mix(.42, 1., uOpen), q = r - R;
        float drawn = uDraw >= 1. ? 1. : smoothstep(uDraw, uDraw - .04, turn), head = uDraw < 1. ? smoothstep(.09, 0., abs(turn - uDraw + .015)) : 0.;
        vec3 col = vec3(0.); float cover = 0.;
        if (uOpen > .001) { // what can be seen through it, clear and still, like a window; only the last bit by the sparks shimmers in the heat
          float in1 = smoothstep(.0, -.035, q), k = smoothstep(.8, 1., r / R);
          vec2 s = p * (1. + k * k * .012 * sin(a * 9. + uTime * 6.)); vec3 far = mix(vec3(.05, .025, .012), texture2D(uView, clamp(.5 + s * .48, .002, .998)).rgb, uHave);
          far *= 1. - .35 * k; far += vec3(1., .42, .1) * k * k * .28; cover = in1 * smoothstep(0., .25, uOpen); col = far * cover;
        }
        float fire = 0.; for (int i = 0; i < 4; i++) { float f = float(i), wave = .016 * sin(a * (4. + f * 3.) - uTime * (5. + f * 2.3)) + .011 * sin(a * (11. + f * 5.) + uTime * (8. - f)); fire += .0065 / (abs(q - wave) + .0055); }
        float flecks = .55 + .75 * hash(vec2(floor(a * 26. - uTime * 22.), floor(uTime * 14.)));
        float sheet = 0.; for (int i = 0; i < 2; i++) { float f = float(i), n = 74. + f * 45., b = (a + max(q, 0.) * 1.5) / 6.2831853 * n + uTime * (9. + f * 5.), c = floor(b), h = hash(vec2(mod(c, n * 4.), f)), len = .06 + .42 * h * h; sheet += smoothstep(.5, .1, abs(fract(b) - .5)) * smoothstep(len, 0., q) * smoothstep(-.03, .0, q) * h; }
        float edge = smoothstep(1.58, 1.2, r), glow = .1 * exp(-abs(q) * 9.);
        vec3 hot = mix(vec3(1., .36, .05), vec3(1., .86, .52), clamp(fire * .3, 0., 1.));
        col += (hot * fire * .52 * flecks + vec3(1., .5, .13) * (sheet * .75 + glow)) * drawn * edge + vec3(1., .9, .65) * head * exp(-abs(q) * 26.) * 1.4;
        gl_FragColor = vec4(col, cover); if (max(col.r, cover) < .004) discard;
      }`,
  };
  const sparkShader = { // thrown off along the ring, then they fall and skid over whatever it stands on
    vertexShader: `
      attribute vec3 seed; uniform float uTime, uPower, uSize, uR, uDraw; varying float glow; float hash(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        float t = uTime * (.7 + seed.y * .8) + seed.x * 7., n = floor(t), l = fract(t), a = hash(n * 1.7 + seed.x * 91.), turn = 1.5708 - a * 6.2831853, v = .35 + hash(n + seed.z * 57.) * 1.15;
        vec2 c = vec2(cos(turn), sin(turn)), along = vec2(c.y, -c.x); vec3 q = vec3(c * uR + (along * .85 + c * .4) * v * l * .75, (seed.z - .5) * .5 * l); q.y -= l * l * .85; q.y = max(q.y, -.985);
        glow = (1. - l) * (1. - l) * step(seed.y, uPower) * (a < uDraw ? 1. : 0.); vec4 e = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * e; gl_PointSize = glow > .004 ? max(1.5, uSize * (.006 + .008 * seed.z) * (.5 + .5 * glow) / -e.z) : 0.;
      }`,
    fragmentShader: "varying float glow; void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = smoothstep(1., .0, d) * min(1., glow * 2.2); if (k < .01) discard; gl_FragColor = vec4(mix(vec3(1., .4, .08), vec3(1., .9, .6), glow * k) * k, 0.); }",
  };
  const add = { transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false };
  const glowPic = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const q = c.getContext("2d"), g = q.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, "rgb(255 140 50 / .9)"); g.addColorStop(.4, "rgb(255 110 30 / .32)"); g.addColorStop(1, "rgb(255 90 20 / 0)"); q.fillStyle = g; q.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const make = () => {
    const group = new T.Group(), time = { value: 0 }, draw = { value: 0 }; group.visible = false; scene.add(group);
    const disc = new T.Mesh(new T.PlaneGeometry(SIDE * 2, SIDE * 2), new T.ShaderMaterial({ ...ringShader, ...add, side: T.DoubleSide, uniforms: { uTime: time, uDraw: draw, uOpen: { value: 0 }, uHave: { value: 0 }, uView: { value: null } } })); disc.renderOrder = 6; group.add(disc);
    const g = new T.BufferGeometry(), seeds = new Float32Array(COUNT * 3).map(() => Math.random()); g.setAttribute("position", new T.BufferAttribute(new Float32Array(COUNT * 3), 3)); g.setAttribute("seed", new T.BufferAttribute(seeds, 3));
    const sparks = new T.Points(g, new T.ShaderMaterial({ ...sparkShader, ...add, uniforms: { uTime: time, uDraw: draw, uPower: { value: 0 }, uR: { value: .42 }, uSize: { value: 900 } } })); sparks.frustumCulled = false; sparks.renderOrder = 7; group.add(sparks);
    const pool = new T.Mesh(new T.PlaneGeometry(3, 1.7), new T.MeshBasicMaterial({ map: glowPic, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, opacity: 0 })); pool.rotation.x = -Math.PI / 2; pool.position.set(0, -.97, .2); pool.renderOrder = 2; group.add(pool);
    const hit = new T.Mesh(new T.CircleGeometry(1, 24), new T.MeshBasicMaterial()); hit.visible = false; group.add(hit);
    const cam = new T.PerspectiveCamera(36, 1, .05, 30);
    return { group, disc, sparks, pool, hit, cam, time, draw, picture: null, wide: 0, drawTo: 0, openTo: 0, open: 0, on: false, age: 9 };
  };
  const rings = [make(), make()], corner = new T.Vector2(), full = new T.Vector2(), buffer = new T.Vector2(), at = new T.Vector3(); let clock = 0, warm = 0, turnOf = 0;
  const inView = (v, camera) => { at.copy(v).project(camera); return at.z < 1 && Math.abs(at.x) < 1.15 && Math.abs(at.y) < 1.2; };
  /* Looking in from the side shows more of the other side, as through any window: the far eye moves with the visitor */
  const from = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  const lean = (r, other, camera) => {
    from.copy(camera.position); r.group.worldToLocal(from); const far = Math.hypot(from.x, from.y, from.z) || 1, x = Math.max(-.5, Math.min(.5, from.x / far * Math.sign(from.z || 1))), y = Math.max(-.3, Math.min(.3, from.y / far)), c = other.cam;
    c.position.set(...other.eye); at.set(...other.look); side.subVectors(at, c.position); const reach = side.length(); side.normalize().cross(up).normalize(); c.position.addScaledVector(side, x * reach * .42); c.position.y += y * reach * .25; c.lookAt(at); c.updateMatrixWorld();
  };
  return {
    rings, body: rings.map((r) => r.group), get on() { return rings.some((r) => r.on); },
    /* place = { ring: [x, y, z] of the middle, yaw, R, eye: [x, y, z], look: [x, y, z] }: eye and look are how the other ring sees this place */
    put(i, place) { const r = rings[i]; r.group.position.set(...place.ring); r.group.rotation.set(place.flat ? -Math.PI / 2 : 0, place.yaw, 0); r.pool.visible = !place.flat; r.group.scale.setScalar(place.R); r.cam.position.set(...place.eye); r.cam.lookAt(...place.look); r.cam.updateMatrixWorld(); r.eye = [...place.eye]; r.look = [...place.look]; r.on = true; r.used = false; r.drawTo = r.openTo = r.open = r.draw.value = 0; r.age = 9; r.disc.material.uniforms.uHave.value = 0; r.group.visible = true; r.group.updateMatrixWorld(true); },
    trace(i, k) { rings[i].drawTo = clamp(k); if (rings[i].draw.value < rings[i].drawTo) rings[i].draw.value = rings[i].drawTo; }, widen(i) { rings[i].draw.value = rings[i].drawTo = 1; rings[i].openTo = 1; }, close(i) { rings[i].openTo = 0; rings[i].drawTo = 0; }, off() { for (const r of rings) { r.on = r.group.visible = r.used = false; r.open = r.openTo = r.draw.value = r.drawTo = 0; } },
    pick(ray) { let best = null; rings.forEach((r, i) => { if (!r.on || r.open < .6) return; const h = ray.intersectObject(r.hit)[0]; if (h && (!best || h.distance < best.distance)) best = { kind: "ring" + i, distance: h.distance, point: h.point }; }); return best; },
    update(dt) {
      clock += dt; if (warm < 4 && ++warm) { for (const r of rings) if (!r.on) { r.group.visible = warm < 4; r.group.position.y = -5; } } // drawn once, unseen, so the first ring opens without a hitch
      for (const r of rings) {
        if (!r.on) continue; r.time.value = clock; r.age += dt; const step = dt / (r.openTo ? .55 : .45); r.open += Math.min(step, Math.max(-step, r.openTo - r.open));
        if (!r.openTo && r.open <= .02 && !r.drawTo && r.draw.value > 0) r.draw.value = Math.max(0, r.draw.value - dt / .3); const o = soft(r.open), u = r.sparks.material.uniforms; r.disc.material.uniforms.uOpen.value = o; u.uR.value = .42 + .58 * o; u.uPower.value = clamp(r.draw.value * (.55 + .45 * o)); r.pool.material.opacity = r.draw.value * (.3 + .3 * o) * (.85 + .15 * Math.sin(clock * 23));
        if (!r.drawTo && !r.openTo && r.open === 0 && r.draw.value === 0 && r.used) { r.on = r.group.visible = false; r.used = false; } else if (r.draw.value > 0) r.used = true;
      }
    },
    /* Called just before the room is drawn: looks at the far side first, in a corner of the same canvas, and keeps that as the ring's picture */
    refresh(renderer, camera, see) {
      if (!rings[0].on && !rings[1].on) return; renderer.getDrawingBufferSize(buffer); renderer.getSize(full); const ratio = renderer.getPixelRatio(), f = buffer.y / (2 * Math.tan(camera.fov * Math.PI / 360));
      for (const r of rings) r.sparks.material.uniforms.uSize.value = f * 1.2; turnOf ^= 1;
      for (const i of [turnOf, 1 - turnOf]) {
        const r = rings[i], other = rings[1 - i]; if (!r.on || !other.on || !(r.openTo || r.open > 0) || r.age < (touch ? .08 : .032) || r.picture && r.age < 5 && !inView(r.group.position, camera)) continue;
        const n = Math.min(touch ? 256 : 448, buffer.x, buffer.y) & ~1; if (r.wide !== n) { r.picture?.dispose(); r.picture = new T.FramebufferTexture(n, n); r.picture.minFilter = r.picture.magFilter = T.LinearFilter; r.wide = n; }
        r.age = 0; lean(r, other, camera); const shown = other.group.visible; r.group.visible = other.group.visible = false; const u = r.disc.material.uniforms; see(other.cam); renderer.setViewport(0, 0, n / ratio, n / ratio); renderer.setScissor(0, 0, n / ratio, n / ratio); renderer.setScissorTest(true); renderer.render(scene, other.cam); renderer.copyFramebufferToTexture(corner, r.picture); renderer.setScissorTest(false); renderer.setViewport(0, 0, full.x, full.y); renderer.setScissor(0, 0, full.x, full.y); see(camera); u.uView.value = r.picture; u.uHave.value = 1; r.group.visible = true; other.group.visible = shown; break; // one a frame
      }
    },
  };
}
