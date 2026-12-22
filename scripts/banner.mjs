// Generates assets/banner.svg: a Bézier node mesh drawn by code.
import { writeFileSync } from "node:fs";
const W = 1200, H = 320, pts = [];
for (let i = 0; i <= 10; i++) {
  const x = 80 + i * 104;
  pts.push({ x, y: 160 + Math.sin(i * 1.15) * 78 });
}
let d = `M${pts[0].x} ${pts[0].y}`;
const handles = [];
for (let i = 1; i < pts.length; i++) {
  const p = pts[i - 1], q = pts[i], dx = (q.x - p.x) / 2;
  const c1 = { x: p.x + dx, y: p.y }, c2 = { x: q.x - dx, y: q.y };
  handles.push([p, c1], [q, c2]);
  d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${q.x} ${q.y}`;
}
const grid = [];
for (let x = 0; x <= W; x += 40) grid.push(`M${x} 0V${H}`);
for (let y = 0; y <= H; y += 40) grid.push(`M0 ${y}H${W}`);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="svg-sculpt">
<rect width="${W}" height="${H}" fill="#FAFAFA"/>
<path d="${grid.join(" ")}" stroke="#E5E5E5" stroke-width="1"/>
${handles.map(([a, b]) => `<path d="M${a.x} ${a.y}L${b.x.toFixed(1)} ${b.y.toFixed(1)}" stroke="#9A9A95" stroke-width="1"/>`).join("\n")}
<path d="${d}" fill="none" stroke="#0E0E0E" stroke-width="3"/>
${handles.map(([, b]) => `<circle cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="5" fill="#FFFFFF" stroke="#666666" stroke-width="1.5"/>`).join("\n")}
${pts.map(p => `<circle cx="${p.x}" cy="${p.y.toFixed(1)}" r="6" fill="#0E0E0E" stroke="#FFFFFF" stroke-width="2"/>`).join("\n")}
<text x="80" y="72" font-family="Inter, sans-serif" font-size="44" font-weight="600" letter-spacing="-1" fill="#0E0E0E">svg-sculpt</text>
<text x="82" y="104" font-family="Inter, sans-serif" font-size="19" fill="#666666">SVG geometry optimizer + spring physics. Zero dependencies.</text>
</svg>`;
writeFileSync(new URL("../assets/banner.svg", import.meta.url), svg);
console.log("assets/banner.svg", svg.length, "bytes");
