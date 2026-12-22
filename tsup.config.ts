import { defineConfig } from "tsup";
export default defineConfig([
  { entry: ["src/index.ts"], format: ["esm", "cjs"], dts: true, minify: true, clean: true, target: "es2022" },
  { entry: ["src/cli.ts"], format: ["esm"], minify: true, target: "es2022" },
]);
