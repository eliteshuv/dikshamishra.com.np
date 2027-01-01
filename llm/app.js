const DEFAULT_BRIDGE_URL = "https://drivevault-llm.cinemawatch.workers.dev";
const DEFAULT_COLAB_URL = "https://colab.research.google.com/drive/1H7UZ4gev6D1bfJwlpIT3X1xzbSgCuPi5";

const SYSTEM_PRESETS = {
  uncensored: {
    label: "Direct answers",
    prompt: "You are a direct, highly capable AI assistant. Answer thoroughly, accurately, and concisely without unnecessary disclaimers or lecturing.",
  },
  engineer: {
    label: "Senior Architect",
    prompt: "You are a principal software and ML systems engineer. Give production-grade code, sharp architectural reasoning, and exact terminal commands with zero fluff.",
  },
  research: {
    label: "Deep Research",
    prompt: "You are a rigorous technical researcher. Structure answers with clear hypotheses, mathematical or algorithmic precision, concrete trade-offs, and actionable steps.",
  },
  creative: {
    label: "Creative Writer",
    prompt: "You are a vivid, unconstrained creative writer with strong voice, pacing, and originality.",
  },
  custom: {
    label: "Custom Prompt",
    prompt: "",
  },
};

const CURATED_FALLBACK = [
  {
    id: "qwen3.5-35b-a3b-abliterated",
    name: "Qwen3.5-35B-A3B Abliterated",
    repo: "mradermacher/Huihui-Qwen3.5-35B-A3B-abliterated-GGUF",
    filename: "Huihui-Qwen3.5-35B-A3B-abliterated.Q3_K_S.gguf",
    size_gb: 14.14,
    arch: "MoE (35B total / 3B active)",
    recommended: "T4 GPU Flagship",
  },
  {
    id: "qwen3.5-27b-abliterated",
    name: "Qwen3.5-27B Abliterated",
    repo: "mradermacher/Huihui-Qwen3.5-27B-abliterated-GGUF",
    filename: "Huihui-Qwen3.5-27B-abliterated.Q3_K_M.gguf",
    size_gb: 12.38,
    arch: "Dense 27B",
    recommended: "T4 GPU Dense Powerhouse",
  },
  {
    id: "glm-4.7-flash-abliterated",
    name: "GLM-4.7-Flash 30B-A3B Abliterated",
    repo: "mradermacher/Huihui-GLM-4.7-Flash-abliterated-GGUF",
    filename: "Huihui-GLM-4.7-Flash-abliterated.Q3_K_M.gguf",
    size_gb: 13.39,
    arch: "MoE 30B-A3B Flash",
    recommended: "T4 GPU Fast Coding & Chat",
  },
  {
    id: "qwen3-30b-a3b-abliterated",
    name: "Qwen3-30B-A3B Abliterated",
    repo: "mradermacher/Huihui-Qwen3-30B-A3B-Instruct-2507-abliterated-GGUF",
    filename: "Huihui-Qwen3-30B-A3B-Instruct-2507-abliterated.Q3_K_M.gguf",
    size_gb: 13.70,
    arch: "MoE 30B-A3B",
    recommended: "T4 GPU Speed + Quality",
  },
  {
    id: "deepseek-v4-pro-qwen3.5-9b-uncensored",
    name: "DeepSeek-V4-Pro-Qwen3.5-9B Uncensored",
    repo: "mradermacher/DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic-GGUF",
    filename: "DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic.Q4_K_M.gguf",
    size_gb: 5.38,
    arch: "Dense 9B Heretic",
    recommended: "Ultra-Fast T4 & Best CPU Fallback",
  },
  {
    id: "qwen3-14b-abliterated",
    name: "Qwen3-14B Abliterated",
    repo: "bartowski/huihui-ai_Qwen3-14B-abliterated-GGUF",
    filename: "huihui-ai_Qwen3-14B-abliterated-Q4_K_M.gguf",
    size_gb: 8.38,
    arch: "Dense 14B",
    recommended: "T4 GPU Long Context",
  },
  {
    id: "deepseek-r1-14b-abliterated",
    name: "DeepSeek-R1-Distill-14B Abliterated",
    repo: "mradermacher/DeepSeek-R1-Distill-Qwen-14B-abliterated-v2-GGUF",
    filename: "DeepSeek-R1-Distill-Qwen-14B-abliterated-v2.Q4_K_M.gguf",
    size_gb: 8.37,
    arch: "Dense 14B Reasoning",
    recommended: "T4 GPU Deep Reasoning",
  },
];

// ------------------------------------------------------------------
// State & Persistence
// ------------------------------------------------------------------
const LS = {
  chats: "dv_cloud_chats_v1",
  activeChat: "dv_cloud_active_chat_v1",
  token: "dv_cloud_access_token_v1",
  settings: "dv_cloud_settings_v1",
};

const localStudio = location.origin === "http://127.0.0.1:18787";
// No durable browser storage on the published site.
const memory = new Map();
const ephemeral = {getItem:k=>memory.get(k), setItem:(k,v)=>memory.set(k,v), removeItem:k=>memory.delete(k)};
const prefs = localStudio ? window.localStorage : ephemeral;
const session = localStudio ? window.sessionStorage : ephemeral;
const state = {
  chats: loadJSON(LS.chats, []),
  activeChatId: prefs.getItem(LS.activeChat) || "",
  token: prefs.getItem(LS.token) || "",
  settings: Object.assign(
    {
      mode: localStudio ? "direct" : "bridge", // "bridge" (Cloudflare Worker -> Colab) | "direct" (local DriveVault / custom OpenAI URL)
      engine: "hosted",
      bridgeUrl: DEFAULT_BRIDGE_URL,
      directUrl: localStudio ? location.origin : "http://127.0.0.1:8787",
      directApiKey: "",
      directModel: localStudio ? "" : "qwen3-1.7b",
      preset: "uncensored",
      customSystemPrompt: "",
      temperature: 0.7,
      maxTokens: 2048,
      thinking: false,
      theme: "dark",
    },
    loadJSON(LS.settings, {})
  ),
  status: {
    online: false,
    auth_required: true,
    authorized: false,
    active_model: null,
    hardware: "Connecting...",
    accelerator: "none",
    vram_total_mb: 0,
    vram_used_mb: 0,
    drive_models: [],
    catalog: CURATED_FALLBACK,
    colab_url: DEFAULT_COLAB_URL,
    pull_status: null,
  },
  streaming: false,
  abortCtrl: null,
  vaultTab: "drive",
  authPromptShown: false,
};

