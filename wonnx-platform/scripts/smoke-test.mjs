import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve(".");
const html = resolve(root, "index.html");
if (!existsSync(html)) throw new Error("Build output index.html is missing");
const markup = readFileSync(html, "utf8");
if (!markup.includes("<html")) throw new Error("Built HTML is invalid");
const assets = [...markup.matchAll(/(?:src|href)="([^"]+\\.(?:js|css))"/g)].map((m) => resolve(root, m[1].replace(/^\\.\\//, "")));
if (!assets.length || assets.some((asset) => !existsSync(asset))) throw new Error("A compiled JS/CSS asset is missing");
for (const path of ["manifest.webmanifest", "sw.js", "icons/wonnx.svg", "wonnx/wonnx.js", "wonnx/wonnx_bg.wasm"]) {
  if (!existsSync(resolve(root, path))) throw new Error("Required runtime/PWA asset is missing: " + path);
}
console.log("WONNX static build and WASM artifact smoke test passed.");
