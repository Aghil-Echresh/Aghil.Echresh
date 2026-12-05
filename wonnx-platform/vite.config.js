import { defineConfig } from "vite";

export default defineConfig({
  root: "src",
  base: "/Aghil.Echresh/wonnx-platform/",
  publicDir: "public",
  build: {
    outDir: "..",
    emptyOutDir: false,
    sourcemap: false,
    target: "es2020"
  }
});
