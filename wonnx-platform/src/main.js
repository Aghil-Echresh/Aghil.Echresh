import "./style.css";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const $ = (id) => document.getElementById(id);
const KEYS = {
  sessions: "wonnx.chat.sessions.v3",
  active: "wonnx.chat.active.v3",
  memory: "wonnx.chat.memory.v3",
  settings: "wonnx.chat.settings.v3",
  models: "wonnx.chat.models.v3"
};
const PRESETS = [
  { id: "onnx-community/Qwen3-0.6B-Instruct-ONNX", name: "Qwen3 0.6B Instruct", note: "چندزبانه · پیشنهاد اصلی برای فارسی" },
  { id: "onnx-community/Qwen2.5-0.5B-Instruct-ONNX-MHA", name: "Qwen2.5 0.5B Instruct", note: "کم‌حجم · چندزبانه · مناسب فارسی" },
  { id: "onnx-community/Qwen2-0.5B-Instruct-ONNX", name: "Qwen2 0.5B Instruct", note: "چندزبانه · چت · مدل قدیمی‌تر" },
  { id: "onnx-community/SmolLM2-360M-Instruct-ONNX", name: "SmolLM2 360M Instruct", note: "سبک و دستورپذیر · عمدتاً انگلیسی" },
  { id: "onnx-community/SmolLM2-135M-Instruct-ONNX", name: "SmolLM2 135M Instruct", note: "فوق‌سبک · عمدتاً انگلیسی" },
  { id: "onnx-community/Supra-50M-Instruct-ONNX", name: "Supra 50M Instruct", note: "بسیار کوچک · آزمایشی · انگلیسی" },
  { id: "onnx-community/Qwen2.5-Coder-0.5B-ONNX", name: "Qwen2.5 Coder 0.5B", note: "کم‌حجم · تخصصی کدنویسی" },
  { id: "onnx-community/Qwen3-0.6B-ONNX", name: "Qwen3 0.6B", note: "چندزبانه · نسخه پایه" },
  { id: "onnx-community/SmolLM2-360M-ONNX", name: "SmolLM2 360M", note: "سبک · نسخه پایه · عمدتاً انگلیسی" }
];
const DEFAULT_SETTINGS = { engine: "auto", tokens: 160 };
const SYSTEM_BASE = "تو یک دستیار هوش مصنوعی دقیق و مفید هستی. به فارسی روان پاسخ بده مگر اینکه کاربر زبان دیگری بخواهد. اگر چیزی را نمی‌دانی صادقانه بگو. پاسخ‌ها را روشن و کاربردی نگه دار.";
const MAX_CONTEXT_MESSAGES = 12;
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_FILE_TEXT = 12000;
const state = {
  pipeline: null, pipelineModel: "", engine: "", busy: false, messages: [],
  generationId: 0, sessions: [], activeSessionId: "", memory: "",
  settings: { ...DEFAULT_SETTINGS }, models: [...PRESETS], attachments: [],
  installPrompt: null
};

