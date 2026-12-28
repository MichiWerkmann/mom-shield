# MOM Shield Website

Live: https://mom-shield.com/ (GitHub Pages, Branch `main`, Ordner `/docs`)

Die Domain liegt bei Ionos und zeigt per DNS auf GitHub Pages. `docs/CNAME` nicht löschen. Die alte Adresse michiwerkmann.github.io/mom-shield leitet weiter.

## Ändern
Die HTML-Dateien in `docs/` werden erzeugt. Texte immer in `src/` ändern, dann im Ordner `website` bauen:

    node src/build.mjs

- `src/home.mjs`: Startseite, jeder Text als `L("deutsch", "english")`
- `src/pages.mjs`: Hilfe, Datenschutz, Impressum
- `src/build.mjs`: Kopf, Fuß, Menü
- `src/client.js`, `src/shared.mjs`: Live-Demo und Umschalter
- `docs/assets/site.css`: Gestaltung

## Bei jedem neuen Release der Erweiterung
1. `docs/assets/engine.js` durch `vendor/pii-mom.js` aus dem veröffentlichten Store-Paket ersetzen und neu bauen.
2. Unterstützte KI-Seiten, Dateitypen, Preis und Berechtigungen in `home.mjs` und `pages.mjs` abgleichen.

## Regeln
- Nur behaupten, was die im Store veröffentlichte Version kann. Kein „100 % sicher“, „DSGVO-konform“ als Garantie oder „für immer kostenlos“.
- Keine externen Schriften, Skripte oder Statistikdienste. Die Seite verbietet Netzwerkzugriffe per Content Security Policy.
- `latest.json` ist der Update-Feed der Desktop-App und gehört nicht zur Website.
