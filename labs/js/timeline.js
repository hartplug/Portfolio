/* Plays a list of steps { d seconds, on(), run(0..1), off() }. Pausing freezes the clock mid-step; cancelling runs nothing further. */
import { calm } from "./studio.js";
export class Timeline {
  constructor() { this.steps = []; this.i = -1; this.t = 0; this.state = "idle"; }
  play(steps, done) { this.steps = steps; this.i = 0; this.t = 0; this.done = done; this.state = "running"; this.steps[0].on?.(); }
  pause() { if (this.state === "running") this.state = "paused"; }
  resume() { if (this.state === "paused") this.state = "running"; }
  cancel() { if (this.state === "running" || this.state === "paused") { this.state = "idle"; this.steps = []; return true; } return false; }
  tick(dt) {
    if (this.state !== "running") return;
    const s = this.steps[this.i], d = calm.matches ? Math.max(.9, s.d * .6) : s.d; this.t += dt; const k = Math.min(1, this.t / d); s.run?.(calm.matches ? 1 : k);
    if (k < 1) return;
    s.off?.(); if (this.state !== "running") return; this.i++; this.t = 0;
    if (this.i >= this.steps.length) { this.state = "idle"; this.done?.(); } else this.steps[this.i].on?.();
  }
}
