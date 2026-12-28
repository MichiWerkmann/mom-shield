// Support, privacy, imprint. Checked against extension 0.8.1 on 2026-12-28.
import { STORE } from "./home.mjs";

const MAIL = '<a href="mailto:michael_werkmann@web.de">michael_werkmann@web.de</a>';
const ul = (...items) => `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
const wrap = (h1, date, html) => `<main class="legal"><h1>${h1}</h1>${date ? `<p class="date">${date}</p>` : ""}${html}</main>`;

export function support({ lang, base }) {
  const L = (de, en) => (lang === "de" ? de : en);
  const qa = [
    [L("Eine Datei wurde nicht hochgeladen. Warum?", "A file was not uploaded. Why?"), L("Kann MOM Shield eine Datei nicht sicher prüfen, etwa ein passwortgeschütztes PDF, bleibt sie draußen. Entferne den Passwortschutz oder füge den Text direkt in den Chat ein.", "If MOM Shield cannot check a file safely, for example a password-protected PDF, it stays out. Remove the password or paste the text into the chat.")],
    [L("Ein Name wurde nicht maskiert. Was nun?", "A name was not masked. What now?"), L("Markiere ihn in der Vorschau mit der Maus und wähle einen Typ. Daraus wird eine Regel, die ab dann immer gilt. Steht die Erkennung im MOM-Shield-Menü auf „Hybrid“, findet sie am meisten.", "Select it in the preview with the mouse and pick a type. This creates a rule that applies from then on. Detection finds the most when it is set to “Hybrid” in the MOM Shield menu.")],
    [L("Etwas wurde maskiert, das die KI wissen soll.", "Something was masked that the AI should know."), L("Klick in der Vorschau auf die Markierung. Sie wird für diese Nachricht freigegeben.", "Click the highlight in the preview. It is released for this message.")],
    [L("In der Antwort stehen Platzhalter statt Namen.", "The answer shows placeholders instead of names."), L("Das ist die Ansicht der KI, mit der jede Seite startet. Der Schalter über dem MOM-Shield-Symbol unten rechts zeigt die echten Namen.", "That is the AI's view, and every page starts with it. The switch above the MOM Shield icon at the bottom right shows the real names.")],
    [L("Nach dem Update ist MOM Shield ausgeschaltet.", "MOM Shield is off after the update."), L("Version 0.8 braucht neue Berechtigungen, zum Beispiel zum Speichern von Dateien. Chrome schaltet die Erweiterung aus, bis du unter chrome://extensions zustimmst.", "Version 0.8 needs new permissions, for example to save files. Chrome turns the extension off until you agree under chrome://extensions.")],
    [L("Wie lösche ich alles?", "How do I delete everything?"), L("Entferne die Erweiterung in Chrome. Damit verschwinden auch Zuordnungen, Projekte und Regeln aus dem Browser. Dateien, die du auf deinem Computer gespeichert hast, bleiben dort.", "Remove the extension in Chrome. This also removes mappings, projects and rules from the browser. Files you saved to your computer stay there.")],
  ];
  return {
    title: L("Hilfe zu MOM Shield", "MOM Shield help"),
    desc: L("Antworten auf häufige Fragen, unterstützte KI-Seiten und Dateitypen sowie Kontakt.", "Answers to common questions, supported AI sites and file types, and how to reach us."),
    body: wrap(L("Hilfe", "Help"), "", `
