export { parsePath, serializePath, simplifySegments, ramerDouglasPeucker, pathNodes, roundTo } from "./core/parser.ts";
export type { Segment, Point, PathCommand } from "./core/parser.ts";
export { optimizeSVG } from "./core/optimizer.ts";
export type { OptimizeOptions, OptimizeResult } from "./core/optimizer.ts";
export { simulateSpring, createSpringPath, animateSpring } from "./core/spring.ts";
export type { SpringOptions, SpringFrame, SpringPath } from "./core/spring.ts";
