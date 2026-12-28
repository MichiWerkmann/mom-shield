// built from src/shared.mjs and src/client.js
{
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function segments(engine, text) {
  engine.resetMap();
  const st = engine.state;
  for (const k of Object.keys(st.counter)) st.counter[k] = 0;
  st.map = {}; st.reverse = {}; st.history = {}; st.historyOrder = [];
  const masked = engine.mask(text);
  const out = [];
  let last = 0;
  for (const m of masked.matchAll(/\[\[([A-Z_]+)_\d{3,}\]\]/g)) {
    if (!(m[0] in st.map)) continue; // a placeholder the visitor typed
    if (m.index > last) out.push({ text: masked.slice(last, m.index) });
    out.push({ text: st.map[m[0]], token: m[0], type: m[1] });
    last = m.index + m[0].length;
  }
  if (last < masked.length) out.push({ text: masked.slice(last) });
  return out;
}
function paint(parts, view) {
  return parts.map((p) => p.token
    ? `<mark class="c-${p.type}">${esc(view === "ai" ? p.token : p.text)}</mark>`
    : esc(p.text)).join("");
}
function chat(c) {
  return `<div class="me"><p class="docs">${c.docs.map((d) => `<span>${esc(d)}</span>`).join("")}</p><p>${esc(c.ask)}</p></div>
<div class="bot"><img src="${c.logo}" alt="" width="26" height="26"><div><p>${c.answer.map((a, i) => i % 2 ? `<u>${esc(a)}</u>` : esc(a)).join("")}</p><p class="save">${esc(c.save)}</p></div></div>`;
}
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const data = JSON.parse($("#data").textContent);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- live demo (runs the real engine, page has no network access)
  const demo = $("#demo"), input = $("#demo-text"), back = $("#demo-back"), ai = $("#demo-ai"), count = $("#demo-count");
  const tabs = $$("[data-view]", demo), presets = $$("[data-preset]", demo);
  let timers = [];
  const stop = () => { timers.forEach(clearTimeout); timers = []; };

  const setView = (v) => {
    for (const t of tabs) t.setAttribute("aria-pressed", String(t.dataset.view === v));
    demo.dataset.show = v;
    document.body.classList.toggle("ai-view", v === "ai");
  };
  const render = () => {
    const parts = segments(window.PII_AUTO, input.value);
    back.innerHTML = paint(parts, "mine") + "\n";
    ai.innerHTML = paint(parts, "ai");
    const n = parts.filter((p) => p.token).length;
    count.textContent = n === 1 ? data.one : data.many.replace("#", n);
  };
  const load = (key) => {
    input.value = data.presets[key];
    for (const p of presets) p.setAttribute("aria-pressed", String(p.dataset.preset === key));
    render();
  };

  input.addEventListener("input", () => {
    stop();
    for (const p of presets) p.setAttribute("aria-pressed", "false");
    render();
  });
  input.addEventListener("focus", stop);
  for (const t of tabs) t.addEventListener("click", () => { stop(); setView(t.dataset.view); });
  for (const p of presets) p.addEventListener("click", () => { stop(); load(p.dataset.preset); });
  for (const b of $$("[data-try]")) b.addEventListener("click", () => {
    stop(); load(b.dataset.try); setView("mine");
    demo.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
  });
  render();
  // Shown once, then it is the visitor's turn.
  if (!calm) timers = [setTimeout(() => setView("ai"), 1600), setTimeout(() => setView("mine"), 5200)];

  // ---------- one project, five AIs
  const win = $("#chat"), addr = $("#addr");
  for (const b of $$("[data-ai]")) b.addEventListener("click", () => {
    for (const o of $$("[data-ai]")) o.setAttribute("aria-pressed", String(o === b));
    const c = data.chats[b.dataset.ai];
    addr.textContent = c.host;
    win.innerHTML = chat(c);
  });

  // ---------- invoice: original / placeholder / blackout
  const paper = $("#paper");
  for (const b of $$("[data-mode]", $("#modes"))) b.addEventListener("click", () => {
    for (const o of $$("[data-mode]", $("#modes"))) o.setAttribute("aria-pressed", String(o === b));
    paper.dataset.mode = b.dataset.mode;
  });

  // ---------- phones: the extension needs a computer, so hand the link over
  for (const b of $$("[data-share]")) b.addEventListener("click", async () => {
    const url = data.home;
    try {
      if (navigator.share) await navigator.share({ title: "MOM Shield", url });
      else { await navigator.clipboard.writeText(url); b.textContent = data.copied; }
    } catch (e) { if (e.name !== "AbortError") b.textContent = url; }
  });
}
}