state.settings.directApiKey = session.getItem("dv_direct_key") || "";

function loadJSON(key, fallback) {
  try {
    const raw = prefs.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveChats() {
  prefs.setItem(LS.chats, JSON.stringify(state.chats));
  prefs.setItem(LS.activeChat, state.activeChatId);
}

function saveSettings() {
  prefs.setItem(LS.settings, JSON.stringify({...state.settings, directApiKey: ""}));
}

function $(id) {
  return document.getElementById(id);
}

function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

function toast(msg, ms = 3800) {
  const el = $("toast");
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.display = "none"; }, ms);
}

function applyTheme() {
  let t = state.settings.theme;
  if (t === "auto") {
    t = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  document.documentElement.setAttribute("data-theme", t);
  const btn = $("themeBtn");
  if (btn) btn.textContent = t === "light" ? "🌙" : "☀️";
}

// ------------------------------------------------------------------
// Clean Zero-Dependency Markdown Renderer
// ------------------------------------------------------------------
function renderMarkdown(raw) {
  if (!raw) return "";
  const codeBlocks = [];
  let text = String(raw).replace(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push({ lang: lang || "code", code: code.replace(/\n$/, "") });
    return `@@CODEBLOCK_${idx}@@`;
  });

  // Escape HTML before inline formatting
  text = esc(text);

  // Tables
  text = text.replace(
    /(?:^|\n)(\|.+\|\n\|[-:\s|]+\|\n(?:\|.+\|\n?)+)/g,
    (_, tbl) => {
      const rows = tbl.trim().split("\n").map((r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      if (rows.length < 2) return tbl;
      const head = rows[0].map((c) => `<th>${c}</th>`).join("");
      const body = rows.slice(2).map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("");
      return `\n<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>\n`;
    }
  );

  // Headings
  text = text.replace(/^### (.+)$/gm, "<h3>$1</h3>");
  text = text.replace(/^## (.+)$/gm, "<h2>$1</h2>");
  text = text.replace(/^# (.+)$/gm, "<h1>$1</h1>");

  // Blockquotes
  text = text.replace(/^&gt; (.+)$/gm, "<blockquote>$1</blockquote>");

  // Lists
  text = text.replace(/(?:^|\n)((?:[-*] .+(?:\n|$))+)/g, (_, block) => {
    const items = block.trim().split("\n").map((l) => `<li>${l.replace(/^[-*] /, "")}</li>`).join("");
    return `\n<ul>${items}</ul>\n`;
  });
  text = text.replace(/(?:^|\n)((?:\d+\. .+(?:\n|$))+)/g, (_, block) => {
    const items = block.trim().split("\n").map((l) => `<li>${l.replace(/^\d+\. /, "")}</li>`).join("");
    return `\n<ol>${items}</ol>\n`;
  });

  // Inline styles
  text = text.replace(/`([^`\n]+)`/g, "<code>$1</code>");
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

  // Paragraphs
  text = text
    .split(/\n{2,}/)
    .map((p) => {
      const trimmed = p.trim();
      if (!trimmed) return "";
      if (/^<(h[1-3]|ul|ol|blockquote|table)|^@@CODEBLOCK_/.test(trimmed)) return trimmed;
      return `<p>${trimmed.replace(/\n/g, "<br>")}</p>`;
    })
    .join("\n");

  // Restore fenced code blocks
  text = text.replace(/@@CODEBLOCK_(\d+)@@/g, (_, i) => {
    const b = codeBlocks[Number(i)];
    if (!b) return _;
    const safeCode = esc(b.code);
    return `<div class="code-wrap"><div class="code-head"><span>${esc(b.lang)}</span><button class="code-copy" data-copy="${encodeURIComponent(b.code)}">Copy</button></div><pre><code>${safeCode}</code></pre></div>`;
  });

  return text;
}

function splitThinking(content, reasoningProp) {
  let thinking = reasoningProp || "";
  let answer = content || "";
  const m = answer.match(/^<think>([\s\S]*?)(?:<\/think>|$)([\s\S]*)$/);
  if (m) {
    thinking = (thinking ? thinking + "\n" : "") + m[1].trim();
    answer = m[2].trimStart();
  }
  return { thinking: thinking.trim(), answer };
}

// ------------------------------------------------------------------
// Bridge / Direct API Helpers
// ------------------------------------------------------------------
function authHeaders(extra = {}) {
  const h = { ...extra };
  if (state.settings.mode === "bridge") {
    if (state.token) h["X-Access-Token"] = state.token;
  } else if (state.settings.directApiKey) {
    h["X-API-Key"] = state.settings.directApiKey;
    h["Authorization"] = `Bearer ${state.settings.directApiKey}`;
  }
  return h;
}

function hosted() {
  return state.settings.mode === "bridge" && state.settings.engine === "hosted";
}

let statusVersion = 0;
async function pollStatus(quiet = true) {
  const version = ++statusVersion;
  if (state.settings.mode === "direct") {
    const base = state.settings.directUrl.replace(/\/+$/, "").replace(/\/v1$/, "");
    try {
      const options = {headers: authHeaders(), signal: AbortSignal.timeout(5000)};
      const models = await fetch(base + "/v1/models", options);
      let model = state.settings.directModel;
      let gateway = false;
      if (models.ok) {
        const list = (await models.json()).data || [];
        model ||= list[0]?.id;
      } else if (models.status === 404) {
        const r = await fetch(base + "/v1/llm/models", options);
        if (!r.ok) throw new Error("DriveVault HTTP " + r.status);
        const list = (await r.json()).models;
        model ||= list[0]?.model_id;
        if (!list.some(m => m.model_id === model)) throw new Error("Model missing from vault");
        gateway = true;
      } else throw new Error("Models HTTP " + models.status);
      if (!model) throw new Error("No model available");
      if (version !== statusVersion) return;
      Object.assign(state.status, {online:true, authorized:true, auth_required:false,
        active_model:model, gateway, hardware:new URL(base).host,
        accelerator:gateway ? "DriveVault" : "Direct", vram_total_mb:0, drive_models:[]});
    } catch (err) {
      if (version !== statusVersion) return;
      state.status.online = false;
      state.status.hardware = err.message;
    }
    renderStatusUI();
    return;
  }

  try {
    const url = `${state.settings.bridgeUrl.replace(/\/+$/, "")}/api/status`;
    const r = await fetch(url, { headers: authHeaders(), signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    if (version !== statusVersion) return;
    state.status = {
      ...state.status,
      ...data,
      catalog: (data.catalog && data.catalog.length) ? data.catalog : CURATED_FALLBACK,
      colab_url: data.colab_url || DEFAULT_COLAB_URL,
    };
    if (hosted()) {
      Object.assign(state.status, {
        online: !!data.hosted_models?.length, active_model: data.hosted_models?.[0],
        hardware: "Workers AI", accelerator: "Cloudflare", vram_total_mb: 0,
        batch_chat: false, authorized: data.can_manage === true, auth_required: true
      });
    }
    renderStatusUI();

    if (state.status.auth_required && !state.status.authorized && !state.authPromptShown) {
      state.authPromptShown = true;
      $("authModal").classList.add("open");
    }
  } catch (err) {
    if (version !== statusVersion) return;
    Object.assign(state.status, {online:false, authorized:false, hardware:"Bridge unreachable"});
    renderStatusUI();
    if (!quiet) toast("Bridge status error: " + err.message);
  }
}

function renderStatusUI() {
  const s = state.status;
  const pill = $("statusPill");
  const pillTxt = $("statusText");
  const modelChip = $("activeModelChip");
  const hwChip = $("hwChip");
  const banner = $("standbyBanner");
  const colabLinks = document.querySelectorAll(".colab-launch-link");

  const direct = state.settings.mode === "direct";
  $("vaultBtn").style.display = direct || hosted() ? "none" : "";
  $("vaultMiniBtn").style.display = direct || hosted() ? "none" : "";
  colabLinks.forEach(a => a.style.display = direct || hosted() ? "none" : "");
  banner.querySelector("span").textContent = direct
    ? "Direct endpoint unavailable. Check the server and Settings. " + s.hardware
    : s.hardware === "Bridge unreachable" ? "Cannot reach the bridge. Check your connection and bridge URL."
    : hosted() ? "Connecting to Cloudflare Workers AI…"
    : "Cloud runtime in standby. Start an eligible runtime in Colab or choose a direct server in Settings.";
  const colabUrl = s.colab_url || DEFAULT_COLAB_URL;
  colabLinks.forEach((a) => { a.href = colabUrl; });

  if (s.online) {
    pill.className = "status-pill online";
    pillTxt.textContent = direct ? "DIRECT ONLINE" : "CLOUD ONLINE";
    modelChip.textContent = s.active_model || "No model loaded";
    modelChip.style.display = "inline-flex";
    const vram = s.vram_total_mb
      ? `${(s.vram_used_mb / 1024).toFixed(1)} / ${(s.vram_total_mb / 1024).toFixed(1)} GB VRAM`
      : s.hardware;
    hwChip.textContent = `${s.accelerator || s.hardware} · ${vram}`;
    hwChip.style.display = "inline-flex";
    banner.classList.remove("show");
  } else {
    pill.className = "status-pill standby";
    pillTxt.textContent = "STANDBY";
    modelChip.style.display = "none";
    hwChip.style.display = "none";
    banner.classList.add("show");
  }

  if (hosted()) {
    $("vaultMiniCount").textContent = s.authorized && s.remaining != null
      ? Math.max(0, s.remaining).toLocaleString() + " / " + s.daily_cap.toLocaleString() + " neurons left"
      : "Cloudflare Workers AI";
    $("vaultMiniSub").textContent = "Studio budget · Resets at 00:00 UTC";
    return;
  }
  // Sidebar vault mini card
  const savedCount = (s.drive_models || []).length;
  $("vaultMiniCount").textContent = savedCount ? `${savedCount} model${savedCount > 1 ? "s" : ""} in 5 TB Drive` : "5 TB Drive Ready";
  $("vaultMiniSub").textContent = s.online
    ? `Active: ${s.active_model || "none"}`
    : "Connect a runtime in website mode";

  if (direct) {
    $("vaultMiniCount").textContent = "Direct connection";
    $("vaultMiniSub").textContent = s.hardware;
    return;
  }
  if ($("vaultModal").classList.contains("open") && state.vaultTab !== "custom") {
    renderVaultModalBody();
  }
}

// ------------------------------------------------------------------
// Chat Management
// ------------------------------------------------------------------
function getActiveChat() {
  let c = state.chats.find((x) => x.id === state.activeChatId);
  if (!c) {
    c = createChat(false);
  }
  return c;
}

function createChat(render = true) {
  const c = {
    id: "c_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title: "New Chat",
    messages: [],
    updatedAt: Date.now(),
  };
  state.chats.unshift(c);
  state.activeChatId = c.id;
  saveChats();
  if (render) {
    renderSidebar();
    renderMessages();
    closeMobileSidebar();
    $("promptInput").focus();
  }
  return c;
}

function deleteChat(id, ev) {
  if (ev) ev.stopPropagation();
  state.chats = state.chats.filter((c) => c.id !== id);
  if (state.activeChatId === id) {
    state.activeChatId = state.chats[0]?.id || "";
  }
  saveChats();
  renderSidebar();
  renderMessages();
}

function renderSidebar() {
  const q = ($("chatSearch").value || "").trim().toLowerCase();
  const list = $("chatList");
  const filtered = state.chats.filter((c) => !q || c.title.toLowerCase().includes(q));
  if (!filtered.length) {
    list.innerHTML = `<div style="padding:14px; color:var(--muted); font-size:12.5px;">No conversations yet.</div>`;
    return;
  }
  list.innerHTML = filtered
    .map(
      (c) => `
      <div class="chat-item ${c.id === state.activeChatId ? "active" : ""}" data-chat-id="${esc(c.id)}">
        <span class="chat-item-title">${esc(c.title)}</span>
        <button class="chat-del" title="Delete chat" data-del-id="${esc(c.id)}">✕</button>
      </div>`
    )
    .join("");
}

function renderMessages() {
  const chat = state.chats.find((c) => c.id === state.activeChatId);
  const box = $("messages");
  if (!chat || !chat.messages.length) {
    box.innerHTML = `
      <div class="welcome">
        <h1>DriveVault Cloud LLM Studio</h1>
        <p>${hosted() ? "Qwen3.8 27B runs on Cloudflare. Export your chat before reloading or closing the page." : state.settings.mode === "direct" ? "Messages go to your selected server. Chat history stays in this browser." : "Use models from your Google Drive vault on a connected cloud runtime."}</p>
        <div class="starter-grid">
          <div class="starter-card" data-starter="Explain Mixture-of-Experts (MoE) vs Dense LLMs like I'm an engineer, and why Qwen3.5-35B-A3B flies on a T4 GPU.">
            <b>⚡ MoE vs Dense Architecture</b>
            <span>How 35B-A3B runs fast on a single T4 GPU</span>
          </div>
          <div class="starter-card" data-starter="Write a clean, production-ready Python async rate limiter using a token bucket with unit tests.">
            <b>💻 Production Code</b>
            <span>Async token bucket rate limiter in Python</span>
          </div>
          <div class="starter-card" data-starter="Compare uncensored abliterated Qwen3.5-35B-A3B, Qwen3.5-27B, GLM-4.7-Flash, and DeepSeek-V4-Pro-9B for coding, research, and writing.">
            <b>🧠 Model Shootout</b>
            <span>Pick the best model for your task</span>
          </div>
          <div class="starter-card" data-starter="Give me a sharp, zero-fluff architecture checklist for turning a hobby web app into a resilient distributed service.">
            <b>🚀 System Design</b>
            <span>Direct engineering checklist, no filler</span>
          </div>
        </div>
      </div>`;
    return;
  }

  box.innerHTML = chat.messages.map((m, idx) => renderOneMessage(m, idx)).join("");
  scrollBottom();
}

function renderOneMessage(m, idx) {
  const isUser = m.role === "user";
  const avatar = isUser ? "You" : "⚡";
  if (isUser) {
    return `
      <div class="msg user" data-msg-idx="${idx}">
        <div class="avatar">${avatar}</div>
        <div class="bubble"><div class="md">${renderMarkdown(m.content)}</div></div>
      </div>`;
  }

  const { thinking, answer } = splitThinking(m.content, m.reasoning);
  const thinkHtml = thinking
    ? `<details class="think-box"${!answer ? " open" : ""}><summary>Thought Process (${thinking.length} chars)</summary><div class="think-body">${esc(thinking)}</div></details>`
    : "";
  const bodyHtml = answer
    ? `<div class="md">${renderMarkdown(answer)}</div>`
    : m.streaming
      ? `<div class="md" style="color:var(--muted)">Generating...</div>`
      : `<div class="md" style="color:var(--muted)">(empty response)</div>`;
  const meta = m.meta ? `<div class="msg-meta">${esc(m.meta)}</div>` : "";

  return `
    <div class="msg assistant" data-msg-idx="${idx}">
      <div class="avatar">${avatar}</div>
      <div class="bubble">${thinkHtml}${bodyHtml}${meta}</div>
    </div>`;
}

function scrollBottom() {
  const wrap = $("messagesWrap");
  wrap.scrollTop = wrap.scrollHeight;
}

// ------------------------------------------------------------------
// Streaming SSE Chat Completion
// ------------------------------------------------------------------
// Keep job IDs in POST bodies. Offsets make retrying a lost batch safe.
async function batchChat(payload, signal, onEvent) {
  const base = state.settings.bridgeUrl.replace(/\/+$/, "");
  const headers = authHeaders({"Content-Type": "application/json"});
  async function post(path, data, abort) {
    const response = await fetch(base + path, {method:"POST", headers, body:JSON.stringify(data), signal:abort});
    if (response.status === 401) $("authModal").classList.add("open");
    const body = await response.json();
    if (!response.ok) throw new Error(body.detail || body.error || "Runtime error");
    return body;
  }
  const {job} = await post("/api/generate", payload, signal);
  let offset = 0;
  try {
    while (true) {
      let batch;
      try {
        batch = await post("/api/result", {job, offset}, signal);
      } catch (err) {
        if (signal.aborted || !(err instanceof TypeError)) throw err;
        batch = await post("/api/result", {job, offset}, signal);
      }
      for (const event of batch.events) onEvent(event);
      if (batch.error) throw new Error(batch.error);
      if (batch.done) break;
      offset = batch.offset;
      await new Promise(resolve => setTimeout(resolve, 180));
    }
  } finally {
    post("/api/result", {job, cancel:true}, AbortSignal.timeout(5000)).catch(() => {});
  }
}

async function sendPrompt(overrideText = null) {
  if (state.streaming) return;
  const input = $("promptInput");
  const text = (overrideText ?? input.value).trim();
  if (!text) return;

  if (state.settings.mode === "bridge" && state.status.auth_required && !state.status.authorized) {
    $("authModal").classList.add("open");
    return;
  }
  if (state.settings.mode === "bridge" && state.status.online && !state.status.active_model) {
    toast("No model active. Check the model vault.");
    return;
  }
  if (!state.status.online) {
    toast(state.settings.mode === "direct" ? "Check your direct server in Settings." : "Cloud engine is in standby — enable WEBSITE_MODE on an eligible runtime.");
    return;
  }

  const chat = getActiveChat();
  const destination = state.settings.mode === "bridge" ? state.settings.bridgeUrl + "/" + state.settings.engine : state.settings.directUrl;
  if (chat.messages.length && chat.destination !== destination &&
      !confirm("Send this chat history to " + destination + "? Cancel to keep it here and start a new chat.")) {
    createChat();
    return;
  }
  chat.destination = destination;
  if (!chat.messages.length) {
    chat.title = text.slice(0, 48) + (text.length > 48 ? "…" : "");
  }

  input.value = "";
  autoGrow(input);

  chat.messages.push({ role: "user", content: text });
  const assistantMsg = { role: "assistant", content: "", reasoning: "", streaming: true, meta: "" };
  chat.messages.push(assistantMsg);
  chat.updatedAt = Date.now();
  saveChats();
  renderSidebar();
  renderMessages();

  const presetObj = SYSTEM_PRESETS[state.settings.preset] || SYSTEM_PRESETS.uncensored;
  const sysPrompt = state.settings.preset === "custom" ? state.settings.customSystemPrompt : presetObj.prompt;
  const apiMessages = [];
  if (sysPrompt && sysPrompt.trim()) {
    apiMessages.push({ role: "system", content: sysPrompt.trim() });
  }
  for (const m of chat.messages.slice(0, -1)) {
    apiMessages.push({ role: m.role, content: m.content });
  }

  const endpoint = hosted() ? state.settings.bridgeUrl.replace(/\/+$/, "") + "/api/hosted" :
    state.settings.mode === "bridge"
      ? `${state.settings.bridgeUrl.replace(/\/+$/, "")}/api/chat`
      : `${state.settings.directUrl.replace(/\/+$/, "").replace(/\/v1$/, "")}/v1/chat/completions`;

  const payload = {
    model: state.status.active_model || state.settings.directModel || "active",
    messages: apiMessages,
    max_tokens: Number(state.settings.maxTokens || 2048),
    temperature: Number(state.settings.temperature ?? 0.7),
    stream: state.settings.mode === "bridge" || !state.status.gateway,
    chat_template_kwargs: { enable_thinking: Boolean(state.settings.thinking) },
    enable_thinking: Boolean(state.settings.thinking),
  };

  if (state.settings.mode === "direct" && !state.status.gateway) {
    delete payload.enable_thinking;
    if (state.settings.directUrl !== location.origin) delete payload.chat_template_kwargs;
  }
  state.streaming = true;
  state.abortCtrl = new AbortController();
  updateComposerButtons();

  const t0 = performance.now();
  let tokenChunks = 0;

  try {
    const onEvent = (obj) => {
      const delta = obj.choices?.[0]?.delta || {};
      if (delta.reasoning_content) {
        assistantMsg.reasoning += delta.reasoning_content;
        tokenChunks++;
      }
      if (delta.content) {
        assistantMsg.content += delta.content;
        tokenChunks++;
      }
      if (obj.timings?.predicted_per_second) {
        assistantMsg._tps = obj.timings.predicted_per_second;
      }
    };
    if (state.settings.mode === "bridge" && state.status.batch_chat) {
      await batchChat(payload, state.abortCtrl.signal, event => {
        onEvent(event);
        if (chat.id === state.activeChatId) patchLastAssistantMessage(assistantMsg, chat.messages.length - 1);
      });
    } else {
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
        signal: state.abortCtrl.signal,
      });

      if (resp.status === 401 && state.settings.mode === "bridge") {
        $("authModal").classList.add("open");
        throw new Error("Session locked — enter your access passcode.");
      }
      if (!resp.ok) {
        let errText = `HTTP ${resp.status}`;
        try {
          const j = await resp.json();
          errText = j.error?.message || j.error || j.detail || errText;
        } catch {}
        throw new Error(errText);
      }

      const ct = resp.headers.get("content-type") || "";
      if (ct.includes("text/event-stream") && resp.body) {
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        let lastPaint = 0;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() || "";

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const dataStr = line.slice(5).trim();
            if (!dataStr || dataStr === "[DONE]") continue;
            try {
              const obj = JSON.parse(dataStr);
              onEvent(obj);
            } catch {}
          }

          const now = performance.now();
          if (now - lastPaint > 45) {
            lastPaint = now;
            patchLastAssistantMessage(assistantMsg, chat.messages.length - 1);
          }
        }
      } else {
        const data = await resp.json();
        tokenChunks = data.usage?.completion_tokens || 0;
        if (data.choices?.[0]?.finish_reason === "length") toast("Output limit reached. Increase tokens in Settings.");
        const msg = data.choices?.[0]?.message || {};
        assistantMsg.content = msg.content || "";
        assistantMsg.reasoning = msg.reasoning_content || "";
        assistantMsg._tps = data.drivevault?.tokens_per_sec || data.timings?.predicted_per_second || 0;
      }

    }
    if (!assistantMsg.content && !assistantMsg.reasoning) throw new Error("No answer received. Check the runtime and retry.");
    const elapsedSec = Math.max(0.05, (performance.now() - t0) / 1000);
    const tps = assistantMsg._tps
      ? Number(assistantMsg._tps).toFixed(1)
      : (tokenChunks / elapsedSec).toFixed(1);
    assistantMsg.meta = `${state.status.active_model || "LLM"} · ${tps} tok/s · ${elapsedSec.toFixed(1)}s`;
  } catch (err) {
    if (err.name === "AbortError") {
      assistantMsg.meta = "Generation stopped";
    } else {
      assistantMsg.content += `\n\n> **Error:** ${err.message}`;
      assistantMsg.meta = "Failed";
      toast(err.message);
    }
  } finally {
    assistantMsg.streaming = false;
    state.streaming = false;
    state.abortCtrl = null;
    updateComposerButtons();
    saveChats();
    if (hosted()) pollStatus();
    patchLastAssistantMessage(assistantMsg, chat.messages.length - 1);
  }
}

function patchLastAssistantMessage(msg, idx) {
  const current = state.chats.find(c => c.id === state.activeChatId);
  if (current?.messages[idx] !== msg) return;
  const existing = document.querySelector(`.msg[data-msg-idx="${idx}"]`);
  if (!existing) {
    renderMessages();
    return;
  }
  const tmp = document.createElement("div");
  tmp.innerHTML = renderOneMessage(msg, idx).trim();
  existing.replaceWith(tmp.firstElementChild);
  scrollBottom();
}

function updateComposerButtons() {
  $("sendBtn").style.display = state.streaming ? "none" : "inline-flex";
  $("stopBtn").style.display = state.streaming ? "inline-flex" : "none";
}

// ------------------------------------------------------------------
// 5 TB Google Drive Model Vault Modal
// ------------------------------------------------------------------
function openVaultModal() {
  if (state.settings.mode !== "bridge") return;
  if (state.status.can_manage === false) {
    $("authModal").classList.add("open");
    return;
  }
  $("vaultModal").classList.add("open");
  renderVaultModalBody();
  pollStatus(true);
}

function renderVaultModalBody() {
  const s = state.status;
  const body = $("vaultBody");
  const driveModels = s.drive_models || [];
  const catalog = s.catalog || CURATED_FALLBACK;
  const pullSt = s.pull_status;

  let pullBanner = "";
  if (pullSt && ["downloading", "loading"].includes(pullSt.state)) {
    pullBanner = `<div class="model-card" style="border-color:var(--accent)"><div><b>Preparing model…</b><small>${esc(pullSt.repo)} / ${esc(pullSt.filename)}</small></div><span class="chip">In Progress</span></div>`;
  } else if (pullSt && pullSt.state === "error") {
    pullBanner = `<div class="model-card" style="border-color:var(--danger)"><div><b>Model operation failed</b><small>${esc(pullSt.error || "")}</small></div></div>`;
  }

  if (state.vaultTab === "drive") {
    if (!s.online) {
      body.innerHTML = `${pullBanner}<div style="color:var(--text-2); font-size:13.5px;">Cloud runtime is in standby. Enable <b>WEBSITE_MODE</b> on an eligible runtime to view and hot-switch models stored in your <code>MyDrive/DriveVaultDB/llm_models/</code> folder.</div>`;
      return;
    }
    if (!driveModels.length) {
      body.innerHTML = `${pullBanner}<div style="color:var(--muted)">No GGUF models detected in <code>DriveVaultDB/llm_models/</code> yet. Switch to the <b>Top Uncensored Catalog</b> tab to pull one straight into your 5 TB Drive!</div>`;
      return;
    }
    body.innerHTML =
      pullBanner +
      driveModels
        .map(
          (m) => `
        <div class="model-card ${m.active ? "active" : ""}">
          <div class="model-card-info">
            <b>${esc(m.name)}</b>
            <small>${esc(m.filename)} · ${m.size_gb} GB in 5 TB Google Drive</small>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            ${
              m.active
                ? `<span class="status-pill online"><span class="dot"></span>ACTIVE</span>`
                : `<button class="btn btn-primary" data-switch-file="${esc(m.filename)}" data-switch-name="${esc(m.name)}">Load on GPU</button>
                   <button class="btn btn-danger" data-del-file="${esc(m.filename)}">Delete</button>`
            }
          </div>
        </div>`
        )
        .join("");
    return;
  }

  if (state.vaultTab === "catalog") {
    const storedNames = new Set(driveModels.map((m) => m.filename));
    body.innerHTML =
      pullBanner +
      catalog
        .map((m) => {
          const isSaved = storedNames.has(m.filename);
          const isActive = s.active_model === m.name;
          return `
          <div class="model-card ${isActive ? "active" : ""}">
            <div class="model-card-info">
              <b>${esc(m.name)}</b>
              <small>${esc(m.arch || "")} · ${m.size_gb} GB · ${esc(m.recommended || "")}</small>
            </div>
            <div style="display:flex; gap:8px; align-items:center;">
              ${
                isActive
                  ? `<span class="status-pill online"><span class="dot"></span>ACTIVE</span>`
                  : isSaved
                    ? `<button class="btn btn-primary" data-switch-file="${esc(m.filename)}" data-switch-name="${esc(m.name)}">Load from Drive</button>`
                    : `<button class="btn btn-ghost" ${!s.online ? "disabled" : ""} data-pull-repo="${esc(m.repo)}" data-pull-file="${esc(m.filename)}" data-pull-name="${esc(m.name)}">Pull to 5 TB Drive &amp; Load</button>`
              }
            </div>
          </div>`;
        })
        .join("");
    return;
  }

  // Custom HF Puller tab
  body.innerHTML = `
    ${pullBanner}
    <p style="margin:0; color:var(--text-2); font-size:13px;">Download any GGUF from Hugging Face directly into your <strong>5 TB Google Drive</strong> at Colab datacenter speed (0 bytes touch your laptop).</p>
    <div class="field">
      <label>Hugging Face Repo ID</label>
      <input id="customRepoInput" placeholder="e.g. mradermacher/Huihui-Qwen3.5-35B-A3B-abliterated-GGUF" />
    </div>
    <div class="field">
      <label>Exact .gguf Filename</label>
      <input id="customFileInput" placeholder="e.g. Huihui-Qwen3.5-35B-A3B-abliterated.Q3_K_S.gguf" />
    </div>
    <div style="display:flex; gap:10px; justify-content:flex-end;">
      <button class="btn btn-primary" id="customPullBtn" ${!s.online ? "disabled" : ""}>Download to 5 TB Drive &amp; Load</button>
    </div>`;
}

async function switchModel(filename, name, repo = "") {
  try {
    toast(`Loading ${name} on the runtime...`, 8000);
    const r = await fetch(`${state.settings.bridgeUrl.replace(/\/+$/, "")}/api/models/switch`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ filename, name, repo }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || d.detail || `HTTP ${r.status}`);
    if (d.started) toast("Loading model. Follow progress in the vault.");
    else toast(`Switched active model to ${d.active_model} (${d.accelerator})`);
    await pollStatus(true);
  } catch (err) {
    toast("Model switch failed: " + err.message, 6000);
  }
}

async function pullModelToDrive(repo, filename, name) {
  try {
    toast(`Downloading ${name} directly into your 5 TB Google Drive...`, 6000);
    const r = await fetch(`${state.settings.bridgeUrl.replace(/\/+$/, "")}/api/models/pull`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ repo, filename, name, auto_load: true }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || d.detail || `HTTP ${r.status}`);
    toast("Download started on Colab -> 5 TB Drive! Status will update automatically.");
    await pollStatus(true);
  } catch (err) {
    toast("Pull failed: " + err.message, 6000);
  }
}

async function deleteDriveModel(filename) {
  if (!confirm(`Delete ${filename} from your 5 TB Google Drive?`)) return;
  try {
    const r = await fetch(`${state.settings.bridgeUrl.replace(/\/+$/, "")}/api/models/delete`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ filename }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || d.detail || `HTTP ${r.status}`);
    toast(`Deleted ${filename} from Drive.`);
    await pollStatus(true);
  } catch (err) {
    toast("Delete failed: " + err.message);
  }
}

// ------------------------------------------------------------------
// Passcode Auth & Settings Modals
// ------------------------------------------------------------------
async function submitPasscode() {
  const pass = $("passcodeInput").value.trim();
  if (!pass) return;
  $("authError").textContent = "";
  try {
    const r = await fetch(`${state.settings.bridgeUrl.replace(/\/+$/, "")}/api/auth/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode: pass }),
    });
    const d = await r.json();
    if (!r.ok || !d.ok) {
      $("authError").textContent = d.error || "Incorrect passcode";
      return;
    }
    state.token = d.token;
    prefs.setItem(LS.token, d.token);
    $("passcodeInput").value = "";
    $("authModal").classList.remove("open");
    toast("Unlocked! Connected to DriveVault Cloud LLM.");
    await pollStatus(true);
  } catch (err) {
    $("authError").textContent = "Could not reach bridge: " + err.message;
  }
}

