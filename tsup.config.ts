import { defineConfig } from "tsup";

export default defineConfig({
    entry: ["src/statechart/index.ts"],
    format: ["esm", "cjs"],
    dts: true,
    sourcemap: true,
    clean: true,
    treeshake: true,
});
