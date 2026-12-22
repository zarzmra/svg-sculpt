import { test } from "node:test";
import assert from "node:assert/strict";
import { simulateSpring, createSpringPath } from "../src/core/spring.ts";

test("settles at target", () => {
  const f = simulateSpring({ stiffness: 170, damping: 26 });
  assert.equal(f[f.length - 1].value, 1);
  assert.ok(f[f.length - 1].t < 3);
});
test("underdamped spring overshoots", () => {
  const f = simulateSpring({ stiffness: 170, damping: 8 });
  assert.ok(Math.max(...f.map(x => x.value)) > 1.05);
});
test("critically damped does not overshoot", () => {
  const k = 100, m = 1, c = 2 * Math.sqrt(k * m);
  const f = simulateSpring({ stiffness: k, damping: c, mass: m });
  assert.ok(Math.max(...f.map(x => x.value)) <= 1.001);
});
test("stiffer spring settles faster", () => {
  const soft = createSpringPath({ stiffness: 60, damping: 14 });
  const stiff = createSpringPath({ stiffness: 400, damping: 30 });
  assert.ok(stiff.duration < soft.duration);
});
test("heavier mass settles slower", () => {
  assert.ok(createSpringPath({ mass: 4 }).duration > createSpringPath({ mass: 1 }).duration);
});
test("energy decays: later peaks are smaller", () => {
  const f = simulateSpring({ stiffness: 170, damping: 6 });
  const half = Math.floor(f.length / 2);
  const early = Math.max(...f.slice(0, half).map(x => Math.abs(x.value - 1)));
  const late = Math.max(...f.slice(half).map(x => Math.abs(x.value - 1)));
  assert.ok(late < early);
});
test("cssLinear is a valid linear() easing ending at 100%", () => {
  const p = createSpringPath({ stiffness: 170, damping: 14 });
  assert.ok(p.cssLinear.startsWith("linear(0.") && p.cssLinear.endsWith("1 100%)"));
});
test("valueAt clamps outside duration", () => {
  const p = createSpringPath({ from: 10, to: 20 });
  assert.equal(p.valueAt(-1), 10);
  assert.equal(p.valueAt(999), 20);
});
test("reverse spring from 1 to 0", () => {
  const f = simulateSpring({ from: 1, to: 0, damping: 20 });
  assert.equal(f[f.length - 1].value, 0);
});
test("invalid parameters throw", () => {
  assert.throws(() => simulateSpring({ stiffness: 0 }));
  assert.throws(() => simulateSpring({ mass: -1 }));
});
test("undamped spring is capped by maxDuration, never NaN", () => {
  const f = simulateSpring({ damping: 0, maxDuration: 2 });
  assert.ok(f.every(x => Number.isFinite(x.value)));
  assert.ok(f[f.length - 1].t <= 2.01);
});
