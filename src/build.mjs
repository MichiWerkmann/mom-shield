// node src/build.mjs  →  writes the finished pages to docs/ (GitHub Pages).
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { esc, segments, paint, chat } from "./shared.mjs";
import { home, STORE } from "./home.mjs";
import { support, privacy, imprint, missing } from "./pages.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const docs = path.join(here, "..", "docs");
const SITE = "https://mom-shield.com/";

const sandbox = { window: {}, console };
vm.runInNewContext(fs.readFileSync(path.join(docs, "assets", "engine.js"), "utf8"), sandbox);
const engine = sandbox.window.PII_AUTO;

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; media-src 'self'; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'";

function layout(page, { lang, base, file, both = true }) {
  const L = (de, en) => (lang === "de" ? de : en);
  const root = base + (lang === "de" ? "" : "en/");
  const url = (l) => SITE + (l === "de" ? "" : "en/") + (file === "index.html" ? "" : file);
  const other = lang === "de" ? "en" : "de";
  const otherHref = base + (other === "de" ? "" : "en/") + (file === "index.html" ? "" : file) || "./";
  const homeHref = root || "./";
  const A = `${base}assets/`;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.desc)}">
<meta name="theme-color" content="#1b60ee">
${both ? `<link rel="canonical" href="${url(lang)}">
<link rel="alternate" hreflang="de" href="${url("de")}">
<link rel="alternate" hreflang="en" href="${url("en")}">
<link rel="alternate" hreflang="x-default" href="${url("en")}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="MOM Shield">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.desc)}">
<meta property="og:url" content="${url(lang)}">
<meta property="og:image" content="${SITE}assets/og-${lang}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">` : '<meta name="robots" content="noindex">'}
<link rel="icon" href="${A}favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="192x192" href="${A}icon192.png">
<link rel="apple-touch-icon" href="${A}apple-touch-icon.png">
<link rel="preload" href="${A}archivo-black.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${A}site.css">
${page.ld ? `<script type="application/ld+json">${JSON.stringify(page.ld)}</script>` : ""}
</head>
<body>
<header class="top"><div class="in">
<a class="brand" href="${homeHref}"><img src="${A}logos/mom-mark.svg" alt="">MOM Shield</a>
<nav aria-label="${L("Hauptmenü", "Main menu")}"><a href="${homeHref}#${L("so-gehts", "how")}">${L("So geht's", "How it works")}</a><a href="${homeHref}#${L("projekte", "projects")}">${L("Projekte", "Projects")}</a><a href="${homeHref}#${L("dateien", "files")}">${L("Dateien", "Files")}</a><a href="${homeHref}#${L("datenschutz", "privacy")}">${L("Datenschutz", "Privacy")}</a><a class="keep" href="${homeHref}#${L("fragen", "questions")}">${L("Fragen", "Questions")}</a></nav>
${both ? `<a class="lang" href="${otherHref}" lang="${other}" hreflang="${other}" aria-label="${L("English version", "Deutsche Version")}">${other.toUpperCase()}</a>` : ""}
<a class="cta small" href="${STORE}?hl=${lang}">${L("Installieren", "Install")}</a>
</div></header>
${page.body}
<footer><div class="in">
<a class="brand" href="${homeHref}"><img src="${A}logos/mom-mark.svg" alt="">MOM Shield</a>
<a href="${root}support.html">${L("Hilfe und Kontakt", "Help and contact")}</a><a href="${root}privacy.html">${L("Datenschutzerklärung", "Privacy policy")}</a><a href="${root}imprint.html">${L("Impressum", "Legal notice")}</a>
<p>© 2026 Michael Werkmann. ${L("Alle Personen und Daten in den Beispielen sind erfunden. MOM Shield ist unabhängig und mit den Anbietern der genannten KI-Dienste nicht verbunden.", "All people and data in the examples are made up. MOM Shield is independent and not affiliated with the providers of the AI services mentioned.")}</p>
</div></footer>
</body>
</html>
`;
}

const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(docs, f)), { recursive: true }); fs.writeFileSync(path.join(docs, f), s); console.log("docs/" + f, s.length); };

for (const lang of ["de", "en"]) {
  const base = lang === "de" ? "" : "../";
  const dir = lang === "de" ? "" : "en/";
  for (const [file, make] of [["index.html", home], ["support.html", support], ["privacy.html", privacy], ["imprint.html", imprint]]) {
    write(dir + file, layout(make({ lang, base, engine, site: SITE }), { lang, base, file }));
  }
}
write("404.html", layout(missing({ lang: "de", base: "/" }), { lang: "de", base: "/", file: "404.html", both: false }));
// The old video page was shared as a link, so it keeps working.
write("video.html", `<!doctype html><html lang="de"><meta charset="utf-8"><title>MOM Shield Video</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=./#video"><link rel="canonical" href="${SITE}"><p><a href="./#video">Zum Video</a></p></html>\n`);
write("CNAME", "mom-shield.com\n"); // own domain, GitHub Pages reads this file
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["", "en/"].flatMap((d) => ["", "support.html", "privacy.html", "imprint.html"].map((f) => `<url><loc>${SITE}${d}${f}</loc></url>`)).join("\n")}\n</urlset>\n`);

const shared = [esc, segments, paint, chat].map(String).join("\n");
write("assets/site.js", `// built from src/shared.mjs and src/client.js\n{\n${shared}\n${fs.readFileSync(path.join(here, "client.js"), "utf8")}}\n`);
