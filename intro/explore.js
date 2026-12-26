/* Walking round the office. A free camera that turns about whatever you are looking at, comes closer, steps back and moves about.
   Its only limits are real ones: the walls, the floor, the ceiling and the furniture. The arrival, the robot's tours and the way in stay with intro.js. */
export function makeRig(T, { lite, calm, screenW, screen }) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2, near = (a) => a - TAU * Math.round(a / TAU), soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, RAD = Math.PI / 180;
  const LO = V(-3.08, .14, -1.02), HI = V(3.12, 2.72, 3.98), MID = V(0, screen.y, screen.z), LOWP = -1.42, HIGHP = 1.42;
  /* what stands in the room: [x0, y0, z0, x1, y1, z1], with a hand's width kept clear all round */
  /* the rack is counted right into its corner: nobody can stand behind it or on it */
  const w = screenW / 2, THINGS = [[-1.17, .7, -.48, 1.17, .78, .48], [-1.07, .1, -.42, -.45, .7, .42], [-1.05, .3, -.4, 1.05, .7, -.36], [-w, .9, -.21, w, 1.5, -.11], [.9, 0, .74, 1.46, 1.2, 1.3], [2.08, 0, -1.2, 3.3, 2.9, -.38], [2.36, 0, 1.34, 3.3, .86, 3.26], [1.71, 0, 2.03, 2.25, .5, 2.57], [2.84, 0, -.1, 3.3, .92, .94], [-2.85, 0, -.85, -2.25, 1.15, -.25], [-3.12, 0, 3.02, -2.56, 2.1, 3.58], [2.72, 0, 3.6, 3.12, 1.66, 4], [-2.9, 1.24, -1.2, -1.94, 2.05, -.95]], GAP = .11;
  const goal = { t: V(), yaw: 0, pitch: 0, r: 2, wide: 1 }, now = { t: V(), yaw: 0, pitch: 0, r: 2 }, fwd = V(), side = V(), up = V(), p = V(), q = V(), push = V(), pushing = V(), pose = { at: V(), yaw: 0, pitch: 0, fov: 35 };
  let on = false, base = 35, baseTo = null, flight = null, slim = false, first = true, speed = 0, spin = 0;
  const aimOf = (yaw, pitch, out) => out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const inRoom = (v, e = 0) => v.set(clamp(v.x, LO.x - e, HI.x + e), clamp(v.y, LO.y - e, HI.y + e), clamp(v.z, LO.z - e, HI.z + e));
  const clear = (v, out, GAP = .11) => { out.set(0, 0, 0); for (const b of THINGS) { const x = v.x + out.x, y = v.y + out.y, z = v.z + out.z, a = [x - b[0] + GAP, b[3] + GAP - x, y - b[1] + GAP, b[4] + GAP - y, z - b[2] + GAP, b[5] + GAP - z]; if (Math.min(...a) <= 0) continue;
      const free = [x - a[0] > LO.x, x + a[1] < HI.x, b[1] > .5, y + a[3] < HI.y, z - a[4] > LO.z, z + a[5] < HI.z]; let best = -1; for (let i = 0; i < 6; i++) if (free[i] && (best < 0 || a[i] < a[best])) best = i; if (best >= 0) out.setComponent(best >> 1, out.getComponent(best >> 1) + (best & 1 ? a[best] : -a[best])); } return out; };
  /* how far back the camera can go before it meets a wall */
  const reach = (t, back) => { let r = 9; for (const k of ["x", "y", "z"]) { if (back[k] > 1e-5) r = Math.min(r, (HI[k] - t[k]) / back[k]); else if (back[k] < -1e-5) r = Math.min(r, (LO[k] - t[k]) / back[k]); } return Math.max(.02, r); };
  const roomy = () => slim ? 64 : 50, most = () => slim ? 92 : 74;
  const work = (s, out, smooth) => { // where the camera is, for a point looked at, two angles and a distance
    aimOf(s.yaw, s.pitch, fwd); const room = reach(s.t, side.copy(fwd).negate()), r = Math.min(s.r, room); out.at.copy(s.t).addScaledVector(fwd, -r);
    clear(out.at, pushing); if (smooth === undefined) push.copy(pushing); else push.lerp(pushing, smooth); out.at.add(push); if (smooth !== undefined) out.at.add(clear(out.at, pushing, .035)); inRoom(out.at);
    const by = clamp(s.r / r, 1, 6), was = Math.tan(base * RAD / 2); out.fov = Math.max(base, Math.min(most(), 2 * Math.atan(was * (1 + (by - 1) * soft(.5, 1.1, s.r))) / RAD)); out.yaw = s.yaw; out.pitch = s.pitch; return out; };
  const wanted = () => baseTo ?? 35 + (roomy() - 35) * soft(.35, 1.7, goal.t.distanceTo(MID));
  const read = (cam, look, out) => { q.subVectors(look, cam.position).normalize(); out.at.copy(cam.position); out.yaw = Math.atan2(-q.x, -q.z); out.pitch = Math.asin(clamp(q.y, -1, 1)); out.fov = cam.fov; return out; };
  const settle = () => { now.t.copy(goal.t); now.yaw = goal.yaw; now.pitch = goal.pitch; now.r = goal.r; push.set(0, 0, 0); };
  const PLACES = {
    seat: () => ({ at: V(0, 1.32, slim ? Math.min(2.7, screen.z + screenW * .55 / (Math.tan(23 * RAD) * slim)) : 1.12), to: V(0, 1.15, -.13), fov: 46 }),
    behind: () => slim ? { at: V(.62, 1.86, -1), to: V(-.72, 1.3, .3), fov: 82 } : { at: V(.86, 1.84, -1), to: V(-.5, 1.36, .12), fov: 66 },
    door: () => ({ at: V(-.2, 1.55, slim ? .75 : 1), to: V(-.1, 1.3, 4.2), fov: slim ? 72 : 56 }),
    room: () => slim ? { at: V(2.95, 2.45, 3.4), to: V(-.75, .7, .25), fov: 92 } : { at: V(2.98, 2.42, 3.5), to: V(-.75, .75, .35), fov: 74 },
    window: () => ({ at: V(-1.92, 1.32, 1.36), to: V(-3.24, 1.14, slim ? 2.02 : 1.86), fov: slim ? 58 : 46 }),
    lounge: () => ({ at: V(-.35, 1.5, 1.15), to: V(2.75, .85, slim ? 2.3 : 2.05), fov: slim ? 74 : 54 }),
  };
  const fly = (to, done, cam, look) => {
    spin = 0;
    const from = read(cam, look, { at: V() }), end = to(), a0 = Math.atan2(from.at.x - MID.x, from.at.z - MID.z), a1 = Math.atan2(end.at.x - MID.x, end.at.z - MID.z); let da = near(a1 - a0), dy = near(end.yaw - from.yaw); if (Math.abs(da) > 2.9 && da > 0) da -= TAU; // round by the window side, where there is room
    if (Math.abs(da) > .8 && da * dy < 0 && Math.abs(dy + TAU * Math.sign(da)) < 5) dy += TAU * Math.sign(da);
    flight = { to, done, from, a0, da, dy, t: 0, long: calm ? .001 : clamp(.85 + .32 * Math.abs(da) + .12 * from.at.distanceTo(end.at) + .14 * Math.abs(dy), .9, 2.4) }; push.set(0, 0, 0); on = true;
  };
  const along = (dt, cam, look) => {
    const f = flight; f.t = Math.min(1, f.t + dt / f.long); const k = f.t * f.t * f.t * (f.t * (6 * f.t - 15) + 10), end = f.to(), a1 = Math.atan2(end.at.x - MID.x, end.at.z - MID.z), a = f.a0 + (f.da + near(a1 - f.a0 - f.da)) * k, r0 = Math.hypot(f.from.at.x - MID.x, f.from.at.z - MID.z), r1 = Math.hypot(end.at.x - MID.x, end.at.z - MID.z), r = r0 + (r1 - r0) * k;
    p.set(MID.x + Math.sin(a) * r, f.from.at.y + (end.at.y - f.from.at.y) * k, MID.z + Math.cos(a) * r); inRoom(p, .03); const free = Math.sin(k * Math.PI); clear(p, pushing).multiplyScalar(Math.min(1, free * 2.5)); push.lerp(pushing, 1 - Math.exp(-dt * 9)); p.addScaledVector(push, Math.min(1, free * 4)); inRoom(p, .03); if (f.t === 1) p.copy(end.at);
    const yaw = f.from.yaw + (f.dy + near(end.yaw - f.from.yaw - f.dy)) * k, pitch = f.from.pitch + (end.pitch - f.from.pitch) * k; aimOf(yaw, pitch, fwd); put(cam, look, p, fwd, f.from.fov + (end.fov - f.from.fov) * k); speed = f.t < 1 ? 1 : 0; if (f.t === 1) { flight = null; f.done(); }
  };
  const put = (cam, look, at, dir, fov) => { cam.position.copy(at); look.copy(at).addScaledVector(dir, 2); if (Math.abs(cam.fov - fov) > .001) { cam.fov = fov; cam.updateProjectionMatrix(); } };
  const rig = {
    get on() { return on; }, get flying() { return !!flight; }, get leaving() { return !!flight?.home; }, get moving() { return on && (!!flight || speed > .004); }, get yaw() { return now.yaw; }, goal, now, PLACES,
    size(aspect) { slim = aspect < 1 ? aspect : false; },
    /* take over from wherever the camera is, without a jump. r: how far away the thing is that it turns about */
    take(cam, look, r) { if (on && !flight) return; const f = read(cam, look, { at: V() }); flight = null; aimOf(f.yaw, f.pitch, fwd); goal.r = r; goal.yaw = f.yaw; goal.pitch = clamp(f.pitch, LOWP, HIGHP); goal.t.copy(f.at).addScaledVector(fwd, r); base = f.fov; baseTo = null; settle(); clear(f.at, push); push.set(0, 0, 0); on = true; first = false; },
    turn(dx, dy) { // far things you walk round; standing close, you look about
      spin = 0; goal.yaw += dx; const round = goal.r > .9, next = clamp(goal.pitch + dy * (round ? -1 : 1), LOWP, HIGHP);
      if (round && next > .42 && next > goal.pitch) { // low enough: from here the camera stays where it is and looks up, instead of sinking under the desk
        aimOf(goal.yaw, goal.pitch, fwd); p.copy(goal.t).addScaledVector(fwd, -Math.min(goal.r, reach(goal.t, side.copy(fwd).negate()))); goal.pitch = next; aimOf(goal.yaw, next, fwd); goal.r = Math.max(.95, Math.min(goal.r, reach(p, fwd))); goal.t.copy(p).addScaledVector(fwd, goal.r); return; }
      goal.pitch = next; },
    /* let go while still dragging: the view glides on a little and comes to rest */
    glide(v) { if (on && !flight && !calm) spin = clamp(v, -2.6, 2.6); }, stop() { spin = 0; },
    pan(dx, dy) { spin = 0; const s = 2 * Math.tan(base * RAD / 2) * clamp(Math.min(goal.r, 3), .8, 3); aimOf(goal.yaw, goal.pitch, fwd); side.set(Math.cos(goal.yaw), 0, -Math.sin(goal.yaw)); up.crossVectors(side, fwd); goal.t.addScaledVector(side, -dx * s).addScaledVector(up, dy * s); inRoom(goal.t, .2); baseTo = null; },
    walk(ahead, right, rise) { spin = 0; aimOf(goal.yaw, 0, fwd); goal.t.addScaledVector(fwd, ahead); goal.t.x += Math.cos(goal.yaw) * right; goal.t.z -= Math.sin(goal.yaw) * right; goal.t.y += rise; inRoom(goal.t, .2); baseTo = null; },
    zoom(k) { aimOf(goal.yaw, goal.pitch, fwd); const least = .4, far = reach(goal.t, side.copy(fwd).negate()); let r = Math.min(goal.r, far * 1.9) * k; if (r < least) { goal.t.addScaledVector(fwd, clamp(least - r, 0, .1) + .05); inRoom(goal.t, .1); r = least; baseTo = null; } goal.r = Math.min(r, 5, Math.max(1, far * 1.9)); },
    place(name, cam, look) { const e = PLACES[name](), d = V().subVectors(e.to, e.at), r = d.length(); d.divideScalar(r); const end = { at: e.at, fov: e.fov, yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y) }, turnAt = { seat: r, behind: 1.12, window: 1.3 }[name] || .5; if (!on) first = false; fly(() => end, () => { goal.yaw = end.yaw; goal.pitch = end.pitch; goal.r = turnAt; goal.t.copy(end.at).addScaledVector(d, turnAt); base = baseTo = end.fov; settle(); }, cam, look); },
    leave(cam, look, home) { if (!on || flight?.home) return; fly(home, () => { on = false; }, cam, look); flight.home = true; },
    drop() { on = false; flight = null; spin = 0; },
    apply(dt, cam, look) {
      if (!on) return; if (flight) { along(dt, cam, look); return; }
      if (spin) { goal.yaw += spin * dt; spin *= Math.exp(-dt * 4.2); if (Math.abs(spin) < .02) spin = 0; }
      const k = calm ? 1 : 1 - Math.exp(-dt * 11), x = goal.yaw - now.yaw, y = goal.pitch - now.pitch; speed = Math.abs(x) + Math.abs(y) + goal.t.distanceTo(now.t) + Math.abs(goal.r - now.r);
      now.yaw += x * k; now.pitch += y * k; now.r += (goal.r - now.r) * k; now.t.lerp(goal.t, k); base += (wanted() - base) * (1 - Math.exp(-dt * 2.2)) * (speed > .003 ? 1 : .0); work(now, pose, calm ? undefined : 1 - Math.exp(-dt * 8)); put(cam, look, pose.at, aimOf(now.yaw, now.pitch, fwd), pose.fov);
    },
  };
  return rig;
}