function openSettingsModal() {
  const st = state.settings;
  $("setEngine").value = st.engine;
  $("setMode").value = st.mode;
  $("setBridgeUrl").value = st.bridgeUrl;
  $("setDirectUrl").value = st.directUrl;
  $("setDirectKey").value = st.directApiKey;
  $("setDirectModel").value = st.directModel;
  $("setTemp").value = st.temperature;
  $("setMaxTokens").value = st.maxTokens;
  $("setCustomSys").value = st.customSystemPrompt;
  toggleModeFields();
  $("settingsModal").classList.add("open");
}

function toggleModeFields() {
  const isDirect = $("setMode").value === "direct";
  $("directFields").style.display = isDirect ? "flex" : "none";
  $("bridgeFields").style.display = isDirect ? "none" : "flex";
}

function saveSettingsFromModal() {
  if (state.streaming) return toast("Stop generation before changing the connection.");
  state.settings.engine = $("setEngine").value;
  const oldBridge = state.settings.bridgeUrl;
  state.settings.mode = $("setMode").value;
  state.settings.bridgeUrl = $("setBridgeUrl").value.trim() || DEFAULT_BRIDGE_URL;
  if (oldBridge !== state.settings.bridgeUrl) {
    state.token = "";
    prefs.removeItem(LS.token);
  }
  state.authPromptShown = false;
  state.status.online = false;
  state.status.authorized = false;
  if ($("setDirectUrl").value.trim() !== state.settings.directUrl &&
      $("setDirectKey").value === state.settings.directApiKey) $("setDirectKey").value = "";
  state.settings.directUrl = $("setDirectUrl").value.trim() || "http://127.0.0.1:8787";
  state.settings.directApiKey = $("setDirectKey").value.trim();
  session.setItem("dv_direct_key", state.settings.directApiKey);
  state.settings.directModel = $("setDirectModel").value.trim();
  state.settings.temperature = Math.min(2, Math.max(0, Number($("setTemp").value || 0.7)));
  state.settings.maxTokens = Math.min(4096, Math.max(64, Number($("setMaxTokens").value || 2048)));
  state.settings.customSystemPrompt = $("setCustomSys").value;
  saveSettings();
  $("settingsModal").classList.remove("open");
  renderMessages();
  renderStatusUI();
  toast("Settings saved.");
  pollStatus(false);
}

