import { test } from "node:test";
import assert from "node:assert/strict";
import { optimizeSVG } from "../src/core/optimizer.ts";

const FIGMA = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="24.000000" height="24.000000" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<!-- exported -->
<metadata><rdf>junk</rdf></metadata>
<g id="Frame"><g></g><g><path d="M12.345678 2.345678 L21.000001 12.000001 L12.000001 21.999999 Z" fill="#0E0E0E"/></g></g>
</svg>`;

test("strips prolog, comments, metadata, empty groups", () => {
  const r = optimizeSVG(FIGMA);
  assert.ok(!r.svg.includes("<?xml") && !r.svg.includes("metadata") && !r.svg.includes("<!--"));
  assert.ok(!r.svg.includes("<g></g>"));
});
test("rounds path coordinates to precision", () => {
  assert.ok(optimizeSVG(FIGMA).svg.includes("M12.35 2.35"));
});
test("reports byte reduction", () => {
  const r = optimizeSVG(FIGMA);
  assert.ok(r.bytesAfter < r.bytesBefore && r.reductionPercent > 30);
  assert.equal(r.pathsOptimized, 1);
});
test("tolerance removes collinear nodes", () => {
  const r = optimizeSVG(`<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L5 0 L10 0 L10 10"/></svg>`, { tolerance: 0.1 });
  assert.ok(r.svg.includes('d="M0 0H10V10"'));
});
test("removeIds opt-in", () => {
  assert.ok(optimizeSVG(FIGMA).svg.includes('id="Frame"'));
  assert.ok(!optimizeSVG(FIGMA, { removeIds: true }).svg.includes("id="));
});
test("unparseable path data is left untouched", () => {
  const r = optimizeSVG(`<svg><path d="garbage"/></svg>`);
  assert.ok(r.svg.includes('d="garbage"'));
});
test("empty input does not crash", () => {
  assert.equal(optimizeSVG("").reductionPercent, 0);
});
