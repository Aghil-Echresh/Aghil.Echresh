import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve("dist");
const htmlPath = resolve(root, "index.html");
if (!existsSync(htmlPath)) throw new Error("Build output dist/index.html is missing");
const html = readFileSync(htmlPath, "utf8");
if (!html.includes("<html") || !html.includes('id="chatForm"')) throw new Error("Built chat interface is missing");
for (const id of ["historyList", "memoryModal", "settingsModal", "fileInput", "modelSelect", "engineMode", "customModelId", "removeModelBtn"]) {
  if (!html.includes('id="' + id + '"')) throw new Error("Missing UI feature: " + id);
}
const jsAssets = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => resolve(root, m[1].replace(/^\.\//, "")));
const cssAssets = [...html.matchAll(/href="([^"]+\.css)"/g)].map((m) => resolve(root, m[1].replace(/^\.\//, "")));
if (!jsAssets.length || jsAssets.some((asset) => !existsSync(asset))) throw new Error("Compiled JavaScript asset is missing");
if (!cssAssets.length || cssAssets.some((asset) => !existsSync(asset))) throw new Error("Compiled CSS asset is missing");
for (const asset of ["manifest.webmanifest", "sw.js", "icons/wonnx.svg"]) {
  if (!existsSync(resolve(root, asset))) throw new Error("Required PWA asset is missing: " + asset);
}
const source = readFileSync(resolve("src/main.js"), "utf8");
for (const feature of ["get_available_dtypes", "device: \"webgpu\"", "device: \"wasm\"", "createWorker", "getDocument", "localStorage", "saveActiveSession", "getSystemPrompt"]) {
  if (!source.includes(feature)) throw new Error("Runtime feature check failed: " + feature);
}
for (const modelId of [
  "onnx-community/Qwen2.5-0.5B-Instruct-ONNX-MHA",
  "onnx-community/Qwen2-0.5B-Instruct-ONNX",
  "onnx-community/SmolLM2-360M-Instruct-ONNX",
  "onnx-community/SmolLM2-135M-Instruct-ONNX",
  "onnx-community/Supra-50M-Instruct-ONNX",
  "onnx-community/Qwen2.5-Coder-0.5B-ONNX"
]) {
  if (!source.includes(modelId)) throw new Error("Lightweight model preset is missing: " + modelId);
} {
  if (!source.includes(modelId)) throw new Error("Lightweight model preset is missing: " + modelId);
}
console.log("WONNX Chat v3 build and feature smoke tests passed.");
