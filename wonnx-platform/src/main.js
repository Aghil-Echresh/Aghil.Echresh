import "./style.css";

const $ = (id) => document.getElementById(id);
const state = { pipeline: null, pipelineModel: "", engine: "", busy: false, messages: [], installPrompt: null, checkedModel: "", generationId: 0 };
const SYSTEM_PROMPT = "تو یک دستیار هوش مصنوعی دقیق و مفید هستی. به زبان فارسی روان پاسخ بده، مگر اینکه کاربر زبان دیگری بخواهد. اگر چیزی را نمی‌دانی صادقانه بگو. پاسخ‌ها را روشن و کاربردی نگه دار.";
const MAX_HISTORY = 8;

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
function setProgress(text, value = null) {
  $("progressWrap").classList.remove("hidden");
  $("progressText").textContent = text;
  if (Number.isFinite(value)) {
    const n = Math.max(0, Math.min(100, value));
    $("progressBar").style.width = n + "%";
    $("progressPercent").textContent = Math.round(n).toLocaleString("fa-IR") + "٪";
  }
}
function setBusy(value) {
  state.busy = value;
  $("checkModelBtn").disabled = value;
  $("loadModelBtn").disabled = value;
  $("sendBtn").disabled = value || !state.pipeline || !$("promptInput").value.trim();
  $("promptInput").disabled = value || !state.pipeline;
  $("modelSelect").disabled = value;
  $("loadModelBtn").textContent = value ? "در حال آماده‌سازی…" : "بارگذاری مدل";
}
function appendMessage(role, content) {
  const empty = $("chatMessages").querySelector(".welcome-message");
  if (empty) empty.remove();
  const article = document.createElement("article");
  article.className = "message " + (role === "user" ? "user-message" : "assistant-message");
  const label = document.createElement("div");
  label.className = "message-label";
  label.textContent = role === "user" ? "شما" : "دستیار محلی";
  const body = document.createElement("div");
  body.className = "message-body";
  body.textContent = content;
  article.append(label, body);
  $("chatMessages").append(article);
  $("chatMessages").scrollTop = $("chatMessages").scrollHeight;
  return body;
}
function showWelcome() {
  $("chatMessages").replaceChildren();
  const box = document.createElement("div");
  box.className = "welcome-message";
  const icon = document.createElement("span");
  icon.className = "welcome-icon";
  icon.textContent = "✳";
  const title = document.createElement("b");
  title.textContent = "گفت‌وگوی تازه";
  const p = document.createElement("p");
  p.textContent = "مدل روی دستگاه شما اجرا می‌شود. برای شروع، پیام بفرست.";
  box.append(icon, title, p);
  $("chatMessages").append(box);
}
function syncComposer() {
  $("sendBtn").disabled = state.busy || !state.pipeline || !$("promptInput").value.trim();
  $("promptInput").disabled = state.busy || !state.pipeline;
  $("chatHint").textContent = state.pipeline ? "پردازش محلی فعال · " + (state.engine === "webgpu" ? "GPU" : "CPU/WASM") : "ابتدا مدل را بارگذاری کن";
}
function formatError(error) {
  return error && (error.message || error.toString()) || "خطای ناشناخته";
}
async function getTransformers() {
  return await import("@huggingface/transformers");
}
async function checkCompatibility(modelId) {
  setBusy(true);
  setProgress("در حال بررسی فایل‌های ONNX مدل…", 10);
  try {
    const { ModelRegistry } = await getTransformers();
    const dtypes = await ModelRegistry.get_available_dtypes(modelId);
    if (!Array.isArray(dtypes) || dtypes.length === 0) throw new Error("برای این شناسه، وزن ONNX قابل استفاده پیدا نشد.");
    state.checkedModel = modelId;
    setProgress("مدل دارای وزن ONNX است · دقت‌های موجود: " + dtypes.join("، "), 100);
    log("سازگاری اولیه تأیید شد: " + modelId + " · " + dtypes.join(", "), "success");
    setStatus("modelStatus", "modelDot", "ONNX تأیید شد", true);
    return dtypes;
  } catch (error) {
    setProgress("بررسی سازگاری ناموفق بود.", 0);
    log("بررسی مدل: " + formatError(error), "error");
    setStatus("modelStatus", "modelDot", "نیازمند بررسی", false);
    throw error;
  } finally {
    setBusy(false);
    syncComposer();
  }
}
async function loadSelectedModel() {
  const modelId = $("modelSelect").value;
  if (state.pipeline && state.pipelineModel === modelId) {
    log("این مدل از قبل بارگذاری شده است.", "info");
    return;
  }
  setBusy(true);
  setProgress("در حال آماده‌سازی کتابخانه و بررسی مدل…", 3);
  setStatus("engineStatus", "engineDot", "در حال آماده‌سازی", false, true);
  try {
    const { pipeline, env, ModelRegistry } = await getTransformers();
    env.allowRemoteModels = true;
    env.useBrowserCache = true;
    const dtypes = await ModelRegistry.get_available_dtypes(modelId);
    if (!Array.isArray(dtypes) || dtypes.length === 0) throw new Error("این مدل وزن ONNX ندارد یا در دسترس نیست.");
    setProgress("فایل‌های مدل شناسایی شدند؛ آماده‌سازی موتور…", 8);
    const progress = (item) => {
      if (!item || !item.status) return;
      if (item.status === "progress") {
        const pct = Number.isFinite(item.progress) ? item.progress : null;
        setProgress("دریافت " + (item.file || "فایل مدل") + (pct === null ? "…" : " · " + Math.round(pct) + "٪"), pct === null ? 12 : Math.max(8, pct));
      } else if (item.status === "done") setProgress("فایل دریافت شد: " + (item.file || "مدل"), 85);
      else if (item.status === "ready") setProgress("موتور در حال نهایی‌سازی…", 94);
    };
    let generator;
    let engine = "wasm";
    if (navigator.gpu) {
      try {
        log("تلاش برای اجرای مدل با WebGPU و وزن q4f16…", "info");
        generator = await pipeline("text-generation", modelId, {
          device: "webgpu",
          dtype: dtypes.includes("q4f16") ? "q4f16" : "q4",
          progress_callback: progress
        });
        engine = "webgpu";
      } catch (gpuError) {
        log("WebGPU روی این دستگاه/مدل آماده نشد؛ انتقال به CPU/WASM: " + formatError(gpuError), "warn");
      }
    } else log("WebGPU در دسترس نیست؛ موتور CPU/WASM انتخاب شد.", "warn");
    if (!generator) {
      setProgress("در حال آماده‌سازی موتور CPU/WASM…", 14);
      generator = await pipeline("text-generation", modelId, {
        device: "wasm",
        dtype: dtypes.includes("q4") ? "q4" : "q8",
        progress_callback: progress
      });
      engine = "wasm";
    }
    state.pipeline = generator;
    state.pipelineModel = modelId;
    state.engine = engine;
    state.messages = [];
    $("activeModel").textContent = modelId;
    setProgress("مدل آمادهٔ گفت‌وگو است.", 100);
    setStatus("engineStatus", "engineDot", engine === "webgpu" ? "WebGPU · GPU" : "WASM · CPU", true);
    setStatus("modelStatus", "modelDot", "بارگذاری شد", true);
    syncComposer();
    log("مدل آماده شد. موتور فعال: " + engine + " · " + modelId, "success");
    $("promptInput").focus();
  } catch (error) {
    state.pipeline = null;
    state.pipelineModel = "";
    state.engine = "";
    setStatus("engineStatus", "engineDot", "بارگذاری ناموفق", false);
    setStatus("modelStatus", "modelDot", "مدل آماده نیست", false);
    setProgress("بارگذاری مدل ناموفق بود: " + formatError(error), 0);
    log("بارگذاری مدل ناموفق بود: " + formatError(error), "error");
  } finally {
    setBusy(false);
    syncComposer();
  }
}
async function sendMessage(event) {
  event.preventDefault();
  const prompt = $("promptInput").value.trim();
  if (!prompt || !state.pipeline || state.busy) return;
  $("promptInput").value = "";
  syncComposer();
  state.messages.push({ role: "user", content: prompt });
  appendMessage("user", prompt);
  const responseBody = appendMessage("assistant", "در حال تولید پاسخ…");
  responseBody.classList.add("typing");
  const generationId = ++state.generationId;
  const messages = [{ role: "system", content: SYSTEM_PROMPT }, ...state.messages.slice(-MAX_HISTORY)];
  const generationOptions = {
    max_new_tokens: Number($("tokenLimit").value) || 160,
    do_sample: true,
    temperature: 0.7,
    top_p: 0.9,
    repetition_penalty: 1.08
  };
  setBusy(true);
  try {
    const output = await state.pipeline(messages, generationOptions);
    if (generationId !== state.generationId) return;
    const generated = output && output[0] && output[0].generated_text;
    let answer = "";
    if (Array.isArray(generated)) {
      const last = generated[generated.length - 1];
      answer = typeof last === "string" ? last : last && last.content || "";
    } else if (typeof generated === "string") answer = generated;
    answer = String(answer).replace(/<\|im_start\|>assistant/g, "").replace(/<\|im_end\|>/g, "").trim();
    if (!answer) answer = "مدل پاسخی تولید نکرد. پیام را کوتاه‌تر کن یا مدل دیگری را امتحان کن.";
    responseBody.classList.remove("typing");
    responseBody.textContent = answer;
    state.messages.push({ role: "assistant", content: answer });
    log("پاسخ تولید شد · " + answer.length.toLocaleString("fa-IR") + " نویسه", "success");
  } catch (error) {
    if (state.engine === "webgpu") {
      try {
        log("خطا هنگام تولید با GPU؛ تلاش دوباره با CPU/WASM…", "warn");
        const { pipeline, ModelRegistry } = await getTransformers();
        const dtypes = await ModelRegistry.get_available_dtypes(state.pipelineModel);
        state.pipeline = await pipeline("text-generation", state.pipelineModel, {
          device: "wasm",
          dtype: dtypes.includes("q4") ? "q4" : "q8"
        });
        state.engine = "wasm";
        setStatus("engineStatus", "engineDot", "WASM · CPU", true);
        syncComposer();
        const retry = await state.pipeline(messages, generationOptions);
        if (generationId !== state.generationId) return;
        const generated = retry && retry[0] && retry[0].generated_text;
        const last = Array.isArray(generated) ? generated[generated.length - 1] : generated;
        let answer = typeof last === "string" ? last : last && last.content || "";
        answer = String(answer).replace(/<\\|im_start\\|>assistant/g, "").replace(/<\\|im_end\\|>/g, "").trim();
        if (!answer) answer = "مدل پاسخی تولید نکرد. پیام را کوتاه‌تر کن یا مدل دیگری را امتحان کن.";
        responseBody.classList.remove("typing");
        responseBody.textContent = answer;
        state.messages.push({ role: "assistant", content: answer });
        log("پاسخ با مسیر جایگزین CPU/WASM تولید شد.", "success");
        return;
      } catch (fallbackError) {
        error = fallbackError;
        log("مسیر جایگزین CPU/WASM هم ناموفق بود: " + formatError(fallbackError), "error");
      }
    }
    responseBody.classList.remove("typing");
    responseBody.textContent = "تولید پاسخ با خطا روبه‌رو شد: " + formatError(error);
    log("خطای تولید پاسخ: " + formatError(error), "error");
  } finally {
    setBusy(false);
    syncComposer();
    $("chatMessages").scrollTop = $("chatMessages").scrollHeight;
  }
}
function checkDevice() {
  const supported = !!navigator.gpu;
  setStatus("gpuStatus", "gpuDot", supported ? "WebGPU در دسترس" : "فقط CPU/WASM", supported, !supported);
  log(supported ? "مرورگر WebGPU را شناسایی کرد؛ در صورت شکست راه‌اندازی، CPU/WASM فعال می‌شود." : "WebGPU در دسترس نیست؛ اجرای مدل با CPU/WASM انجام می‌شود.", supported ? "success" : "warn");
  if (!window.isSecureContext) log("برای دسترسی به WebGPU باید سایت روی HTTPS یا localhost اجرا شود.", "warn");
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("./sw.js").catch((error) => log("ثبت حالت PWA انجام نشد: " + formatError(error), "warn"));
  }
}
$("checkModelBtn").addEventListener("click", async () => { try { await checkCompatibility($("modelSelect").value); } catch {} });
$("loadModelBtn").addEventListener("click", loadSelectedModel);
$("chatForm").addEventListener("submit", sendMessage);
$("promptInput").addEventListener("input", syncComposer);
$("clearChatBtn").addEventListener("click", () => { state.messages = []; showWelcome(); log("گفت‌وگوی جاری پاک شد.", "info"); });
$("clearLog").addEventListener("click", () => $("logs").replaceChildren());
$("modelSelect").addEventListener("change", () => {
  state.checkedModel = "";
  setStatus("modelStatus", "modelDot", "آماده بررسی", false, true);
});
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  state.installPrompt = event;
  $("installBtn").classList.remove("hidden");
});
$("installBtn").addEventListener("click", async () => {
  if (!state.installPrompt) return;
  state.installPrompt.prompt();
  await state.installPrompt.userChoice;
  state.installPrompt = null;
  $("installBtn").classList.add("hidden");
});
checkDevice();
syncComposer();