function exportActiveChat() {
  const c = state.chats.find((x) => x.id === state.activeChatId);
  if (!c || !c.messages.length) return toast("Nothing to export yet.");
  const md = `# ${c.title}\n\n` + c.messages.map((m) => `## ${m.role.toUpperCase()}\n\n${m.content}`).join("\n\n---\n\n");
  const blob = new Blob([md], { type: "text/markdown" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${c.title.replace(/[^a-z0-9]+/gi, "_").slice(0, 40)}.md`;
  a.click();
}

function autoGrow(el) {
  el.style.height = "auto";
  el.style.height = Math.min(200, Math.max(44, el.scrollHeight)) + "px";
}

function closeMobileSidebar() {
  $("sidebar").classList.remove("open");
  $("scrim").classList.remove("open");
}

// ------------------------------------------------------------------
// Event Wiring & Bootstrap
// ------------------------------------------------------------------
function init() {
  if (!localStudio) {
    $("setMode").querySelector('[value="direct"]').remove();
    $("setMode").parentElement.style.display = "none";
    $("setBridgeUrl").style.display = "none";
    $("setBridgeUrl").previousElementSibling.style.display = "none";
  }
  if (localStudio) document.querySelectorAll(".sublinks a").forEach(a => a.href = "https://dikshamishra.com.np" + a.pathname);
  applyTheme();

  // Preset selector
  const presetSel = $("presetSelect");
  presetSel.innerHTML = Object.entries(SYSTEM_PRESETS)
    .map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`)
    .join("");
  presetSel.value = state.settings.preset;
  presetSel.addEventListener("change", () => {
    state.settings.preset = presetSel.value;
    saveSettings();
  });

  // Thinking toggle
  const thinkBtn = $("thinkingToggle");
  const syncThink = () => thinkBtn.classList.toggle("on", Boolean(state.settings.thinking));
  syncThink();
  thinkBtn.addEventListener("click", () => {
    state.settings.thinking = !state.settings.thinking;
    saveSettings();
    syncThink();
  });

  // Sidebar & Mobile Drawer
  $("newChatBtn").addEventListener("click", () => createChat(true));
  $("mobileMenuBtn").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
    $("scrim").classList.toggle("open");
  });
  $("scrim").addEventListener("click", closeMobileSidebar);
  $("chatSearch").addEventListener("input", renderSidebar);
  $("chatList").addEventListener("click", (e) => {
    const del = e.target.closest("[data-del-id]");
    if (del) return deleteChat(del.dataset.delId, e);
    const item = e.target.closest("[data-chat-id]");
    if (item) {
      state.activeChatId = item.dataset.chatId;
      saveChats();
      renderSidebar();
      renderMessages();
      closeMobileSidebar();
    }
  });

  // Topbar actions
  $("themeBtn").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme");
    state.settings.theme = cur === "light" ? "dark" : "light";
    saveSettings();
    applyTheme();
  });
  $("vaultBtn").addEventListener("click", openVaultModal);
  $("vaultMiniBtn").addEventListener("click", openVaultModal);
  $("settingsBtn").addEventListener("click", openSettingsModal);
  $("exportBtn").addEventListener("click", exportActiveChat);

  // Composer
  const promptInput = $("promptInput");
  promptInput.addEventListener("input", () => autoGrow(promptInput));
  promptInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendPrompt();
    }
  });
  $("sendBtn").addEventListener("click", () => sendPrompt());
  $("stopBtn").addEventListener("click", () => {
    if (state.abortCtrl) state.abortCtrl.abort();
  });

  // Messages delegated clicks (starter cards + copy buttons)
  $("messages").addEventListener("click", (e) => {
    const card = e.target.closest("[data-starter]");
    if (card) {
      sendPrompt(card.dataset.starter);
      return;
    }
    const copy = e.target.closest("[data-copy]");
    if (copy) {
      navigator.clipboard.writeText(decodeURIComponent(copy.dataset.copy)).then(() => {
        copy.textContent = "Copied!";
        setTimeout(() => { copy.textContent = "Copy"; }, 1400);
      });
    }
  });

  // Vault Modal Tabs & Actions
  document.querySelectorAll("[data-vault-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-vault-tab]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.vaultTab = btn.dataset.vaultTab;
      renderVaultModalBody();
    });
  });

  $("vaultBody").addEventListener("click", (e) => {
    const sw = e.target.closest("[data-switch-file]");
    if (sw) return switchModel(sw.dataset.switchFile, sw.dataset.switchName);
    const pull = e.target.closest("[data-pull-repo]");
    if (pull) return pullModelToDrive(pull.dataset.pullRepo, pull.dataset.pullFile, pull.dataset.pullName);
    const del = e.target.closest("[data-del-file]");
    if (del) return deleteDriveModel(del.dataset.delFile);
    if (e.target.id === "customPullBtn") {
      const repo = $("customRepoInput").value.trim();
      const file = $("customFileInput").value.trim();
      if (!repo || !file) return toast("Enter both Repo ID and .gguf filename");
      pullModelToDrive(repo, file, file.replace(/\.gguf$/i, ""));
    }
  });

  // Auth & Settings modals
  $("unlockBtn").addEventListener("click", submitPasscode);
  $("passcodeInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitPasscode();
  });
  $("setDirectUrl").addEventListener("input", () => { $("setDirectKey").value = ""; });
  $("setMode").addEventListener("change", toggleModeFields);
  $("saveSettingsBtn").addEventListener("click", saveSettingsFromModal);
  $("logoutBtn").addEventListener("click", () => {
    state.token = "";
    prefs.removeItem(LS.token);
    $("settingsModal").classList.remove("open");
    state.settings.directApiKey = "";
    session.removeItem("dv_direct_key");
    state.status.authorized = false;
    state.authPromptShown = false;
    toast("Access credentials cleared.");
    pollStatus(true);
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.closest(".modal-backdrop");
      if (m) m.classList.remove("open");
    });
  });

  // Initial Render + Auto-Connect Poll Loop
  if (!state.chats.length) createChat(false);
  renderSidebar();
  renderMessages();
  renderStatusUI();
  pollStatus(true);
  setInterval(() => { if (!document.hidden && !hosted()) pollStatus(true); }, 10000);
  window.addEventListener("online", () => pollStatus(true));
}

init();
