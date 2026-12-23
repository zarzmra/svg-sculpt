![svg-sculpt](assets/banner.svg)

# svg-sculpt

Zero-dependency SVG geometry optimizer and spring-physics animation engine.
Clean Figma exports, simplify path geometry, and animate with real springs —
in the browser, in Node, or from the CLI. **6.22 KB** minified ESM, no runtime
dependencies, TypeScript strict, ESM + CJS.

## Install

Not published to npm yet. Run from source:

```sh
git clone https://github.com/zarzmra/svg-sculpt.git
cd svg-sculpt
npm install && npm run build
node dist/cli.js examples -o out --tolerance 0.5
```

## Quick start

```ts
import { optimizeSVG, createSpringPath } from "svg-sculpt";

const { svg, reductionPercent } = optimizeSVG(figmaExport, {
  precision: 2,     // decimal places kept in path data
  tolerance: 0.5,   // Ramer–Douglas–Peucker epsilon for straight runs
});
console.log(`${reductionPercent.toFixed(1)}% smaller`);

const spring = createSpringPath({ stiffness: 170, damping: 14, mass: 1 });
element.style.transition = `transform ${spring.duration}s ${spring.cssLinear}`;
```

## CLI

```sh
node dist/cli.js input.svg -o output.svg
node dist/cli.js ./icons -o ./icons-min --tolerance 0.5 --precision 2
```

The default tolerance is 0. The results below use --tolerance 0.5:

```
file                   before    after  saved     ms
--------------------  -------  -------  -----  -----
icon-figma.svg          629 B    379 B  39.7%   3.27
illustration-300.svg  38486 B  28208 B  26.7%  21.56
traced-2000.svg       43866 B   1848 B  95.8%  10.83
--------------------  -------  -------  -----  -----
total                 82981 B  30435 B  63.3%
```

## API

| Export | Description |
|---|---|
| `optimizeSVG(svg, options?)` | Strip comments/metadata/empty groups, round coordinates, simplify collinear nodes, minify. Returns `{ svg, bytesBefore, bytesAfter, reductionPercent, pathsOptimized }`. |
| `parsePath(d)` | Parse a path `d` (M L H V C S Q T A Z, absolute/relative, implicit repeats, packed arc flags) into absolute explicit segments. |
| `serializePath(segments, precision?)` | Serialize back to compact `d` with H/V shortening and trimmed zeros. |
| `simplifySegments(segments, epsilon)` | RDP simplification of straight runs; curves pass through. |
| `ramerDouglasPeucker(points, epsilon)` | The polyline algorithm itself. |
| `pathNodes(segments)` | Anchor points and Bézier handles, for editor overlays. |
| `createSpringPath(options?)` | Precomputed spring: `{ frames, duration, cssLinear, valueAt(t) }`. |
| `simulateSpring(options?)` | Raw RK4 frames `{ t, value, velocity }`. |
| `animateSpring(options, onFrame, onDone?)` | Drive a callback via `requestAnimationFrame`; returns a cancel function. |

Spring options: `stiffness` (k), `damping` (c), `mass` (m), `from`, `to`,
`velocity`, `restDelta`, `maxDuration`. Animate `stroke-dashoffset`, scale,
rotation — any numeric property:

```ts
import { animateSpring } from "svg-sculpt";
const path = document.querySelector("path")!;
const len = path.getTotalLength();
path.style.strokeDasharray = String(len);
animateSpring({ stiffness: 120, damping: 16, from: len, to: 0 },
  v => { path.style.strokeDashoffset = String(v); });
```

## Playground

Open `playground/index.html` (static, deployable to Cloudflare Pages): drag
any SVG, adjust simplification tolerance and watch anchor points and Bézier
handles update in real time, test the spring, copy clean SVG / React TSX /
spring CSS.

## Benchmarks

Measured on the authoring machine (Node 24, average of 50 runs; reproduce with
`npm run bench`). Sample files live in `examples/`.

| case | before | after | reduction | time (avg of 50) |
|---|---:|---:|---:|---:|
| icon-figma.svg | 629 B | 379 B | 39.7% | 0.172 ms |
| traced-2000.svg | 43866 B | 1848 B | 95.8% | 3.071 ms |
| illustration-300.svg | 38486 B | 28208 B | 26.7% | 2.362 ms |

Spring precompute (stiffness 170, damping 14): 0.038 ms average of 1000.
Bundle: `dist/index.js` 6.22 KB minified ESM, `dist/index.cjs` 6.83 KB.

## How it works

**Geometry.** The path parser normalizes every command to absolute M/L/C/Q/A/Z
segments, reflecting control points for S/T and reading arc flags as single
characters (`A5 5 0 0110 10` is valid SVG). Straight runs are simplified with
Ramer–Douglas–Peucker: recursively keep the point farthest from the chord
between the endpoints; drop everything within epsilon of it. Collinear-node
removal is the epsilon → 0 limit. Serialization re-shortens axis-aligned
lines to H/V and trims leading zeros (`.5` instead of `0.5`).

**Physics.** A damped harmonic oscillator, m·x″ = −k(x − target) − c·x′,
integrated with classic Runge–Kutta (RK4) at a fixed 240 Hz step — stable for
stiff springs where explicit Euler explodes, and cheap enough to precompute a
full animation in microseconds. Frames are sampled into a CSS `linear()`
easing, so the spring runs on the compositor at 60 FPS with no JavaScript
per frame; `valueAt(t)` and `animateSpring` cover the rAF path.

## Development

```sh
npm install
npm test        # node:test, 34 tests
npm run build   # tsup → ESM + CJS + .d.ts + CLI
npm run bench
```

## License

MIT © zarzmra