<p class="lead">${L("Hier stehen die häufigsten Lösungen. Kommst du nicht weiter, schreib an", "These are the most common fixes. If you are still stuck, write to")} ${MAIL}.</p>
<h2>${L("Häufige Probleme", "Common problems")}</h2>
${qa.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}
<h2>${L("Diese KI-Seiten werden unterstützt", "Supported AI sites")}</h2>
${ul("ChatGPT (chatgpt.com)", "Claude (claude.ai)", "Gemini (gemini.google.com)", "Grok (grok.com, x.com)", "Perplexity (perplexity.ai)")}
<h2>${L("Diese Dateien werden maskiert", "Files that get masked")}</h2>
${ul(L("Word (docx) und Excel (xlsx)", "Word (docx) and Excel (xlsx)"), L("PDF, auch gescannte", "PDF, including scans"), L("Bilder und Screenshots, zum Beispiel PNG und JPG", "Images and screenshots, for example PNG and JPG"), "TXT, MD, CSV, JSON, XML, HTML, LOG")}
<h2>${L("Fehler melden", "Report a problem")}</h2>
<p>${L("Schreib uns, auf welcher KI-Seite es passiert ist, was du getan hast und welche Version du nutzt. Sie steht in Chrome unter „Erweiterungen verwalten“. Bitte schick keine echten Daten mit, auch nicht auf Screenshots.", "Tell us which AI site it happened on, what you did and which version you use. You find it in Chrome under “Manage extensions”. Please don't include real data, not even in screenshots.")}</p>
<p><a href="${STORE}">${L("MOM Shield im Chrome Web Store", "MOM Shield in the Chrome Web Store")}</a> · <a href="${base}${lang === "de" ? "" : "en/"}privacy.html">${L("Datenschutzerklärung", "Privacy policy")}</a></p>`),
  };
}

export function privacy({ lang }) {
  const L = (de, en) => (lang === "de" ? de : en);
  const h = (de, en) => `<h2>${L(de, en)}</h2>`;
  const p = (de, en) => `<p>${L(de, en)}</p>`;
  return {
    title: L("Datenschutzerklärung von MOM Shield", "MOM Shield privacy policy"),
    desc: L("Welche Daten die Chrome-Erweiterung MOM Shield und diese Website verarbeiten.", "Which data the MOM Shield Chrome extension and this website process."),
    body: wrap(L("Datenschutzerklärung", "Privacy policy"), L("Stand: 28. Dezember 2026", "As of 28 December 2026"), `
${p("Diese Erklärung gilt für die Chrome-Erweiterung MOM Shield und für diese Website. Kurz gesagt: Die Erweiterung verarbeitet deine Inhalte nur auf deinem Gerät. Wir erhalten sie nicht.",
    "This policy covers the MOM Shield Chrome extension and this website. In short: the extension processes your content only on your device. We do not receive it.")}
${h("1. Verantwortlicher", "1. Controller")}
<p>Michael Werkmann<br>Kolpingstraße 4<br>73453 Abtsgmünd<br>${L("Deutschland", "Germany")}<br>${MAIL}</p>
${h("2. Was die Erweiterung verarbeitet", "2. What the extension processes")}
${p("Auf den unterstützten KI-Seiten (ChatGPT, Claude, Gemini, Grok, Perplexity) verarbeitet MOM Shield:", "On the supported AI sites (ChatGPT, Claude, Gemini, Grok, Perplexity), MOM Shield processes:")}
${ul(L("Text, den du in das Chatfeld eingibst", "text you enter in the chat field"),
     L("Dateien und Bilder, die du hochlädst oder in ein Projekt legst, einschließlich Texterkennung in Bildern und Scans", "files and images you upload or add to a project, including text recognition in images and scans"),
     L("Antworten und Dateien der KI, um Platzhalter durch die echten Werte zu ersetzen und sie auf deinen Wunsch zu speichern", "answers and files from the AI, to replace placeholders with the real values and to save them when you ask"),
     L("Downloads von den unterstützten KI-Seiten, um dir das Speichern im Projekt anzubieten; andere Downloads werden ignoriert", "downloads from the supported AI sites, to offer saving them to a project; other downloads are ignored"),
     L("deine Einstellungen und eigenen Regeln", "your settings and custom rules"))}
${p("Darin können personenbezogene Daten stecken, auch besonders schützenswerte wie Gesundheitsangaben, sowie Kontodaten und Passwörter. Genau diese soll MOM Shield erkennen und ersetzen.",
    "This can contain personal data, including special categories such as health information, as well as bank details and passwords. Finding and replacing exactly these is the purpose of MOM Shield.")}
${h("3. Wo die Verarbeitung stattfindet", "3. Where processing happens")}
${p("Erkennung, Texterkennung und das KI-Modell für Namen sind in der Erweiterung enthalten und laufen in deinem Browser. Es gibt keinen Server von uns, an den Inhalte gesendet werden. Die Erweiterung enthält kein Tracking und keine Werbung.",
    "Detection, text recognition and the AI model for names are part of the extension and run in your browser. We operate no server that content is sent to. The extension contains no tracking and no advertising.")}
