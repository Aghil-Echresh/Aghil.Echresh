import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve("dist");
const htmlPath = resolve(root, "index.html");
if (!existsSync(htmlPath)) throw new Error("Build output dist/index.html is missing");
const html = readFileSync(htmlPath, "utf8");
if (!html.includes("<html") || !html.includes('id="chatForm"')) throw new Error("Built chat interface is missing or invalid");
const jsAssets = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => resolve(root, m[1].replace(/^\.\//, "")));
const cssAssets = [...html.matchAll(/href="([^"]+\.css)"/g)].map((m) => resolve(root, m[1].replace(/^\.\//, "")));
if (!jsAssets.length || jsAssets.some((asset) => !existsSync(asset))) throw new Error("Compiled JavaScript asset is missing");
if (!cssAssets.length || cssAssets.some((asset) => !existsSync(asset))) throw new Error("Compiled CSS asset is missing");
for (const path of ["manifest.webmanifest", "sw.js", "icons/wonnx.svg"]) {
  if (!existsSync(resolve(root, path))) throw new Error("Required PWA asset is missing: " + path);
}
const source = readFileSync(resolve("src/main.js"), "utf8");
if (!source.includes("Qwen3-0.6B-Instruct-ONNX") || !source.includes('device: "webgpu"') || !source.includes('device: "wasm"')) {
  throw new Error("Hybrid ONNX chat runtime configuration is missing");
}
console.log("WONNX Chat build and hybrid-runtime smoke test passed.");