function safeRead(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.warn("Local storage read failed", error);
    return fallback;
  }
}
function persist(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    log("ذخیره محلی انجام نشد؛ ممکن است فضای مرورگر پر باشد: " + formatError(error), "warn");
    return false;
  }
}
function uid() {
  return globalThis.crypto?.randomUUID?.() || "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function formatError(error) {
  return error && (error.message || error.toString()) || "خطای ناشناخته";
}
function log(message, type = "info") {
  const row = document.createElement("p");
  row.className = "log-" + type;
  row.textContent = "[" + new Date().toLocaleTimeString("fa-IR") + "] " + message;
  $("logs").prepend(row);
}
function setStatus(text, ready = false) {
  $("runtimeState").textContent = text;
  $("runtimeState").parentElement.classList.toggle("ready", ready);
  $("engineBadge").textContent = state.engine === "webgpu" ? "WebGPU · GPU" : state.engine === "wasm" ? "WASM · CPU" : "موتور آماده";
  $("engineLight").classList.toggle("active", ready);
}
function setProgress(text, value = null) {
  $("progressWrap").classList.remove("hidden");
  $("progressText").textContent = text;
  if (Number.isFinite(value)) {
    const pct = Math.max(0, Math.min(100, value));
    $("progressBar").style.width = pct + "%";
    $("progressPercent").textContent = Math.round(pct).toLocaleString("fa-IR") + "٪";
  }
}
function setBusy(value) {
  state.busy = value;
  $("loadModelBtn").disabled = value;
  $("addModelBtn").disabled = value;
  $("modelSelect").disabled = value;
  $("engineMode").disabled = value;
  $("sendBtn").disabled = value || !state.pipeline || !$("promptInput").value.trim();
  $("promptInput").disabled = value || !state.pipeline;
  $("loadModelBtn").innerHTML = value ? "در حال آماده‌سازی…" : "<span>↗</span> بارگذاری مدل";
}
function syncComposer() {
  $("sendBtn").disabled = state.busy || !state.pipeline || !$("promptInput").value.trim();
  $("promptInput").disabled = state.busy || !state.pipeline;
  $("chatHint").textContent = state.pipeline
    ? "پردازش محلی فعال · " + (state.engine === "webgpu" ? "GPU" : "CPU/WASM")
    : "برای شروع، یک مدل بارگذاری کن";
}
function setModal(id, open) {
  $(id).classList.toggle("hidden", !open);
}
function readSettings() {
  const saved = safeRead(KEYS.settings, {});
  state.settings = { ...DEFAULT_SETTINGS, ...saved };
  $("engineMode").value = state.settings.engine;
  $("settingsEngine").value = state.settings.engine;
  $("tokenLimit").value = String(state.settings.tokens);
  $("settingsTokens").value = String(state.settings.tokens);
}
function saveSettings() {
  state.settings.engine = $("settingsEngine").value;
  state.settings.tokens = Number($("settingsTokens").value) || 160;
  $("engineMode").value = state.settings.engine;
  $("tokenLimit").value = String(state.settings.tokens);
  persist(KEYS.settings, state.settings);
  setModal("settingsModal", false);
  log("تنظیمات موتور ذخیره شد.", "success");
}
function readMemory() {
  state.memory = safeRead(KEYS.memory, "");
  $("memoryInput").value = state.memory;
  $("memoryBadge").textContent = state.memory.trim() ? "فعال" : "خاموش";
}
function saveMemory() {
  state.memory = $("memoryInput").value.trim();
  persist(KEYS.memory, state.memory);
  $("memoryBadge").textContent = state.memory ? "فعال" : "خاموش";
  setModal("memoryModal", false);
  log(state.memory ? "حافظه محلی گفتگو به‌روزرسانی شد." : "حافظه محلی گفتگو خالی شد.", "success");
}
function getSystemPrompt() {
  return state.memory
    ? SYSTEM_BASE + "\n\nاطلاعات و ترجیحات ذخیره‌شده توسط کاربر (فقط در صورت مرتبط بودن رعایت کن):\n" + state.memory
    : SYSTEM_BASE;
}
function newSession() {
  saveActiveSession();
  const session = { id: uid(), title: "گفت‌وگوی تازه", updatedAt: Date.now(), messages: [] };
  state.sessions.unshift(session);
  state.activeSessionId = session.id;
  state.messages = [];
  state.attachments = [];
  renderAttachments();
  persist(KEYS.sessions, state.sessions.slice(0, 40));
  persist(KEYS.active, state.activeSessionId);
  renderHistory();
  renderMessages();
  updateChatTitle();
  closeSidebar();
  $("promptInput").focus();
}
function saveActiveSession() {
  if (!state.activeSessionId) return;
  let session = state.sessions.find((item) => item.id === state.activeSessionId);
  if (!session) {
    session = { id: state.activeSessionId, title: "گفت‌وگوی تازه", updatedAt: Date.now(), messages: [] };
    state.sessions.unshift(session);
  }
  session.messages = state.messages.slice(-80);
  session.updatedAt = Date.now();
  const firstUser = session.messages.find((item) => item.role === "user");
  if (firstUser && session.title === "گفت‌وگوی تازه") {
    session.title = firstUser.content.replace(/\s+/g, " ").slice(0, 34) || "گفت‌وگوی تازه";
  }
  state.sessions.sort((a, b) => b.updatedAt - a.updatedAt);
  state.sessions = state.sessions.slice(0, 40);
  persist(KEYS.sessions, state.sessions);
  persist(KEYS.active, state.activeSessionId);
  renderHistory();
  updateChatTitle();
}
function loadSession(id) {
  saveActiveSession();
  const session = state.sessions.find((item) => item.id === id);
  if (!session) return;
  state.activeSessionId = session.id;
  state.messages = Array.isArray(session.messages) ? session.messages.slice() : [];
  state.attachments = [];
  renderAttachments();
  renderMessages();
  persist(KEYS.active, id);
  renderHistory();
  updateChatTitle();
  closeSidebar();
}
function deleteSession(id) {
  state.sessions = state.sessions.filter((item) => item.id !== id);
  if (state.activeSessionId === id) {
    state.activeSessionId = "";
    state.messages = [];
    newSession();
    return;
  }
  persist(KEYS.sessions, state.sessions);
  renderHistory();
}
function renameSession() {
  const session = state.sessions.find((item) => item.id === state.activeSessionId);
  if (!session) return;
  const name = window.prompt("نام تازه برای این گفتگو:", session.title);
  if (name && name.trim()) {
    session.title = name.trim().slice(0, 60);
    saveActiveSession();
  }
}
function updateChatTitle() {
  const session = state.sessions.find((item) => item.id === state.activeSessionId);
  const title = session?.title || "گفت‌وگوی تازه";
  $("activeChatTitle").textContent = title;
  $("chatHeading").textContent = title;
}
function renderHistory() {
  const list = $("historyList");
  list.replaceChildren();
  $("historyCount").textContent = state.sessions.length.toLocaleString("fa-IR");
  if (!state.sessions.length) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = "هنوز گفت‌وگویی ذخیره نشده";
    list.append(empty);
    return;
  }
  for (const session of state.sessions) {
    const row = document.createElement("div");
    row.className = "history-item" + (session.id === state.activeSessionId ? " active" : "");
    row.dataset.sessionId = session.id;
    const icon = document.createElement("span");
    icon.className = "history-icon";
    icon.textContent = "◌";
    const title = document.createElement("span");
    title.className = "history-name";
    title.textContent = session.title || "گفت‌وگوی تازه";
    const remove = document.createElement("button");
    remove.className = "history-delete";
    remove.type = "button";
    remove.dataset.deleteSession = session.id;
    remove.setAttribute("aria-label", "حذف گفتگو");
    remove.textContent = "×";
    row.append(icon, title, remove);
    list.append(row);
  }
}
function renderMessages() {
  const area = $("chatMessages");
  area.replaceChildren();
  if (!state.messages.length) {
    const empty = document.createElement("div");
    empty.className = "chat-empty";
    const icon = document.createElement("span");
    icon.className = "empty-star";
    icon.textContent = "✳";
    const title = document.createElement("b");
    title.textContent = "از کجا شروع کنیم؟";
    const note = document.createElement("p");
    note.textContent = "یک پرسش بنویس یا فایل PDF و تصویر اضافه کن.";
    empty.append(icon, title, note);
    area.append(empty);
    return;
  }
  for (const message of state.messages) appendMessage(message.role, message.content, false);
  area.scrollTop = area.scrollHeight;
}
function appendMessage(role, content, scroll = true) {
  const empty = $("chatMessages").querySelector(".chat-empty");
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
  if (scroll) $("chatMessages").scrollTop = $("chatMessages").scrollHeight;
  return body;
}
function renderModels() {
  const select = $("modelSelect");
  const current = select.value;
  select.replaceChildren();
  for (const model of state.models) {
    const option = document.createElement("option");
    option.value = model.id;
    option.textContent = model.name + (model.custom ? " · سفارشی" : "");
    select.append(option);
  }
  if (state.models.some((model) => model.id === current)) select.value = current;
  updateModelDescription();
  $("removeModelBtn").disabled = !state.models.find((model) => model.id === select.value)?.custom;
}
function updateModelDescription() {
  const model = state.models.find((item) => item.id === $("modelSelect").value);
  $("modelDescription").textContent = model?.note || "مدل ONNX انتخاب‌شده";
}
function removeSelectedModel() {
  const id = $("modelSelect").value;
  const selected = state.models.find((model) => model.id === id);
  if (!selected?.custom) return;
  state.models = state.models.filter((model) => model.id !== id);
  persist(KEYS.models, state.models.filter((model) => model.custom));
  if (state.pipelineModel === id) {
    state.pipeline = null;
    state.pipelineModel = "";
    state.engine = "";
    $("promptInput").disabled = true;
    setStatus("مدل حذف شد", false);
    syncComposer();
  }
  renderModels();
  log("مدل سفارشی از فهرست حذف شد: " + id, "success");
}
function addCustomModel() {
  const id = $("customModelId").value.trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(id)) {
    log("شناسه باید به شکل owner/model باشد.", "warn");
    $("customModelId").focus();
    return;
  }
  if (state.models.some((model) => model.id === id)) {
    $("modelSelect").value = id;
    $("customModelId").value = "";
    updateModelDescription();
    return;
  }
  state.models.push({ id, name: id.split("/").pop(), note: "مدل سفارشی · بررسی ONNX هنگام بارگذاری", custom: true });
  persist(KEYS.models, state.models.filter((model) => model.custom));
  renderModels();
  $("modelSelect").value = id;
  $("customModelId").value = "";
  log("مدل به فهرست اضافه شد. سازگاری آن هنوز تأیید نشده است: " + id, "success");
}
async function getTransformers() {
  return await import("@huggingface/transformers");
}
async function checkCompatibility(modelId) {
  const { ModelRegistry } = await getTransformers();
  const dtypes = await ModelRegistry.get_available_dtypes(modelId);
  if (!Array.isArray(dtypes) || !dtypes.length) throw new Error("وزن ONNX برای این مدل پیدا نشد.");
  return dtypes;
}
function pickDtype(dtypes, device) {
  const preference = device === "webgpu"
    ? ["q4f16", "fp16", "q4", "q8", "fp32"]
    : ["q4", "q8", "uint8", "int8", "fp32"];
  return preference.find((item) => dtypes.includes(item)) || dtypes[0];
}
async function loadSelectedModel() {
  const modelId = $("modelSelect").value;
  if (!modelId || state.busy) return;
  const selectedMode = $("engineMode").value;
  const engineAlreadyMatches = selectedMode === "cpu" ? state.engine === "wasm" : selectedMode === "gpu" ? state.engine === "webgpu" : !!state.engine;
  if (state.pipeline && state.pipelineModel === modelId && engineAlreadyMatches) {
    log("این مدل از قبل آماده است.", "info");
    return;
  }
  setBusy(true);
  setStatus("در حال بررسی مدل", false);
  setProgress("بررسی فایل‌های مدل در Hugging Face…", 4);
  try {
    const { pipeline, env } = await getTransformers();
    env.allowRemoteModels = true;
    env.useBrowserCache = true;
    if ("useWasmCache" in env) env.useWasmCache = true;
    const dtypes = await checkCompatibility(modelId);
    log("وزن‌های ONNX پیدا شد: " + dtypes.join("، "), "success");
    const mode = $("engineMode").value;
    const progress = (item) => {
      if (!item || !item.status) return;
      if (item.status === "progress") {
        const pct = Number.isFinite(item.progress) ? item.progress : null;
        setProgress("دریافت " + (item.file || "فایل مدل") + (pct === null ? "…" : " · " + Math.round(pct) + "٪"), pct === null ? 12 : Math.max(6, pct));
      } else if (item.status === "done") setProgress("دریافت شد: " + (item.file || "فایل"), 86);
      else if (item.status === "ready") setProgress("راه‌اندازی موتور…", 95);
    };
    let generator = null;
    let activeEngine = "wasm";
    if (mode !== "cpu" && navigator.gpu) {
      try {
        const dtype = pickDtype(dtypes, "webgpu");
        setProgress("راه‌اندازی WebGPU · " + dtype, 8);
        generator = await pipeline("text-generation", modelId, {
          device: "webgpu", dtype, progress_callback: progress
        });
        activeEngine = "webgpu";
      } catch (gpuError) {
        log("GPU آماده نشد؛ مسیر CPU/WASM امتحان می‌شود: " + formatError(gpuError), "warn");
      }
    } else if (mode !== "cpu") {
      log("WebGPU در این مرورگر در دسترس نیست؛ CPU/WASM انتخاب شد.", "warn");
    }
    if (!generator) {
      setProgress("راه‌اندازی CPU/WASM…", 13);
      const dtype = pickDtype(dtypes, "wasm");
      generator = await pipeline("text-generation", modelId, {
        device: "wasm", dtype, progress_callback: progress
      });
      activeEngine = "wasm";
    }
    state.pipeline = generator;
    state.pipelineModel = modelId;
    state.engine = activeEngine;
    $("deviceStatus").textContent = activeEngine === "webgpu" ? "GPU فعال · WebGPU" : "CPU فعال · WASM";
    $("settingsGpuStatus").textContent = navigator.gpu ? "در دسترس" : "در دسترس نیست";
    $("runtimeState").textContent = "مدل آماده گفتگو است";
    $("runtimeState").parentElement.classList.add("ready");
    $("engineBadge").textContent = activeEngine === "webgpu" ? "WebGPU · GPU" : "WASM · CPU";
    $("engineLight").classList.add("active");
    setProgress("مدل آماده است.", 100);
    log("مدل بارگذاری شد: " + modelId + " · " + activeEngine, "success");
    syncComposer();
    $("promptInput").focus();
  } catch (error) {
    state.pipeline = null;
    state.pipelineModel = "";
    state.engine = "";
    $("deviceStatus").textContent = "مدل بارگذاری نشد";
    setStatus("بارگذاری ناموفق", false);
    setProgress("خطا: " + formatError(error), 0);
    log("بارگذاری مدل ناموفق: " + formatError(error), "error");
  } finally {
    setBusy(false);
    syncComposer();
  }
}
function extractMemoryContext() {
  const chunks = state.attachments.filter((file) => file.text).map((file) =>
    "\n\n[متن استخراج‌شده از فایل " + file.name + "]\n" + file.text
  );
  return chunks.join("\n").slice(0, MAX_FILE_TEXT * 2);
}
async function sendMessage(event) {
  event.preventDefault();
  const prompt = $("promptInput").value.trim();
  if ((!prompt && !state.attachments.length) || !state.pipeline || state.busy) return;
  const attachmentContext = extractMemoryContext();
  const userContent = (prompt || "لطفاً فایل پیوست‌شده را بررسی کن.") + (attachmentContext ? "\n\n" + attachmentContext : "");
  $("promptInput").value = "";
  state.attachments = [];
  renderAttachments();
  state.messages.push({ role: "user", content: userContent });
  appendMessage("user", prompt || "فایل پیوست‌شده برای بررسی ارسال شد.");
  const responseBody = appendMessage("assistant", "در حال تولید پاسخ…");
  responseBody.classList.add("typing");
  const generationId = ++state.generationId;
  const messages = [
    { role: "system", content: getSystemPrompt() },
    ...state.messages.slice(-MAX_CONTEXT_MESSAGES)
  ];
  const options = {
    max_new_tokens: Number($("tokenLimit").value) || 160,
    do_sample: true, temperature: 0.7, top_p: 0.9, repetition_penalty: 1.08
  };
  setBusy(true);
  try {
    let output;
    try {
      output = await state.pipeline(messages, options);
    } catch (gpuError) {
      if (state.engine !== "webgpu") throw gpuError;
      log("تولید با GPU خطا داد؛ تلاش مجدد با CPU/WASM…", "warn");
      const { pipeline } = await getTransformers();
      const dtypes = await checkCompatibility(state.pipelineModel);
      state.pipeline = await pipeline("text-generation", state.pipelineModel, {
        device: "wasm", dtype: pickDtype(dtypes, "wasm")
      });
      state.engine = "wasm";
      $("deviceStatus").textContent = "CPU فعال · WASM (مسیر جایگزین)";
      $("engineBadge").textContent = "WASM · CPU";
      log("موتور به CPU/WASM تغییر کرد.", "success");
      output = await state.pipeline(messages, options);
    }
    if (generationId !== state.generationId) return;
    const generated = output?.[0]?.generated_text;
    const last = Array.isArray(generated) ? generated[generated.length - 1] : generated;
    let answer = typeof last === "string" ? last : last?.content || "";
    answer = String(answer).replace(/<\|im_start\|>assistant/g, "").replace(/<\|im_end\|>/g, "").trim();
    if (!answer) answer = "مدل پاسخی تولید نکرد. پیام کوتاه‌تری بفرست یا مدل دیگری را امتحان کن.";
    responseBody.classList.remove("typing");
    responseBody.textContent = answer;
    state.messages.push({ role: "assistant", content: answer });
    log("پاسخ تولید شد · " + answer.length.toLocaleString("fa-IR") + " نویسه", "success");
  } catch (error) {
    responseBody.classList.remove("typing");
    responseBody.textContent = "تولید پاسخ ناموفق بود: " + formatError(error);
    log("خطای تولید پاسخ: " + formatError(error), "error");
  } finally {
    saveActiveSession();
    setBusy(false);
    syncComposer();
    $("chatMessages").scrollTop = $("chatMessages").scrollHeight;
  }
}
async function extractPdf(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const pageLimit = Math.min(pdf.numPages, 20);
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items.map((item) => item.str || "").join(" ");
    if (text.trim()) pages.push("صفحه " + pageNumber + ": " + text.trim());
  }
  if (pdf.numPages > pageLimit) pages.push("… فقط " + pageLimit + " صفحه اول استخراج شد.");
  if (!pages.length) return "متن قابل استخراج در PDF پیدا نشد. اگر فایل اسکن‌شده است، فعلاً آن را به تصویر تبدیل کن و تصویر را جداگانه بارگذاری کن.";
  return pages.join("\n").slice(0, MAX_FILE_TEXT);
}
async function extractImage(file) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("fas+eng", 1, {
    logger: (event) => {
      if (event.status === "recognizing text" && Number.isFinite(event.progress)) {
        $("chatHint").textContent = "استخراج متن تصویر · " + Math.round(event.progress * 100).toLocaleString("fa-IR") + "٪";
      }
    }
  });
  try {
    const result = await worker.recognize(file);
    return (result.data.text || "").trim().slice(0, MAX_FILE_TEXT) || "متنی در تصویر تشخیص داده نشد.";
  } finally {
    await worker.terminate();
    syncComposer();
  }
}
function renderAttachments() {
  const tray = $("attachmentTray");
  tray.replaceChildren();
  tray.classList.toggle("hidden", !state.attachments.length);
  for (const file of state.attachments) {
    const chip = document.createElement("div");
    chip.className = "attachment-chip";
    const label = document.createElement("span");
    label.textContent = (file.type === "pdf" ? "▤ " : "▧ ") + file.name;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "حذف پیوست");
    remove.addEventListener("click", () => {
      state.attachments = state.attachments.filter((item) => item.id !== file.id);
      renderAttachments();
      syncComposer();
    });
    chip.append(label, remove);
    tray.append(chip);
  }
  syncComposer();
}
async function handleFiles(fileList) {
  const files = [...fileList];
  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) {
      log("فایل بزرگ‌تر از ۱۵ مگابایت است و نادیده گرفته شد: " + file.name, "warn");
      continue;
    }
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImage = file.type.startsWith("image/");
    if (!isPdf && !isImage) {
      log("فقط PDF و تصویر پشتیبانی می‌شوند: " + file.name, "warn");
      continue;
    }
    const entry = { id: uid(), name: file.name, type: isPdf ? "pdf" : "image", text: "" };
    state.attachments.push(entry);
    renderAttachments();
    $("chatHint").textContent = "در حال استخراج متن از " + file.name;
    log("استخراج محلی فایل آغاز شد: " + file.name, "info");
    try {
      entry.text = isPdf ? await extractPdf(file) : await extractImage(file);
      log("استخراج فایل انجام شد: " + file.name, "success");
    } catch (error) {
      entry.text = "استخراج متن از این فایل ناموفق بود: " + formatError(error);
      log("خطای فایل " + file.name + ": " + formatError(error), "error");
    }
    renderAttachments();
  }
  $("fileInput").value = "";
  $("chatHint").textContent = state.pipeline ? "فایل آماده است؛ سؤال خود را بنویس" : "فایل آماده است؛ پس از بارگذاری مدل سؤال بپرس";
  syncComposer();
}
function openSidebar() {
  $("sidebar").classList.add("open");
  $("sidebarScrim").classList.add("open");
}
function closeSidebar() {
  $("sidebar").classList.remove("open");
  $("sidebarScrim").classList.remove("open");
}
function checkDevice() {
  const supported = !!navigator.gpu;
  $("deviceStatus").textContent = supported ? "WebGPU شناسایی شد" : "CPU/WASM در دسترس";
  $("settingsGpuStatus").textContent = supported ? "در دسترس" : "در دسترس نیست";
  log(supported ? "WebGPU در این مرورگر شناسایی شد." : "WebGPU موجود نیست؛ از CPU/WASM استفاده می‌شود.", supported ? "success" : "warn");
  if (!window.isSecureContext) log("برای دسترسی به WebGPU باید سایت روی HTTPS یا localhost اجرا شود.", "warn");
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("./sw.js").catch((error) => log("ثبت PWA ناموفق بود: " + formatError(error), "warn"));
  }
}
function restoreState() {
  const storedModels = safeRead(KEYS.models, []);
  state.models = [...PRESETS, ...(Array.isArray(storedModels) ? storedModels.filter((item) => item?.id && item?.custom) : [])];
  state.sessions = safeRead(KEYS.sessions, []);
  if (!Array.isArray(state.sessions)) state.sessions = [];
  state.activeSessionId = safeRead(KEYS.active, "");
  readSettings();
  readMemory();
  renderModels();
  if (state.activeSessionId && state.sessions.some((item) => item.id === state.activeSessionId)) {
    const session = state.sessions.find((item) => item.id === state.activeSessionId);
    state.messages = Array.isArray(session.messages) ? session.messages : [];
  } else {
    state.activeSessionId = uid();
    state.messages = [];
  }
  renderHistory();
  renderMessages();
  updateChatTitle();
}
$("newChatBtn").addEventListener("click", newSession);
$("clearChatBtn").addEventListener("click", newSession);
$("renameChatBtn").addEventListener("click", renameSession);
$("historyList").addEventListener("click", (event) => {
  const remove = event.target.closest("[data-delete-session]");
  if (remove) {
    event.stopPropagation();
    const id = remove.dataset.deleteSession;
    if (window.confirm("این گفتگو حذف شود؟")) deleteSession(id);
    return;
  }
  const row = event.target.closest("[data-session-id]");
  if (row) loadSession(row.dataset.sessionId);
});
$("addModelBtn").addEventListener("click", addCustomModel);
$("removeModelBtn").addEventListener("click", removeSelectedModel);
$("customModelId").addEventListener("keydown", (event) => { if (event.key === "Enter") addCustomModel(); });
$("modelSelect").addEventListener("change", updateModelDescription);
$("loadModelBtn").addEventListener("click", loadSelectedModel);
$("engineMode").addEventListener("change", () => {
  state.settings.engine = $("engineMode").value;
  $("settingsEngine").value = state.settings.engine;
  persist(KEYS.settings, state.settings);
});
$("chatForm").addEventListener("submit", sendMessage);
$("promptInput").addEventListener("input", syncComposer);
$("fileInput").addEventListener("change", (event) => handleFiles(event.target.files));
$("settingsOpenBtn").addEventListener("click", () => setModal("settingsModal", true));
$("topSettingsBtn").addEventListener("click", () => setModal("settingsModal", true));
$("memoryOpenBtn").addEventListener("click", () => { $("memoryInput").value = state.memory; setModal("memoryModal", true); });
$("saveSettingsBtn").addEventListener("click", saveSettings);
$("saveMemoryBtn").addEventListener("click", saveMemory);
$("clearMemoryBtn").addEventListener("click", () => { $("memoryInput").value = ""; });
document.querySelectorAll("[data-close-modal]").forEach((button) => button.addEventListener("click", () => {
  button.closest(".modal-backdrop").classList.add("hidden");
}));
document.querySelectorAll(".modal-backdrop").forEach((modal) => modal.addEventListener("click", (event) => {
  if (event.target === modal) modal.classList.add("hidden");
}));
$("openSidebar").addEventListener("click", openSidebar);
$("closeSidebar").addEventListener("click", closeSidebar);
$("sidebarScrim").addEventListener("click", closeSidebar);
$("logToggle").addEventListener("click", () => $("logDrawer").classList.toggle("open"));
window.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    newSession();
  }
  if (event.key === "Escape") {
    closeSidebar();
    $("settingsModal").classList.add("hidden");
    $("memoryModal").classList.add("hidden");
  }
});
window.addEventListener("beforeunload", saveActiveSession);
restoreState();
checkDevice();
syncComposer();
