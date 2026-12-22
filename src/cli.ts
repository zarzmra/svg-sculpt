#!/usr/bin/env node
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { join, basename } from "node:path";
import { optimizeSVG } from "./core/optimizer.ts";

const args = process.argv.slice(2);
const flag = (name: string, dflt: string) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const input = args.find((a) => !a.startsWith("-") && a !== flag("-o", ""));
if (!input || args.includes("--help") || args.includes("-h")) {
  console.log("svg-sculpt — optimize SVG geometry\n\nUsage:\n  svg-sculpt <input.svg|dir> [-o output] [--precision 2] [--tolerance 0.5] [--remove-ids]");
  process.exit(input ? 0 : 1);
}
const out = flag("-o", "");
const opts = {
  precision: Number(flag("--precision", "2")),
  tolerance: Number(flag("--tolerance", "0")),
  removeIds: args.includes("--remove-ids"),
};
const files: string[] = [];
const walk = (p: string) => {
  if (statSync(p).isDirectory()) readdirSync(p).forEach((f) => walk(join(p, f)));
  else if (p.endsWith(".svg")) files.push(p);
};
walk(input);
if (!files.length) { console.error("svg-sculpt: no .svg files found"); process.exit(1); }

const rows: string[][] = [["file", "before", "after", "saved", "ms"]];
let tb = 0, ta = 0;
for (const file of files) {
  const src = readFileSync(file, "utf8");
  const t0 = performance.now();
  const r = optimizeSVG(src, opts);
  const ms = performance.now() - t0;
  const dest = out
    ? (files.length > 1 || statSync(input).isDirectory() ? join(out, basename(file)) : out)
    : file.replace(/\.svg$/, ".min.svg");
  if (files.length > 1 || statSync(input).isDirectory()) mkdirSync(out || ".", { recursive: true });
  writeFileSync(dest, r.svg);
  tb += r.bytesBefore; ta += r.bytesAfter;
  rows.push([basename(file), `${r.bytesBefore} B`, `${r.bytesAfter} B`,
    `${r.reductionPercent.toFixed(1)}%`, ms.toFixed(2)]);
}
rows.push(["total", `${tb} B`, `${ta} B`, `${tb ? (((tb - ta) / tb) * 100).toFixed(1) : 0}%`, ""]);
const widths = rows[0].map((_, c) => Math.max(...rows.map((r) => r[c].length)));
for (const [i, row] of rows.entries()) {
  console.log(row.map((c, j) => (j === 0 ? c.padEnd(widths[j]) : c.padStart(widths[j]))).join("  "));
  if (i === 0 || i === rows.length - 2) console.log(widths.map((w) => "-".repeat(w)).join("  "));
}
