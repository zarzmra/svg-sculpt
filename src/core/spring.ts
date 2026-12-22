export interface SpringOptions {
  stiffness?: number; // k, N/m            (default 170)
  damping?: number;   // c, N·s/m          (default 26)
  mass?: number;      // m, kg             (default 1)
  from?: number;      // start value       (default 0)
  to?: number;        // target value      (default 1)
  velocity?: number;  // initial velocity  (default 0)
  restDelta?: number; // settle threshold  (default 0.001)
  maxDuration?: number; // seconds cap     (default 10)
}
export interface SpringFrame { t: number; value: number; velocity: number }
export interface SpringPath {
  frames: SpringFrame[];
  duration: number;          // seconds until settled
  cssLinear: string;         // CSS linear() easing, normalized 0..1
  valueAt: (t: number) => number;
}

/** Damped harmonic oscillator m·x'' = -k·(x - to) - c·x', integrated
 *  with classic Runge–Kutta (RK4) at a fixed 240 Hz step. */
export function simulateSpring(opts: SpringOptions = {}): SpringFrame[] {
  const k = opts.stiffness ?? 170, c = opts.damping ?? 26, m = opts.mass ?? 1;
  const to = opts.to ?? 1, rest = opts.restDelta ?? 0.001;
  const maxT = opts.maxDuration ?? 10;
  if (k <= 0 || m <= 0 || c < 0) throw new Error("svg-sculpt: stiffness/mass must be > 0, damping >= 0");
  const dt = 1 / 240;
  let x = opts.from ?? 0, v = opts.velocity ?? 0, t = 0;
  const acc = (px: number, pv: number) => (-k * (px - to) - c * pv) / m;
  const frames: SpringFrame[] = [{ t, value: x, velocity: v }];
  while (t < maxT) {
    const k1x = v, k1v = acc(x, v);
    const k2x = v + (dt / 2) * k1v, k2v = acc(x + (dt / 2) * k1x, v + (dt / 2) * k1v);
    const k3x = v + (dt / 2) * k2v, k3v = acc(x + (dt / 2) * k2x, v + (dt / 2) * k2v);
    const k4x = v + dt * k3v, k4v = acc(x + dt * k3x, v + dt * k3v);
    x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    v += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    t += dt;
    frames.push({ t, value: x, velocity: v });
    if (Math.abs(x - to) < rest && Math.abs(v) < rest) break;
  }
  frames.push({ t, value: to, velocity: 0 });
  return frames;
}

/** Precompute a spring as sampled frames + a CSS `linear()` easing.
 *  Use cssLinear with any CSS transition/animation, or valueAt(t) /
 *  animateSpring() for stroke-dashoffset, scale, rotation, etc. */
export function createSpringPath(opts: SpringOptions = {}): SpringPath {
  const frames = simulateSpring(opts);
  const from = opts.from ?? 0, to = opts.to ?? 1;
  const duration = frames[frames.length - 1].t;
  const span = to - from || 1;
  const stops: string[] = [];
  const step = Math.max(1, Math.floor(frames.length / 60));
  for (let i = 0; i < frames.length; i += step) {
    const f = frames[i];
    const pct = duration === 0 ? 100 : (f.t / duration) * 100;
    stops.push(`${(((f.value - from) / span)).toFixed(4)} ${pct.toFixed(2)}%`);
  }
  stops[stops.length - 1] = "1 100%";
  return {
    frames, duration,
    cssLinear: `linear(${stops.join(", ")})`,
    valueAt(t: number): number {
      if (t <= 0) return from;
      if (t >= duration) return to;
      const idx = Math.min(frames.length - 1, Math.floor(t * 240));
      return frames[idx].value;
    },
  };
}

/** Drive a callback at display refresh rate until the spring settles.
 *  Returns a cancel function. No-op outside a browser-like environment. */
export function animateSpring(
  opts: SpringOptions,
  onFrame: (value: number) => void,
  onDone?: () => void,
): () => void {
  const path = createSpringPath(opts);
  const raf = (globalThis as { requestAnimationFrame?: (cb: (t: number) => void) => number }).requestAnimationFrame;
  if (!raf) { onFrame(opts.to ?? 1); onDone?.(); return () => {}; }
  let cancelled = false, start = -1;
  const tick = (now: number) => {
    if (cancelled) return;
    if (start < 0) start = now;
    const t = (now - start) / 1000;
    onFrame(path.valueAt(t));
    if (t < path.duration) raf(tick);
    else { onFrame(opts.to ?? 1); onDone?.(); }
  };
  raf(tick);
  return () => { cancelled = true; };
}