${h("4. Was gespeichert wird", "4. What is stored")}
${p("Im Speicher deines Browsers liegen die Zuordnung zwischen Platzhaltern und echten Werten, deine Projekte und Dokumente, Regeln und Einstellungen. Diese Daten sind nicht zusätzlich verschlüsselt. Schütze deshalb dein Benutzerkonto auf dem Computer.",
    "Your browser's storage holds the mapping between placeholders and real values, your projects and documents, rules and settings. This data is not additionally encrypted, so protect your user account on the computer.")}
${p("Verbindest du einen Ordner, liest MOM Shield die Dateien darin und legt maskierte Kopien und KI-Ergebnisse in Unterordnern ab. Gespeicherte Antworten können auch in deinem Download-Ordner landen.",
    "If you connect a folder, MOM Shield reads the files in it and writes masked copies and AI results to subfolders. Saved answers may also go to your downloads folder.")}
${p("Die Daten bleiben, bis du sie löschst oder die Erweiterung entfernst. Dateien auf deinem Computer löschst du selbst.", "The data stays until you delete it or remove the extension. You delete files on your computer yourself.")}
${h("5. Was der KI-Anbieter bekommt", "5. What the AI provider gets")}
${p("Nach deiner Freigabe geht die maskierte Nachricht oder Datei an die KI-Seite, die du gerade nutzt. Werte, die du freigibst oder die nicht erkannt wurden, gehen unverändert mit. Für die weitere Verarbeitung gilt die Datenschutzerklärung des jeweiligen Anbieters.",
    "After your approval, the masked message or file goes to the AI site you are using. Values you release or that were not detected are sent unchanged. The provider's own privacy policy applies to further processing.")}
${p("Speicherst du eine von ChatGPT erzeugte Datei, ruft die Erweiterung sie vom Dateispeicher von ChatGPT ab (oaiusercontent.com).", "If you save a file created by ChatGPT, the extension fetches it from ChatGPT's file storage (oaiusercontent.com).")}
${h("6. Verbindung zur Desktop-App", "6. Connection to the desktop app")}
${p("Nutzt du zusätzlich die MOM-Shield-App für Windows oder Mac und verbindest sie, tauschen beide Programme Regeln, Projekte und Dokumente auf demselben Computer aus (Adresse 127.0.0.1). Diese Daten verlassen den Computer dabei nicht.",
    "If you also use the MOM Shield app for Windows or Mac and connect it, both programs exchange rules, projects and documents on the same computer (address 127.0.0.1). This data does not leave the computer.")}
${h("7. Diese Website", "7. This website")}
${p("Die Website liegt bei GitHub Pages, einem Dienst der GitHub, Inc., USA. Beim Aufruf verarbeitet GitHub technisch notwendige Daten wie deine IP-Adresse, um die Seite auszuliefern und den Dienst abzusichern. Rechtsgrundlage ist unser berechtigtes Interesse an einer sicheren Bereitstellung (Art. 6 Abs. 1 lit. f DSGVO). Näheres steht in der <a href=\"https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement\">Datenschutzerklärung von GitHub</a>.",
    "This website is hosted on GitHub Pages, a service of GitHub, Inc., USA. When you visit, GitHub processes technically necessary data such as your IP address to deliver the page and secure the service. The legal basis is our legitimate interest in secure hosting (Art. 6(1)(f) GDPR). See <a href=\"https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement\">GitHub's privacy statement</a>.")}
${p("Wir setzen keine Cookies und keine Analysedienste ein. Schriften und Videos kommen von dieser Website selbst. Text, den du in die Live-Demo eintippst, bleibt in deinem Browser und wird weder gesendet noch gespeichert.",
    "We use no cookies and no analytics. Fonts and videos come from this website itself. Text you type into the live demo stays in your browser and is neither sent nor stored.")}
