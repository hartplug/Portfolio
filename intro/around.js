/* Looking round the office. One drag turns the view; there is nothing else to learn and nowhere to get lost.
   The camera always stands across the room from whatever it faces, looking slightly down, so the chair, the rug and the whole wall are in the picture.
   It never walks off, never goes behind the furniture and never needs a reset. The arrival, the robot's trips and the way in stay with intro.js. */
export function makeRig(T, { calm }) {
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), near = (a) => a - TAU * Math.round(a / TAU), ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
  const SPOT = new T.Vector3(0, 1.7, 1.85), UP = .4, DOWN = -.65, REST = -.27; // over the middle of the rug, at eye height
  const back = (d) => d.set(-d.x * (d.x > 0 ? 1.85 : 1.5), 0, -d.z * (d.z < 0 ? 1.5 : 1.25)); // how far to stand back: from the sofa, the window, the desk and the door
  const from = { at: new T.Vector3(), yaw: 0, pitch: 0, fov: 35 }, goal = { yaw: 0, pitch: REST, zoom: 1 }, now = { yaw: 0, pitch: REST, zoom: 1 }, v = { yaw: 0, pitch: 0, zoom: 0 }, at = new T.Vector3(), dir = new T.Vector3();
  let gain = 1.25, on = false, home = null, k = 1, long = 1.3, soft = 14, spin = 0, ox = 0, oy = 0, wide = 56, speed = 0;
  const aim = (yaw, pitch) => dir.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const spring = (key, w, dt) => { const d = now[key] - goal[key], t = (v[key] + w * d) * dt, e = Math.exp(-w * dt); v[key] = (v[key] - w * t) * e; now[key] = goal[key] + (d + t) * e; }; // starts and stops softly, never swings past
  const read = (cam, look) => { dir.subVectors(look, cam.position).normalize(); from.at.copy(cam.position); from.yaw = Math.atan2(-dir.x, -dir.z); from.pitch = Math.asin(clamp(dir.y, -1, 1)); from.fov = cam.fov; };
  return {
    get on() { return on; }, get flying() { return on && k < 1; }, get leaving() { return on && !!home; }, get moving() { return on && (k < 1 || speed > .02); }, get yaw() { return now.yaw; },
    size(aspect) { gain = aspect < 1 ? 2.4 : 1.25; wide = 78 - 14 * clamp((aspect - .6) / .8, 0, 1); }, // tall screens see a little wider
    /* step into the middle of the room, from wherever the camera is */
    take(cam, look) { if (on && !home) return; read(cam, look); home = null; k = 0; long = calm ? .001 : 1.3; goal.yaw = now.yaw = from.yaw; goal.pitch = now.pitch = REST; goal.zoom = now.zoom = 1; v.yaw = v.pitch = v.zoom = spin = 0; soft = 14; on = true; },
    turn(dx, dy) { spin = 0; soft = 14; goal.yaw += dx; goal.pitch = clamp(goal.pitch + dy, DOWN, UP); },
    step(way) { spin = 0; soft = 4.6; const q = Math.PI / 2; goal.yaw = (Math.round(goal.yaw / q) + way) * q; goal.pitch = REST; goal.zoom = 1; }, // one wall at a time
    face(yaw) { spin = 0; soft = 4.6; goal.yaw = now.yaw + near(yaw - now.yaw); goal.pitch = REST; if (calm) now.yaw = goal.yaw; },
    lead(yaw) { soft = 9; goal.yaw = yaw; goal.pitch = REST; goal.zoom = 1; }, // the slow turn
    lean(x, y) { ox = x; oy = y; }, // the slow movement while nobody touches anything
    glide(s) { if (on && !calm) spin = clamp(s, -1.6, 1.6); }, stop() { spin = 0; if (soft < 14) { goal.yaw = now.yaw; soft = 14; } },
    zoom(by) { goal.zoom = clamp(goal.zoom * by, .6, 1); },
    get perPixel() { return gain * wide * now.zoom * Math.PI / 180; }, // how far one screen height of dragging turns the view
    leave(cam, look, pose) { if (!on || home) return; read(cam, look); home = pose; k = 0; long = calm ? .001 : 1.15; spin = 0; },
    drop() { on = false; home = null; spin = 0; },
    apply(dt, cam, look) {
      if (!on) return; if (k < 1) k = Math.min(1, k + dt / long); const e = ease(k);
      let yaw, pitch, fov;
      if (home) { const h = home(); at.lerpVectors(from.at, h.at, e); yaw = from.yaw + near(h.yaw - from.yaw) * e; pitch = from.pitch + (h.pitch - from.pitch) * e; fov = from.fov + (h.fov - from.fov) * e; if (k === 1) { on = false; home = null; } speed = 0; }
      else {
        if (spin) { goal.yaw += spin * dt; spin *= Math.exp(-dt * 3.4); if (Math.abs(spin) < .02) spin = 0; }
        if (calm) Object.assign(now, goal); else { spring("yaw", soft, dt); spring("pitch", soft, dt); spring("zoom", 9, dt); } speed = Math.abs(v.yaw) + Math.abs(v.pitch) + Math.abs(v.zoom);
        yaw = now.yaw + ox * e; pitch = from.pitch + (now.pitch + oy - from.pitch) * e; fov = from.fov + (wide * now.zoom - from.fov) * e;
        aim(yaw, 0); back(dir).add(SPOT); at.lerpVectors(from.at, dir, e);
      }
      cam.position.copy(at); look.copy(aim(yaw, pitch)).multiplyScalar(2).add(at); cam.fov = fov;
    },
  };
}
