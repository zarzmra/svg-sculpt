export type PathCommand = "M" | "L" | "C" | "Q" | "A" | "Z";
export interface Segment { cmd: PathCommand; values: number[] }
export interface Point { x: number; y: number }

const ARITY: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const NUM = /-?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/y;

/** Tokenize, reading arc flags as single characters (SVG allows
 *  "A5 5 0 0110 10" with flags packed against the endpoint). */
function tokenize(d: string): (string | number)[] {
  const out: (string | number)[] = [];
  let cmd = "", arg = 0, i = 0;
  while (i < d.length) {
    const ch = d[i];
    if (/[MLHVCSTQAZmlhvcstqaz]/.test(ch)) { cmd = ch; arg = 0; out.push(ch); i++; continue; }
    if (/[\s,]/.test(ch)) { i++; continue; }
    const arity = ARITY[cmd.toUpperCase()] ?? 0;
    if ((cmd === "A" || cmd === "a") && arity && (arg % arity === 3 || arg % arity === 4) && (ch === "0" || ch === "1")) {
      out.push(Number(ch)); i++; arg++; continue;
    }
    NUM.lastIndex = i;
    const m = NUM.exec(d);
    if (!m) throw new Error(`svg-sculpt: invalid character "${ch}" in path`);
    out.push(Number(m[0])); i += m[0].length; arg++;
  }
  return out;
}

/** Parse an SVG path `d` attribute into absolute, explicit segments.
 *  H/V become L, S becomes C, T becomes Q; implicit repeats are expanded. */
export function parsePath(d: string): Segment[] {
  const tokens = tokenize(d);
  const out: Segment[] = [];
  let i = 0, cmd = "", cx = 0, cy = 0, sx = 0, sy = 0;
  let pcx = 0, pcy = 0, pqx = 0, pqy = 0, prev = "";
  const num = (): number => {
    const t = tokens[i++];
    if (typeof t !== "number") throw new Error(`svg-sculpt: expected number at token ${i - 1} in path`);
    return t;
  };
  while (i < tokens.length) {
    if (typeof tokens[i] === "string") cmd = tokens[i++] as string;
    if (!cmd) throw new Error("svg-sculpt: path must start with a command");
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === "Z") {
      out.push({ cmd: "Z", values: [] }); cx = sx; cy = sy; prev = "Z"; cmd = ""; continue;
    }
    let first = true;
    while (i < tokens.length && typeof tokens[i] === "number") {
      const a: number[] = [];
      for (let k = 0; k < ARITY[C]; k++) a.push(num());
      const eff = C === "M" && !first ? "L" : C;
      const ox = rel ? cx : 0, oy = rel ? cy : 0;
      if (eff === "M") { cx = a[0] + ox; cy = a[1] + oy; sx = cx; sy = cy; out.push({ cmd: "M", values: [cx, cy] }); }
      else if (eff === "L") { cx = a[0] + ox; cy = a[1] + oy; out.push({ cmd: "L", values: [cx, cy] }); }
      else if (C === "H") { cx = a[0] + ox; out.push({ cmd: "L", values: [cx, cy] }); }
      else if (C === "V") { cy = a[0] + oy; out.push({ cmd: "L", values: [cx, cy] }); }
      else if (C === "C") {
        const v = [a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy, a[4] + ox, a[5] + oy];
        pcx = v[2]; pcy = v[3]; cx = v[4]; cy = v[5]; out.push({ cmd: "C", values: v });
      } else if (C === "S") {
        const r = prev === "C" || prev === "S";
        const v = [r ? 2 * cx - pcx : cx, r ? 2 * cy - pcy : cy, a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy];
        pcx = v[2]; pcy = v[3]; cx = v[4]; cy = v[5]; out.push({ cmd: "C", values: v });
      } else if (C === "Q") {
        const v = [a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy];
        pqx = v[0]; pqy = v[1]; cx = v[2]; cy = v[3]; out.push({ cmd: "Q", values: v });
      } else if (C === "T") {
        const r = prev === "Q" || prev === "T";
        const v = [r ? 2 * cx - pqx : cx, r ? 2 * cy - pqy : cy, a[0] + ox, a[1] + oy];
        pqx = v[0]; pqy = v[1]; cx = v[2]; cy = v[3]; out.push({ cmd: "Q", values: v });
      } else if (C === "A") {
        cx = a[5] + ox; cy = a[6] + oy;
        out.push({ cmd: "A", values: [Math.abs(a[0]), Math.abs(a[1]), a[2], a[3] ? 1 : 0, a[4] ? 1 : 0, cx, cy] });
      }
      prev = C; first = false;
    }
    if (first) throw new Error(`svg-sculpt: command ${cmd} missing arguments`);
  }
  return out;
}

