import { readFileSync } from "node:fs";
import { optimizeSVG, createSpringPath } from "../dist/index.js";
const cases = [
  ["icon-figma.svg", {}],
  ["traced-2000.svg", { tolerance: 0.5 }],
  ["illustration-300.svg", {}],
];
console.log("| case | before | after | reduction | time (avg of 50) |");
console.log("|---|---:|---:|---:|---:|");
for (const [name, opts] of cases) {
  const src = readFileSync(new URL(`../examples/${name}`, import.meta.url), "utf8");
  let r;
  const t0 = performance.now();
  for (let i = 0; i < 50; i++) r = optimizeSVG(src, opts);
  const ms = (performance.now() - t0) / 50;
  console.log(`| ${name} | ${r.bytesBefore} B | ${r.bytesAfter} B | ${r.reductionPercent.toFixed(1)}% | ${ms.toFixed(3)} ms |`);
}
const t0 = performance.now();
for (let i = 0; i < 1000; i++) createSpringPath({ stiffness: 170, damping: 14 });
console.log(`spring precompute: ${((performance.now() - t0) / 1000).toFixed(3)} ms avg of 1000`);
