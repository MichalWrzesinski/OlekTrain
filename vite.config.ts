import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative base so the same build works from a web root, a sub-path and the Tauri shell.
  base: "./",
  build: {
    target: "es2022",
    sourcemap: true,
    // Three.js alone is ~600 kB minified; the budget is tracked in docs/technical-profile.md.
    chunkSizeWarningLimit: 800,
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
