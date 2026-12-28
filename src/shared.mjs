// Used twice: by build.mjs (first paint is ready-made HTML) and, inlined into
// docs/assets/site.js, by the live demo in the visitor's browser.

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/** Run the real MOM Shield engine and split the text into plain and sensitive parts. */
export function segments(engine, text) {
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

/** view "mine": originals highlighted; view "ai": placeholders. */
export function paint(parts, view) {
  return parts.map((p) => p.token
    ? `<mark class="c-${p.type}">${esc(view === "ai" ? p.token : p.text)}</mark>`
    : esc(p.text)).join("");
}

export function chat(c) {
  return `<div class="me"><p class="docs">${c.docs.map((d) => `<span>${esc(d)}</span>`).join("")}</p><p>${esc(c.ask)}</p></div>
<div class="bot"><img src="${c.logo}" alt="" width="26" height="26"><div><p>${c.answer.map((a, i) => i % 2 ? `<u>${esc(a)}</u>` : esc(a)).join("")}</p><p class="save">${esc(c.save)}</p></div></div>`;
}
