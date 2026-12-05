import { defineConfig } from "vite";

export default defineConfig({
  root: "src",
  base: "./",
  publicDir: "public",
  build: {
    outDir: "..",
    emptyOutDir: false,
    sourcemap: false,
    target: "es2020"
  }
});
