import { parsePath, serializePath, simplifySegments, roundTo } from "./parser.ts";

export interface OptimizeOptions {
  precision?: number;  // decimal places kept in path data (default 2)
  tolerance?: number;  // RDP epsilon for straight runs, user units (default 0 = off)
  removeIds?: boolean; // strip id attributes (default false)
}
export interface OptimizeResult {
  svg: string;
  bytesBefore: number;
  bytesAfter: number;
  reductionPercent: number;
  pathsOptimized: number;
}

const enc = new TextEncoder();
const NUM_ATTRS = ["x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "stroke-width", "opacity", "fill-opacity", "stroke-opacity"];

/** Clean an SVG string exported from Figma/Illustrator: strip comments,
 *  metadata and empty groups, round coordinates, simplify collinear
 *  nodes, minify whitespace. Zero dependencies, regex + path parser. */
export function optimizeSVG(input: string, opts: OptimizeOptions = {}): OptimizeResult {
  const precision = opts.precision ?? 2;
  const tolerance = opts.tolerance ?? 0;
  let svg = input;
  svg = svg.replace(/<\?xml[^>]*\?>/g, "").replace(/<!DOCTYPE[^>]*>/gi, "");
  svg = svg.replace(/<!--[\s\S]*?-->/g, "");
  svg = svg.replace(/<metadata[\s\S]*?<\/metadata>/g, "");
  svg = svg.replace(/<title>[\s\S]*?<\/title>/g, "").replace(/<desc>[\s\S]*?<\/desc>/g, "");
  svg = svg.replace(/\s+xmlns:xlink="[^"]*"/g, "").replace(/\s+xmlns:svg="[^"]*"/g, "");
  if (opts.removeIds) svg = svg.replace(/\s+id="[^"]*"/g, "");
  // Empty groups/defs, iterated for nesting.
  let prev = "";
  while (prev !== svg) {
    prev = svg;
    svg = svg.replace(/<(g|defs|clipPath)(\s[^>]*)?>\s*<\/\1>/g, "").replace(/<(g|defs)(\s[^>]*)?\/>/g, "");
  }
  // Path data: parse, simplify, re-serialize at target precision.
  let paths = 0;
  svg = svg.replace(/\bd="([^"]+)"/g, (_all, d: string) => {
    try {
      const segs = simplifySegments(parsePath(d), tolerance);
      paths++;
      return `d="${serializePath(segs, precision)}"`;
    } catch { return `d="${d}"`; }
  });
  // Round plain numeric attributes.
  for (const attr of NUM_ATTRS) {
    svg = svg.replace(new RegExp(`\\b${attr}="(-?[\\d.]+)"`, "g"),
      (_a, n: string) => `${attr}="${roundTo(Number(n), precision)}"`);
  }
  svg = svg.replace(/>\s+</g, "><").replace(/\s{2,}/g, " ").trim();
  const bytesBefore = enc.encode(input).length;
  const bytesAfter = enc.encode(svg).length;
  return {
    svg, bytesBefore, bytesAfter, pathsOptimized: paths,
    reductionPercent: bytesBefore === 0 ? 0 : ((bytesBefore - bytesAfter) / bytesBefore) * 100,
  };
}