export function roundTo(n: number, precision: number): number {
  const f = 10 ** precision;
  const r = Math.round(n * f) / f;
  return Object.is(r, -0) ? 0 : r;
}

function fmt(n: number, precision: number): string {
  let s = String(roundTo(n, precision));
  if (s.startsWith("0.")) s = s.slice(1);
  else if (s.startsWith("-0.")) s = "-" + s.slice(2);
  return s;
}

/** Serialize segments back to a compact `d` string (H/V shortening, no
 *  redundant command letters, trimmed leading zeros). */
export function serializePath(segments: Segment[], precision = 2): string {
  let s = "", cx = 0, cy = 0, last = "";
  for (const seg of segments) {
    if (seg.cmd === "Z") { s += "Z"; last = "Z"; continue; }
    const v = seg.values;
    let cmd: string = seg.cmd, vals = v;
    if (seg.cmd === "L" && roundTo(v[1], precision) === roundTo(cy, precision)) { cmd = "H"; vals = [v[0]]; }
    else if (seg.cmd === "L" && roundTo(v[0], precision) === roundTo(cx, precision)) { cmd = "V"; vals = [v[1]]; }
    const repeated = cmd === last && cmd !== "M";
    if (!repeated) s += cmd;
    vals.forEach((n, idx) => {
      const t = fmt(n, precision);
      if ((idx > 0 || repeated) && !t.startsWith("-") && !t.startsWith(".")) s += " ";
      s += t;
    });
    cx = v[v.length - 2]; cy = v[v.length - 1]; last = cmd;
  }
  return s;
}

/** Ramer–Douglas–Peucker polyline simplification. Keeps endpoints;
 *  drops points whose perpendicular distance to the chord is <= epsilon. */
export function ramerDouglasPeucker(points: Point[], epsilon: number): Point[] {
  if (points.length < 3 || epsilon <= 0) return points.slice();
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const p = points[a], q = points[b];
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy);
    let max = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = len === 0
        ? Math.hypot(points[i].x - p.x, points[i].y - p.y)
        : Math.abs(dy * points[i].x - dx * points[i].y + q.x * p.y - q.y * p.x) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (idx > 0 && max > epsilon) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

/** Simplify runs of straight L segments with RDP (collinear-node removal
 *  is the epsilon -> 0 limit). Curves and arcs pass through untouched. */
export function simplifySegments(segments: Segment[], epsilon: number): Segment[] {
  if (epsilon <= 0) return segments;
  const out: Segment[] = [];
  let run: Point[] = [];
  const flush = () => {
    if (!run.length) return;
    for (const p of ramerDouglasPeucker(run, epsilon).slice(1)) out.push({ cmd: "L", values: [p.x, p.y] });
    run = [];
  };
  let cx = 0, cy = 0;
  for (const seg of segments) {
    if (seg.cmd === "L") {
      if (!run.length) run.push({ x: cx, y: cy });
      run.push({ x: seg.values[0], y: seg.values[1] });
    } else {
      flush(); out.push(seg);
    }
    if (seg.cmd !== "Z") { cx = seg.values[seg.values.length - 2]; cy = seg.values[seg.values.length - 1]; }
  }
  flush();
  return out;
}

/** Anchor points and Bézier handles, for tooling/playground overlays. */
export function pathNodes(segments: Segment[]): { anchors: Point[]; handles: Point[] } {
  const anchors: Point[] = [], handles: Point[] = [];
  for (const s of segments) {
    if (s.cmd === "M" || s.cmd === "L") anchors.push({ x: s.values[0], y: s.values[1] });
    else if (s.cmd === "C") { handles.push({ x: s.values[0], y: s.values[1] }, { x: s.values[2], y: s.values[3] }); anchors.push({ x: s.values[4], y: s.values[5] }); }
    else if (s.cmd === "Q") { handles.push({ x: s.values[0], y: s.values[1] }); anchors.push({ x: s.values[2], y: s.values[3] }); }
    else if (s.cmd === "A") anchors.push({ x: s.values[5], y: s.values[6] });
  }
  return { anchors, handles };
}
