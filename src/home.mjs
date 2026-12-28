// Home page. Every text stands here once per language: L("deutsch", "english").
import { esc, segments, paint, chat } from "./shared.mjs";

export const STORE = "https://chromewebstore.google.com/detail/cbogcmmcpmhjggmpdbmipncdpmigfjaj";

export function home({ lang, base, engine, site }) {
  const L = (de, en) => (lang === "de" ? de : en);
  const A = `${base}assets/`;
  const H = (t) => t.replace("Die KI", "Die\u00a0KI").split(/(?<=\.) /).map((x) => `<span>${x}</span>`).join(" ");
  const store = `${STORE}?hl=${lang}`;

  const presets = {
    client: L(
      "Bitte schreib an Frau Petra Lindqvist, geb. 14.03.1979, Am Mühlbach 12, 50667 Köln. Die Erstattung geht auf IBAN DE89 3704 0044 0532 0130 00. Rückruf unter 0221 4711-23.",
      "Please write to Mrs. Petra Lindqvist, born 14 March 1979. The refund goes to IBAN GB29 NWBK 6016 1331 9268 19. Call her on +44 20 7946 0123 or email petra@lindqvist.example."),
    legal: L(
      "Prüfe die Klage im Verfahren 5 C 123/26. Klägerin ist Frau Petra Lindqvist, Beklagte die Nordwind Logistik GmbH, vertreten durch Herrn Marek Nowak.",
      "Review the claim. Claimant is Mrs. Petra Lindqvist, defendant is Nordwind Logistics Ltd, represented by Mr. Marek Nowak."),
    claim: L(
      "Fass den Schadenfall zusammen: Versicherungsnehmerin Frau Petra Lindqvist, Schadennummer SCH-2026-004711, Kennzeichen K-PL 482, Diagnose: Schleudertrauma. Telefon 0221 4711-23.",
      "Summarise the claim: policyholder Mrs. Petra Lindqvist, phone +44 20 7946 0123, email petra@lindqvist.example, payout to IBAN GB29 NWBK 6016 1331 9268 19."),
    hr: L(
      "Formuliere eine freundliche Absage an Herrn Jonas Albrecht. Er wohnt in der Lindenstraße 8, 70173 Stuttgart, E-Mail jonas.albrecht@example.com, Gehaltswunsch 68.000 Euro.",
      "Write a kind rejection to Mr. Jonas Albrecht, 48 Oak Street, email jonas.albrecht@example.com, phone (512) 555-0143. He asked for 68,000 a year."),
    dev: L(
      "Warum bekomme ich 401? OPENAI_API_KEY=sk-proj-A1b2C3d4E5f6G7h8I9j0K1l2M3n4, Login admin@nordwind-logistik.example, Passwort: Sommer2026!",
      "Why do I get a 401? OPENAI_API_KEY=sk-proj-A1b2C3d4E5f6G7h8I9j0K1l2M3n4, login admin@nordwind-logistics.example, password: Summer2026!"),
  };
  const presetNames = {
    client: L("Kundin", "Client"), legal: L("Kanzlei", "Law firm"), claim: L("Schadenfall", "Claim"),
    hr: L("Bewerbung", "Application"), dev: "Code",
  };
  const first = segments(engine, presets.client);
  const many = L("# Stellen werden ersetzt", "# details get replaced");
  const one = L("1 Stelle wird ersetzt", "1 detail gets replaced");

  const save = L("Antwort in „Nordwind Logistik“ speichern", "Save answer to “Nordwind Logistics”");
  const org = L("Nordwind Logistik GmbH", "Nordwind Logistics Ltd");
  const d = L("Dokument", "Document");
  const logo = (n) => `${A}logos/${n}-logo.svg`;
  const chats = {
    chatgpt: { name: "ChatGPT", host: "chatgpt.com", docs: [`${d} 1.docx`, `${d} 2.xlsx`],
      ask: L("Fass den Rahmenvertrag zusammen.", "Summarise the framework agreement."),
      answer: [L("Der Vertrag mit ", "The agreement with "), org, L(" läuft 24 Monate, Zahlungsziel 30 Tage. Ansprechpartner ist ", " runs for 24 months, payment within 30 days. Your contact is "), "Marek Nowak", "."] },
    claude: { name: "Claude", host: "claude.ai", docs: [`${d} 1.docx`, `${d} 2.xlsx`],
      ask: L("Welche Fristen muss ich im Blick behalten?", "Which deadlines do I need to watch?"),
      answer: [L("Kündigen kannst du mit drei Monaten Frist. Preisänderungen muss ", "You can cancel with three months' notice. "), org, L(" sechs Wochen vorher ankündigen, schriftlich an ", " must announce price changes six weeks ahead, in writing to "), "Marek Nowak", "."] },
    gemini: { name: "Gemini", host: "gemini.google.com", docs: [`${d} 1.docx`, `${d} 2.xlsx`],
      ask: L("Mach daraus eine E-Mail an den Ansprechpartner.", "Turn this into an email to the contact."),
      answer: [L("Guten Tag Herr ", "Dear Mr. "), L("Nowak", "Nowak"), L(", vielen Dank für den Entwurf. Zu den Preisen ab 500 Paletten haben wir noch zwei Fragen.", ", thank you for the draft. We have two questions about the prices from 500 pallets.")] },
    grok: { name: "Grok", host: "grok.com", docs: [`${d} 1.docx`, `${d} 2.xlsx`],
      ask: L("Wo ist der Vertrag für mich ungünstig?", "Where is the contract bad for me?"),
      answer: [L("Beim Mengenrabatt: Er greift erst ab 500 Paletten. Darüber solltest du mit ", "The volume discount only starts at 500 pallets. Worth raising with "), "Marek Nowak", L(" noch einmal sprechen.", ".")] },
    perplexity: { name: "Perplexity", host: "perplexity.ai", docs: [`${d} 1.docx`, `${d} 2.xlsx`],
      ask: L("Erkläre mir die Haftungsklausel einfach.", "Explain the liability clause simply."),
      answer: [L("Geht Ware auf dem Transport kaputt, haftet ", "If goods break in transit, "), org, L(" bis zur vereinbarten Höchstsumme.", " is liable up to the agreed cap.")] },
  };
  for (const [k, c] of Object.entries(chats)) { c.logo = logo(k); c.save = save; }

  const s = (type, text, token) => `<span class="s c-${type}"><i>${esc(text)}</i><i>[[${token}]]</i></span>`;
  const row = (a, b) => `<div class="r"><span>${a}</span><span>${b}</span></div>`;

  const wall = [
    ["PERSON", L("Namen", "Names")], ["ORG", L("Firmen", "Companies")], ["ADDRESS", L("Adressen", "Addresses")],
    ["EMAIL", L("E-Mails", "Emails")], ["PHONE", L("Telefonnummern", "Phone numbers")], ["IBAN", "IBANs"],
    ["DATE", L("Geburtsdaten", "Dates of birth")], ["ID", L("Steuer-IDs", "Tax IDs")], ["CREDIT_CARD", L("Kreditkarten", "Credit cards")],
    ["HEALTH", L("Diagnosen", "Diagnoses")], ["ID", L("Ausweisnummern", "Passport numbers")], ["PASSWORD", L("Passwörter", "Passwords")],
    ["SECRET", "API-Keys"], ["ID", L("Kennzeichen", "Social security numbers")], ["ID", L("Aktenzeichen", "Case numbers")], ["IP", L("IP-Adressen", "IP addresses")],
  ];

  const jobs = [
    ["legal", L("Kanzlei", "Law firm"), L("Klageschrift zusammenfassen, Schriftsatz prüfen, Mandantenbrief entwerfen.", "Summarise a claim, check a brief, draft a client letter.")],
    ["claim", L("Versicherung", "Insurance"), L("Schadenmeldung ordnen, Gutachten auswerten, Rückfragen formulieren.", "Sort a claim, read an expert report, write follow-up questions.")],
    ["hr", L("Personal", "HR"), L("Lebensläufe vergleichen, Absagen schreiben, Zeugnisse formulieren.", "Compare CVs, write rejections, phrase references.")],
    ["client", L("Selbstständige", "Freelancers"), L("Angebote, Rechnungen und Kundenmails, ohne die Kundschaft mitzuliefern.", "Quotes, invoices and client emails, without handing over the clients.")],
    ["dev", L("Entwicklung", "Developers"), L("Logs und Konfigurationen debuggen, ohne Schlüssel und Passwörter zu verraten.", "Debug logs and configs without giving away keys and passwords.")],
  ];

  const faq = [
    ...(lang === "en" ? [["Is this a parental control app?",
      "No. MOM Shield is for anyone who uses AI at work or at home and wants to keep private details private. The name is a wink: it looks out for you before you hit send, the way a mom would."]] : []),
    [L("Was kostet MOM Shield?", "What does MOM Shield cost?"),
      L("Die Chrome-Erweiterung ist derzeit kostenlos. Du brauchst kein Konto und keine Kreditkarte. Kostenpflichtige Zusatzfunktionen können später dazukommen.",
        "The Chrome extension is currently free. You need no account and no credit card. Paid extras may be added later.")],
    [L("Bekommt ihr meine Daten?", "Do you get my data?"),
      L("Nein. Es gibt keinen MOM-Shield-Server, der sie empfangen könnte. Erkennung, Texterkennung in Bildern und die Zuordnung der Platzhalter laufen in deinem Browser.",
        "No. There is no MOM Shield server that could receive it. Detection, text recognition in images and the placeholder mapping all run in your browser.")],
    [L("Versteht die KI die Platzhalter überhaupt?", "Does the AI understand the placeholders?"),
      L("In der Regel ja. An [[PERSON_001]] sieht sie, dass eine Person gemeint ist, und dieselbe Person heißt immer gleich. Braucht sie einen Wert wirklich, etwa ein Datum zum Rechnen, gibst du ihn mit einem Klick frei.",
        "Usually, yes. [[PERSON_001]] tells it that a person is meant, and the same person always gets the same name. If it really needs a value, such as a date to calculate with, you release it with one click.")],
    [L("Findet MOM Shield wirklich alles?", "Does MOM Shield find everything?"),
      L("Nein, das kann keine Erkennung versprechen. Deshalb siehst du vor jedem Senden eine Vorschau. Fehlt etwas, markierst du es mit der Maus, und es wird ab dann immer maskiert.",
        "No, no detection can promise that. That is why you see a preview before anything is sent. If something is missing, select it with the mouse and it will be masked from then on.")],
    [L("Bin ich damit DSGVO-konform?", "Does this make me GDPR compliant?"),
      L("MOM Shield pseudonymisiert Daten, bevor sie an den KI-Anbieter gehen. Das senkt das Risiko deutlich, ersetzt aber keine rechtliche Prüfung. Ob dein Einsatz zulässig ist, klärst du mit deiner Datenschutzstelle.",
        "MOM Shield pseudonymises data before it goes to the AI provider. That lowers the risk considerably but does not replace a legal assessment. Check your use case with your data protection officer.")],
    [L("Welche KIs und Browser werden unterstützt?", "Which AIs and browsers are supported?"),
      L("ChatGPT, Claude, Gemini, Grok (auch auf x.com) und Perplexity, jeweils im Browser. MOM Shield ist für Chrome am Computer gemacht. Auf dem Handy, in den Apps der KI-Anbieter und in Microsoft Copilot läuft es nicht.",
        "ChatGPT, Claude, Gemini, Grok (also on x.com) and Perplexity, each in the browser. MOM Shield is made for Chrome on a computer. It does not work on phones, in the AI providers' own apps or in Microsoft Copilot.")],
    [L("Warum ist die Erweiterung rund 100 MB groß?", "Why is the extension about 100 MB?"),
      L("Weil das KI-Modell zur Namenserkennung und die Texterkennung für Bilder schon drin sind. So muss nichts nachgeladen und nichts verschickt werden.",
        "Because the AI model that finds names and the text recognition for images are already inside. Nothing has to be downloaded later and nothing is sent anywhere.")],
  ];

  const data = { presets, one, many, chats, home: site + (lang === "de" ? "" : "en/"), copied: L("Link kopiert", "Link copied") };

  const phone = `<div class="phone"><p>${L("Am Handy? MOM Shield läuft in Chrome am Computer.", "On your phone? MOM Shield runs in Chrome on a computer.")}</p><button class="quiet" type="button" data-share>${L("Link an meinen Computer schicken", "Send the link to my computer")}</button></div>`;
  const add = L("Kostenlos zu Chrome hinzufügen", "Add to Chrome for free");

  const body = `
<main>
<section class="hero band">
  <div class="in">
    <div>
      <h1 aria-label="${L("Die KI muss nicht wissen, wer Petra Lindqvist ist.", "The AI doesn't need to know who Petra Lindqvist is.")}"><span aria-hidden="true">${L("Die KI muss nicht wissen, wer ", "The AI doesn't need to know who ")}<span class="swap"><span class="was">Petra Lindqvist</span><span class="now">[[PERSON_001]]</span></span> ${L("ist.", "is.")}</span></h1>
      <p class="lead">${L("MOM Shield ersetzt Namen, Adressen und Kontodaten durch Platzhalter, bevor deine Nachricht an ChatGPT, Claude oder Gemini geht. In der Antwort liest du wieder die echten Namen. Nur du.",
        "<b class=\"says\">Mom always said: don't tell strangers everything.</b> MOM Shield replaces names, addresses and bank details with placeholders before your message goes to ChatGPT, Claude or Gemini. In the answer you read the real names again. Only you.")}</p>
      <div class="go"><a class="cta" href="${store}">${add}</a><span class="fine">${L("Ohne Konto. Ohne Server.", "No account. No server.")}</span></div>
      ${phone}
    </div>
    <div class="demo" id="demo" data-show="mine">
      <div class="bar"><img src="${A}logos/mom-mark.svg" alt=""><span>MOM Shield</span><span>${L("Live-Demo", "Live demo")}<span class="opt">${L("· läuft bei dir", "· runs on your device")}</span></span></div>
      <div class="chips" role="group" aria-label="${L("Beispieltexte", "Sample texts")}">${Object.keys(presets).map((k) => `<button type="button" data-preset="${k}" aria-pressed="${k === "client"}">${presetNames[k]}</button>`).join("")}</div>
      <div class="seg" role="group" aria-label="${L("Ansicht", "View")}"><button type="button" data-view="mine" aria-pressed="true">${L("Meine Nachricht", "My message")}</button><button type="button" data-view="ai" aria-pressed="false">${L("Was die KI sieht", "What the AI sees")}</button></div>
      <div class="stage"><div id="demo-back" aria-hidden="true">${paint(first, "mine")}\n</div><textarea id="demo-text" spellcheck="false" autocomplete="off" aria-label="${L("Eigenen Text eintippen", "Type your own text")}">${esc(presets.client)}</textarea><div id="demo-ai" aria-live="polite">${paint(first, "ai")}</div></div>
      <div class="foot"><b id="demo-count">${many.replace("#", first.filter((p) => p.token).length)}</b><span>${L("Tipp ruhig etwas Eigenes ein.", "Go ahead, type something of your own.")}</span><p>${L("Die Demo arbeitet mit festen Mustern. Namen ohne „Herr“ oder „Frau“ findet die Erweiterung mit ihrer eingebauten KI.", "The demo uses fixed patterns. The extension also finds names without “Mr.” or “Mrs.”, using its built-in AI.")}</p></div>
    </div>
    <ul class="ais"><li>${L("Funktioniert mit", "Works with")}</li>${Object.entries(chats).map(([, c]) => `<li><img src="${c.logo}" alt="">${c.name}</li>`).join("")}</ul>
  </div>
</section>

<section class="band light" id="${L("so-gehts", "how")}">
  <div class="in">
    <h2>${H(L("Du schreibst wie immer. Die KI kennt nur Platzhalter.", "You write as always. The AI only knows placeholders."))}</h2>
    <ol class="trip">
      <li><h3>${L("Du schreibst", "You write")}</h3><p class="msg">${L("Antworte ", "Reply to ")}<mark class="c-PERSON">Petra Lindqvist</mark>${L(": Die Erstattung ist raus.", ": the refund is on its way.")}</p><p>${L("Beim Senden hält MOM Shield kurz an und zeigt dir, was ersetzt wird.", "When you hit send, MOM Shield pauses and shows you what will be replaced.")}</p></li>
      <li><h3>${L("Die KI bekommt", "The AI gets")}</h3><p class="msg">${L("Antworte ", "Reply to ")}<mark class="c-PERSON">[[PERSON_001]]</mark>${L(": Die Erstattung ist raus.", ": the refund is on its way.")}</p><p>${L("Den Zusammenhang versteht sie. Wer dahintersteckt, erfährt sie nicht.", "It understands the context. It never learns who is behind it.")}</p></li>
      <li><h3>${L("Du liest", "You read")}</h3><p class="msg">${L("Guten Tag Frau ", "Dear Mrs. ")}<u>Lindqvist</u>${L(", Ihre Erstattung ist unterwegs.", ", your refund is on its way.")}</p><p>${L("Ein Klick, und die Antwort zeigt echte Namen. Nur auf deinem Bildschirm.", "One click and the answer shows real names. Only on your screen.")}</p></li>
    </ol>
  </div>
</section>

<section class="band projects" id="${L("projekte", "projects")}">
  <div class="in">
    <div class="split"><h2>${H(L("Wechsle die KI. Behalte dein Projekt.", "Switch the AI. Keep your project."))}</h2><p class="lead">${L("Deine Dokumente liegen in einem Projekt neben dem Chat. Heute ChatGPT, morgen Claude: Du setzt Haken, und die KI bekommt alles maskiert.", "Your documents live in a project next to the chat. ChatGPT today, Claude tomorrow: tick the files and the AI gets them masked.")}</p></div>
    <div class="pick" role="group" aria-label="${L("KI wählen", "Choose an AI")}">${Object.entries(chats).map(([k, c]) => `<button type="button" data-ai="${k}" aria-pressed="${k === "chatgpt"}"><img src="${c.logo}" alt="">${c.name}</button>`).join("")}</div>
    <div class="win">
      <div class="url"><i></i><i></i><i></i><span id="addr">chatgpt.com</span></div>
      <div id="chat" aria-live="polite">${chat(chats.chatgpt)}</div>
      <div class="side"><div class="bar"><img src="${A}logos/mom-mark.svg" alt=""><span>MOM Shield</span><span>${L("lokal", "local")}</span></div>
        <ul class="tree"><li class="p">${L("Nordwind Logistik", "Nordwind Logistics")}<b>5</b></li><li class="on">${L("Rahmenvertrag", "Framework agreement")}.docx</li><li class="on">${L("Preisliste", "Price list")} 2026.xlsx</li><li>${L("Protokoll Kickoff", "Kickoff minutes")}.pdf</li><li>${L("Visitenkarte", "Business card")}.jpg</li><li>${L("Angebot Nordwind", "Quote Nordwind")}.docx</li><li class="p">${L("Steuer", "Taxes")} 2025<b>12</b></li></ul>
        <p class="fake">${L("In den Chat laden", "Load into chat")}</p></div>
    </div>
    <div class="three">
      <div><h3>${L("Ganzen Ordner verbinden", "Connect a whole folder")}</h3><p>${L("Neue und geänderte Dateien kommen beim Abgleich maskiert ins Projekt.", "New and changed files join the project masked when you sync.")}</p></div>
      <div><h3>${L("Ergebnisse mit echten Namen sichern", "Save results with real names")}</h3><p>${L("Antworten und erzeugte Word-, Excel- oder PDF-Dateien landen per Klick im Projekt.", "Answers and generated Word, Excel or PDF files go into the project with one click.")}</p></div>
      <div><h3>${L("Auch Dateinamen verbergen", "Hide file names too")}</h3><p>${L("Aus „Mandant-Müller-Klage.docx“ wird auf Wunsch „Dokument 1.docx“.", "“Client-Miller-Lawsuit.docx” can become “Document 1.docx”.")}</p></div>
    </div>
    <div class="film" id="video"><div><h3>${L("Das Ganze in 40 Sekunden", "All of it in 40 seconds")}</h3><p>${L("Vom Vertrag voller Daten bis zum fertigen Angebot, mit drei verschiedenen KIs.", "From a contract full of personal data to a finished quote, with three different AIs.")}</p></div>
      <video controls preload="none" playsinline poster="${A}projekte-${lang}.jpg" src="${A}projekte-${lang}.mp4" width="1280" height="720"></video></div>
  </div>
</section>

<section class="band files light" id="${L("dateien", "files")}">
  <div class="in">
    <div>
      <h2>${H(L("Auch im PDF. Auch im Foto.", "In PDFs too. In photos too."))}</h2>
      <p class="lead">${L("Zieh eine Datei in den Chat. MOM Shield fängt sie ab, maskiert sie und zeigt sie dir so, wie die KI sie bekommt.", "Drop a file into the chat. MOM Shield catches it, masks it and shows it to you the way the AI will get it.")}</p>
      <div class="seg" id="modes" role="group" aria-label="${L("Darstellung der Rechnung", "Invoice view")}"><button type="button" data-mode="original" aria-pressed="false">Original</button><button type="button" data-mode="token" aria-pressed="true">${L("Platzhalter", "Placeholders")}</button><button type="button" data-mode="black" aria-pressed="false">${L("Schwarz", "Blackout")}</button></div>
      <dl>
        <div><dt>${L("Word und Excel", "Word and Excel")}</dt><dd>${L("bleiben Word und Excel. Nur die sensiblen Stellen werden ersetzt.", "stay Word and Excel. Only the sensitive parts are replaced.")}</dd></div>
        <div><dt>PDF</dt><dd>${L("behält sein Layout. Wo das nicht sicher geht, bekommt die KI den maskierten Text.", "keeps its layout. Where that isn't safe, the AI gets the masked text.")}</dd></div>
        <div><dt>${L("Screenshots, Fotos und Scans", "Screenshots, photos and scans")}</dt><dd>${L("liest die eingebaute Texterkennung direkt in deinem Browser. Hier wählst du zwischen Platzhalter und Schwarz.", "are read by built-in text recognition right in your browser. Here you choose between placeholders and blackout.")}</dd></div>
      </dl>
    </div>
    <div class="paper" id="paper" data-mode="token">
      <p>${s("ORG", L("Malerbetrieb Albrecht GmbH", "Albrecht Painting Ltd"), "ORG_001")}<br>${s("ADDRESS", L("Lindenstraße 8, 70173 Stuttgart", "48 Oak Street, Bristol"), "ADDRESS_001")}</p>
      <h3>${L("Rechnung", "Invoice")}</h3>
      <p>${L("an", "to")} ${s("PERSON", "Petra Lindqvist", "PERSON_001")}<br>${s("ADDRESS", L("Am Mühlbach 12, 50667 Köln", "12 Mill Lane, London"), "ADDRESS_002")}<br><br></p>
      ${row(L("Wohnzimmer streichen, 38 m²", "Paint living room, 38 m²"), L("551,00 €", "€551.00"))}
      ${row(L("Farbe und Material", "Paint and materials"), L("96,40 €", "€96.40"))}
      ${row(L("Anfahrt", "Travel"), L("35,00 €", "€35.00"))}
      ${row(L("19 % MwSt.", "19% VAT"), L("129,66 €", "€129.66"))}
      ${row(L("Gesamt", "Total"), L("812,06 €", "€812.06"))}
      <p><br>${L("Bitte auf", "Please pay to")} ${s("IBAN", "DE89 3704 0044 0532 0130 00", "IBAN_001")}<br>${L("Fragen an", "Questions to")} ${s("EMAIL", "jonas@albrecht.example", "EMAIL_001")}</p>
    </div>
  </div>
</section>

<section class="band light">
  <div class="in">
    <h2>${H(L("Das alles fällt MOM Shield auf.", "All of this gets noticed."))}</h2>
    <ul class="wall">${wall.map(([t, n]) => `<li class="c-${t}">${n}</li>`).join("")}</ul>
    <div class="three">
      <div><h3>${L("Eine kleine KI, die bei dir bleibt", "A small AI that stays with you")}</h3><p>${L("Sie steckt in der Erweiterung und findet Namen auch ohne „Herr“ oder „Frau“ davor. Offline.", "It ships inside the extension and finds names even without “Mr.” or “Mrs.” in front. Offline.")}</p></div>
      <div><h3>${L("Rechnet nach, statt zu raten", "Checks instead of guessing")}</h3><p>${L("Bei IBAN, Kreditkarte oder Steuer-ID prüft MOM Shield die Prüfsumme. Das spart Fehlalarme.", "For IBANs, credit cards or tax IDs, MOM Shield verifies the checksum. That avoids false alarms.")}</p></div>
      <div><h3>${L("Lernt deine Wörter", "Learns your words")}</h3><p>${L("Projektname, Kundennummer, Codename: einmal markieren, ab dann immer maskiert.", "Project name, customer number, code name: select it once and it is always masked.")}</p></div>
    </div>
  </div>
</section>

<section class="band who light">
  <div class="in">
    <h2>${H(L("Für alles, was du bisher lieber nicht in ChatGPT kopiert hast.", "For everything you didn't dare paste into ChatGPT."))}</h2>
    <ul class="jobs">${jobs.map(([k, n, t]) => `<li><h3>${n}</h3><p>${t}</p><button type="button" data-try="${k}">${L("Beispiel testen", "Try an example")}</button></li>`).join("")}</ul>
  </div>
</section>

<section class="band trust light" id="${L("datenschutz", "privacy")}">
  <div class="in">
    <div>
      <h2>${H(L("Deine Daten bleiben bei dir.", "Your data stays with you."))}</h2>
      <p class="lead">${L("Ein Schutz, der selbst Daten einsammelt, wäre keiner. Darum gibt es bei MOM Shield nichts, wohin sie fließen könnten.", "Protection that collects data itself would be no protection. So with MOM Shield there is nowhere for it to go.")}</p>
      <div class="honest"><h3>${L("Was wir nicht versprechen", "What we don't promise")}</h3><p>${L("Keine Erkennung ist perfekt. Wirf vor dem Senden einen Blick auf die Vorschau. Sie ist genau dafür da.", "No detection is perfect. Take a look at the preview before you send. That is what it is for.")}</p></div>
    </div>
    <ul class="facts">
      <li><h3>${L("Kein Server, kein Konto, kein Tracking", "No server, no account, no tracking")}</h3><p>${L("Erkennung und Texterkennung laufen in deinem Browser.", "Detection and text recognition run in your browser.")}</p></li>
      <li><h3>${L("Der Schlüssel liegt nur bei dir", "Only you hold the key")}</h3><p>${L("Welcher Platzhalter zu wem gehört, wird auf deinem Gerät gespeichert und nirgends sonst.", "Which placeholder belongs to whom is stored on your device and nowhere else.")}</p></li>
      <li><h3>${L("Du hast das letzte Wort", "You have the final say")}</h3><p>${L("Findet MOM Shield etwas, geht nichts raus, bevor du es bestätigst. Ein Klick auf eine Markierung gibt sie frei.", "If MOM Shield finds something, nothing goes out until you confirm. Click a highlight to release it.")}</p></li>
      <li><h3>${L("Im Zweifel geht nichts raus", "When in doubt, nothing is sent")}</h3><p>${L("Schlägt die Maskierung einmal fehl, wird das Original nicht gesendet.", "If masking ever fails, the original is not sent.")}</p></li>
    </ul>
  </div>
</section>

<section class="band desk light">
  <div class="in split mid">
    <div><h2>${H(L("Für Windows und Mac gibt es noch mehr.", "There is more for Windows and Mac."))}</h2></div>
    <div><p class="lead">${L("Die Desktop-App maskiert neue Dateien in deinen Ordnern automatisch und teilt Projekte und Regeln mit der Erweiterung auf demselben Rechner. Sie ist noch nicht frei erhältlich. Du willst sie früh testen? Schreib uns.",
      "The desktop app masks new files in your folders automatically and shares projects and rules with the extension on the same computer. It is not publicly available yet. Want to test it early? Write to us.")}</p>
    <div class="go"><a class="cta" href="mailto:michael_werkmann@web.de?subject=${encodeURIComponent(L("MOM Shield Desktop testen", "Testing MOM Shield Desktop"))}">${L("Testzugang anfragen", "Ask for early access")}</a></div></div>
  </div>
</section>

<section class="band faq light" id="${L("fragen", "questions")}">
  <div class="in"><h2>${H(L("Gute Fragen.", "Good questions."))}</h2>
  <div>${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></div>
</section>

<section class="band end">
  <div class="in"><h2>${H(L("Frag die KI alles. Verrate ihr nichts.", "Ask the AI anything. Tell it nothing."))}</h2>
  <div class="go"><a class="cta" href="${store}">${add}</a></div>
  <p class="fine">${L("Für Chrome am Computer. Derzeit kostenlos, rund 100 MB.", "Mom would approve. For Chrome on a computer, currently free, about 100 MB.")}</p>${phone}</div>
</section>
</main>
<script type="application/json" id="data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
<script src="${A}engine.js" defer></script>
<script src="${A}site.js" defer></script>`;

  return {
    title: L("MOM Shield: ChatGPT nutzen, ohne Namen zu verraten", "MOM Shield: use ChatGPT without giving away names"),
    desc: L("Die Chrome-Erweiterung ersetzt Namen, IBANs, Adressen und Passwörter durch Platzhalter, bevor sie an ChatGPT, Claude, Gemini, Grok oder Perplexity gehen. Lokal, ohne Konto, derzeit kostenlos.",
      "The Chrome extension replaces names, IBANs, addresses and passwords with placeholders before they reach ChatGPT, Claude, Gemini, Grok or Perplexity. Local, no account, currently free."),
    body,
    ld: { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "MOM Shield", applicationCategory: "SecurityApplication", operatingSystem: "Chrome", offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" }, url: site, installUrl: STORE },
  };
}
