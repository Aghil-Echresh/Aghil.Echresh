import "./style.css";

const $ = (id) => document.getElementById(id);
const state = { session: null, runtime: null, modelName: "", modelBytes: 0, busy: false, installPrompt: null };
const DEMO_URL = "https://raw.githubusercontent.com/webonnx/wonnx/master/data/models/single_relu.onnx";

function log(message, type = "info") {
  const row = document.createElement("p");
  row.className = "log-" + type;
  row.textContent = "[" + new Date().toLocaleTimeString("fa-IR") + "] " + message;
  $("logs").prepend(row);
}
function setStatus(id, dotId, text, good = false, neutral = false) {
  $(id).textContent = text;
  $(dotId).className = "status-dot" + (neutral ? " muted" : good ? " good" : " bad");
}
function setBusy(value) {
  state.busy = value;
  $("runBtn").disabled = value || !state.session;
  $("demoBtn").disabled = value;
  $("modelFile").disabled = value;
  $("runBtn").innerHTML = value ? "<span>در حال اجرا…</span><span>◌</span>" : "<span>اجرای استنتاج</span><span>↗</span>";
}
function bytesLabel(n) {
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
  return (n / 1024 / 1024).toFixed(2) + " MB";
}
function releaseSession() {
  if (state.session) {
    try { state.session.free(); } catch {}
    state.session = null;
  }
}
async function ensureEngine() {
  if (state.runtime) return;
  const moduleUrl = new URL("../wonnx/wonnx.js", import.meta.url);
  state.runtime = await import(/* @vite-ignore */ moduleUrl.href);
  await state.runtime.default();
}
async function loadModel(bytes, name) {
  if (!bytes?.byteLength) throw new Error("فایل مدل خالی است یا قابل خواندن نیست.");
  if (bytes.byteLength > 100 * 1024 * 1024) throw new Error("حجم مدل بیش از ۱۰۰ مگابایت است؛ برای جلوگیری از فشار حافظه، فایل کوچک‌تری انتخاب کن.");
  setBusy(true);
  try {
    await ensureEngine();
    releaseSession();
    const session = await state.runtime.Session.fromBytes(new Uint8Array(bytes));
    state.session = session;
    state.modelName = name;
    state.modelBytes = bytes.byteLength;
    $("activeModel").textContent = name;
    $("modelStatus").textContent = name;
    $("modelSize").textContent = bytesLabel(bytes.byteLength);
    setStatus("engineStatus", "engineDot", "آماده", true);
    setStatus("modelStatus", "modelDot", "بارگذاری شد", true);
    $("runBtn").disabled = false;
    log("مدل با موفقیت در موتور WONNX بارگذاری شد: " + name, "success");
  } catch (error) {
    releaseSession();
    setStatus("engineStatus", "engineDot", "خطا در آماده‌سازی", false);
    throw error;
  } finally {
    setBusy(false);
  }
}
function parseValues(raw) {
  const tokens = raw.trim().split(/[\s,،;]+/).filter(Boolean);
  if (!tokens.length) throw new Error("حداقل یک مقدار عددی وارد کن.");
  const values = tokens.map((v) => Number(v));
  if (values.some((v) => !Number.isFinite(v))) throw new Error("ورودی شامل مقدار غیرعددی یا نامعتبر است.");
  return new Float32Array(values);
}
async function runInference() {
  if (!state.session || state.busy) return;
  setBusy(true);
  let input;
  try {
    const name = $("inputName").value.trim();
    if (!name) throw new Error("نام ورودی مدل را وارد کن.");
    const values = parseValues($("inputValues").value);
    input = new state.runtime.Input();
    input.insert(name, values);
    const start = performance.now();
    const result = await state.session.run(input);
    const elapsed = performance.now() - start;
    const entries = result instanceof Map ? [...result.entries()] : Object.entries(result ?? {});
    const printable = Object.fromEntries(entries.map(([key, value]) => [key, Array.from(value ?? [])]));
    $("resultOutput").textContent = JSON.stringify(printable, null, 2);
    $("resultOutput").classList.remove("hidden");
    $("resultEmpty").classList.add("hidden");
    $("runTime").textContent = elapsed.toFixed(2) + " ms";
    $("outputCount").textContent = String(entries.length);
    $("copyBtn").disabled = false;
    log("استنتاج موفق بود؛ " + entries.length + " خروجی در " + elapsed.toFixed(2) + " میلی‌ثانیه.", "success");
  } catch (error) {
    log(error?.toString?.() || String(error), "error");
  } finally {
    try { input?.free(); } catch {}
    setBusy(false);
  }
}
async function checkDevice() {
  const supported = !!navigator.gpu;
  setStatus("gpuStatus", "gpuDot", supported ? "WebGPU در دسترس است" : "WebGPU در دسترس نیست", supported);
  if (supported) {
    log("مرورگر API مربوط به WebGPU را ارائه می‌کند.", "success");
  } else {
    log("WebGPU در این مرورگر یا دستگاه فعال نیست. اجرای WONNX ممکن است با شکست مواجه شود.", "warn");
  }
  if (!window.isSecureContext) log("برای WebGPU به HTTPS یا localhost نیاز است.", "warn");
  if ("serviceWorker" in navigator && window.isSecureContext) {
    try { await navigator.serviceWorker.register("./sw.js"); } catch (e) { log("ثبت حالت آفلاین انجام نشد: " + e.message, "warn"); }
  }
}
$("modelFile").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  $("fileMeta").textContent = file.name + " · " + bytesLabel(file.size);
  try { await loadModel(await file.arrayBuffer(), file.name); }
  catch (error) { log("بارگذاری مدل ناموفق بود: " + (error?.toString?.() || error), "error"); }
});
$("demoBtn").addEventListener("click", async () => {
  try {
    log("دریافت مدل آزمایشی ReLU از مخزن اصلی…");
    const response = await fetch(DEMO_URL);
    if (!response.ok) throw new Error("دریافت مدل آزمایشی ناموفق بود (HTTP " + response.status + ").");
    await loadModel(await response.arrayBuffer(), "single_relu.onnx · نمونه رسمی");
    $("inputName").value = "x";
    $("inputValues").value = "13, -37";
    await runInference();
  } catch (error) {
    log("اجرای نمونه ناموفق بود: " + (error?.toString?.() || error), "error");
  }
});
$("runBtn").addEventListener("click", runInference);
$("copyBtn").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("resultOutput").textContent); log("خروجی کپی شد.", "success"); }
  catch { log("دسترسی کپی در این مرورگر ممکن نیست.", "warn"); }
});
$("clearLog").addEventListener("click", () => { $("logs").replaceChildren(); });
$("dropzone").addEventListener("dragover", (e) => { e.preventDefault(); $("dropzone").classList.add("dragover"); });
$("dropzone").addEventListener("dragleave", () => $("dropzone").classList.remove("dragover"));
$("dropzone").addEventListener("drop", async (e) => {
  e.preventDefault(); $("dropzone").classList.remove("dragover");
  const file = e.dataTransfer.files?.[0];
  if (!file) return;
  if (!file.name.toLowerCase().endsWith(".onnx")) return log("فقط فایل با پسوند ONNX پذیرفته می‌شود.", "error");
  $("fileMeta").textContent = file.name + " · " + bytesLabel(file.size);
  try { await loadModel(await file.arrayBuffer(), file.name); }
  catch (error) { log("بارگذاری مدل ناموفق بود: " + (error?.toString?.() || error), "error"); }
});
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault(); state.installPrompt = event; $("installBtn").classList.remove("hidden");
});
$("installBtn").addEventListener("click", async () => {
  if (!state.installPrompt) return;
  state.installPrompt.prompt(); await state.installPrompt.userChoice;
  state.installPrompt = null; $("installBtn").classList.add("hidden");
});
window.addEventListener("beforeunload", releaseSession);
checkDevice();