${h("8. Wenn du uns schreibst", "8. When you write to us")}
${p("Bei einer E-Mail verarbeiten wir deine Adresse und deine Nachricht, um zu antworten (Art. 6 Abs. 1 lit. b oder f DSGVO). Wir löschen sie, wenn sie nicht mehr gebraucht wird und keine gesetzliche Pflicht zur Aufbewahrung besteht.",
    "When you email us, we process your address and message in order to reply (Art. 6(1)(b) or (f) GDPR). We delete them once they are no longer needed and no legal retention duty applies.")}
${h("9. Keine Weitergabe zu anderen Zwecken", "9. No use for other purposes")}
${p("Wir verkaufen keine Nutzerdaten, nutzen sie nicht für Werbung und nicht zur Prüfung der Kreditwürdigkeit.", "We do not sell user data and do not use it for advertising or to assess creditworthiness.")}
${h("10. Deine Rechte", "10. Your rights")}
${p("Du hast nach der DSGVO das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch. Du kannst dich außerdem bei einer Datenschutzaufsicht beschweren, zum Beispiel beim Landesbeauftragten für den Datenschutz und die Informationsfreiheit Baden-Württemberg. Auf Daten, die nur auf deinem Gerät liegen, haben wir keinen Zugriff.",
    "Under the GDPR you have the right to access, rectification, erasure, restriction of processing, data portability and objection. You can also complain to a data protection authority, for example the State Commissioner for Data Protection and Freedom of Information Baden-Württemberg. We have no access to data that exists only on your device.")}
${h("11. Änderungen", "11. Changes")}
${p("Ändern sich Funktionen oder kommen kostenpflichtige Angebote dazu, passen wir diese Erklärung vorher an. Es gilt die hier veröffentlichte Fassung.", "If features change or paid offers are added, we update this policy beforehand. The version published here applies.")}`),
  };
}

export function imprint({ lang }) {
  const L = (de, en) => (lang === "de" ? de : en);
  const addr = `<p>Michael Werkmann<br>Kolpingstraße 4<br>73453 Abtsgmünd<br>${L("Deutschland", "Germany")}</p>`;
  return {
    title: L("Impressum von MOM Shield", "MOM Shield legal notice"),
    desc: L("Anbieter und Kontakt.", "Provider and contact."),
    body: wrap(L("Impressum", "Legal notice"), L("Angaben gemäß § 5 DDG", "Information under Section 5 DDG (German Digital Services Act)"), `
<h2>${L("Anbieter", "Provider")}</h2>${addr}
<h2>${L("Kontakt", "Contact")}</h2><p>${L("E-Mail", "Email")}: ${MAIL}</p>
<h2>${L("Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV", "Responsible for content under Section 18(2) MStV")}</h2>${addr}
<h2>${L("Streitbeilegung", "Dispute resolution")}</h2><p>${L("Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.", "We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.")}</p>
<h2>${L("Links zu anderen Websites", "Links to other websites")}</h2><p>${L("Für Inhalte verlinkter Websites sind deren Betreiber verantwortlich. Erfahren wir von einem Rechtsverstoß, entfernen wir den Link.", "The operators of linked websites are responsible for their content. If we learn of an infringement, we remove the link.")}</p>
<h2>${L("Urheberrecht und Marken", "Copyright and trademarks")}</h2><p>${L("Die Inhalte dieser Website unterliegen dem deutschen Urheberrecht. ChatGPT, Claude, Gemini, Grok, Perplexity, Chrome, Word, Excel, Windows und Mac sind Marken ihrer jeweiligen Inhaber. MOM Shield ist ein unabhängiges Produkt und mit diesen Unternehmen nicht verbunden.", "The content of this website is protected by German copyright law. ChatGPT, Claude, Gemini, Grok, Perplexity, Chrome, Word, Excel, Windows and Mac are trademarks of their respective owners. MOM Shield is an independent product and is not affiliated with these companies.")}</p>
<h2>${L("Schriften", "Fonts")}</h2><p>Geist, Archivo Black: SIL Open Font License 1.1</p>`),
  };
}

export function missing({ lang, base }) {
  return {
    title: "Seite nicht gefunden", desc: "404",
    body: wrap("Diese Seite wurde wohl maskiert.", "", `<p class="lead">Unter dieser Adresse gibt es nichts. This page does not exist.</p><p><br><a class="cta" href="${base}">Zur Startseite</a></p>`),
  };
}
