import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePath, serializePath, ramerDouglasPeucker, simplifySegments, pathNodes } from "../src/core/parser.ts";

test("parses absolute M/L/Z", () => {
  assert.deepEqual(parsePath("M10 10 L20 20 Z").map(s => s.cmd), ["M", "L", "Z"]);
});
test("relative commands become absolute", () => {
  const s = parsePath("m10 10 l5 5 h5 v-5");
  assert.deepEqual(s[1].values, [15, 15]);
  assert.deepEqual(s[2].values, [20, 15]);
  assert.deepEqual(s[3].values, [20, 10]);
});
test("implicit lineto after moveto", () => {
  assert.deepEqual(parsePath("M0 0 10 10 20 0").map(s => s.cmd), ["M", "L", "L"]);
});
test("compact Figma numbers: no separators, leading dots, signs", () => {
  const s = parsePath("M.5.5L10-5");
  assert.deepEqual(s[0].values, [0.5, 0.5]);
  assert.deepEqual(s[1].values, [10, -5]);
});
test("S reflects previous cubic control point", () => {
  const s = parsePath("M0 0 C10 0 20 10 30 10 S50 20 60 10");
  assert.deepEqual(s[2].values.slice(0, 2), [40, 10]);
});
test("T reflects previous quadratic control point", () => {
  const s = parsePath("M0 0 Q10 10 20 0 T40 0");
  assert.deepEqual(s[2].values.slice(0, 2), [30, -10]);
});
test("arc flags packed without separators", () => {
  const s = parsePath("M0 0 A5 5 0 0110 10");
  assert.deepEqual(s[1].values, [5, 5, 0, 0, 1, 10, 10]);
});
test("scientific notation", () => {
  assert.deepEqual(parsePath("M1e1 2E-1")[0].values, [10, 0.2]);
});
test("serialize shortens H/V and trims zeros", () => {
  assert.equal(serializePath(parsePath("M0.50 0.50 L10.50 0.50 L10.50 8.25 Z"), 2), "M.5.5H10.5V8.25Z");
});
test("round-trip preserves geometry at precision", () => {
  const d = "M12.345 6.789 C1.111 2.222 3.333 4.444 5.555 6.666 Q7.777 8.888 9.999 10.101 Z";
  const once = serializePath(parsePath(d), 2);
  assert.equal(serializePath(parsePath(once), 2), once);
});
test("RDP drops collinear points, keeps corners", () => {
  const pts = [{x:0,y:0},{x:1,y:0},{x:2,y:0},{x:2,y:2},{x:2,y:4}];
  assert.deepEqual(ramerDouglasPeucker(pts, 0.01), [{x:0,y:0},{x:2,y:0},{x:2,y:4}]);
});
test("RDP epsilon controls aggressiveness", () => {
  const pts = [{x:0,y:0},{x:5,y:0.4},{x:10,y:0}];
  assert.equal(ramerDouglasPeucker(pts, 0.5).length, 2);
  assert.equal(ramerDouglasPeucker(pts, 0.1).length, 3);
});
test("simplifySegments only touches straight runs", () => {
  const s = simplifySegments(parsePath("M0 0 L5 0 L10 0 C1 1 2 2 3 3"), 0.01);
  assert.deepEqual(s.map(x => x.cmd), ["M", "L", "C"]);
});
test("pathNodes separates anchors and handles", () => {
  const n = pathNodes(parsePath("M0 0 C1 1 2 2 3 3 L4 4"));
  assert.equal(n.anchors.length, 3);
  assert.equal(n.handles.length, 2);
});
test("invalid path throws", () => {
  assert.throws(() => parsePath("L10"));
  assert.throws(() => parsePath("10 10"));
});

test("repeated curve commands keep number separators", () => {
  const d = "M100 18.35 C145.12 18.35 181.65 54.88 181.65 100 C181.65 145.12 145.12 181.65 100 181.65 Z";
  const out = serializePath(parsePath(d), 2);
  assert.deepEqual(parsePath(out), parsePath(d));
});
