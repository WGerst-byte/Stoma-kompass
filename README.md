# StomaKompass

Mehrsprachige, barrierefreie Progressive Web App (PWA) für Menschen mit Ileostoma, Kolostoma und Urostoma in Österreich – sowie für Angehörige. Deutsch, Englisch, Türkisch und Kroatisch. Offline nutzbar, installierbar, ohne Anmeldung und ohne Tracking.

![Desktop-Ansicht](docs/preview-desktop.png)

## Schnellstart

Voraussetzung: Node.js 18 oder neuer.

```bash
npm start
```

Dann **http://localhost:4173** öffnen.

> Der Service Worker und die Installation funktionieren nur über `http://localhost` oder HTTPS, nicht über `file://`. Für einen schnellen Test reicht `npm start`; für die Produktion genügt jedes Static Hosting mit HTTPS.

## Funktionen

- **Stoma-Filter** (Ileostoma, Kolostoma, Urostoma, alle): passt Tipps, Ernährung, Warnzeichen und Notfall-Check sofort an; Auswahl bleibt lokal gespeichert.
- **Vier Sprachen:** Deutsch (Standard), Englisch, Türkisch, Kroatisch – komplette Oberfläche und Kernratgeber.
- **Inhalte:** Stomapflege in 9 Schritten, ein-/zweiteilige Systeme, Produkte, Geruch, Ernährung und Flüssigkeit, Hautprobleme, Reisen, Sport, Arbeit, Nähe, Österreich-Kasse/Bandagist, Notfall.
- **Interaktiver Notfall-Check:** rote/orange Warnzeichen, sofortige Ampel-Auswertung, Notrufnummern 144/112/1450/142.
- **Notfall- und Reisekarte:** ausfüllen, lokal speichern, einseitig auf A4 drucken – inkl. vier Sprachphrasen.
- **Trinktracker und Reisecheckliste** mit lokalem Fortschritt.
- **PWA:** Manifest, maskable Icon, Service Worker, Offline-Cache, Installationshinweis, Update-Banner.
- **Barrierefreiheit:** WCAG 2.1 AA angestrebt; große Schrift, hohe Kontraste, Tastaturbedienung, Fokusmanagement, `aria-live`, reduzierte Bewegung, Druckansicht.

## Projektstruktur

```
.
├── index.html                 App-Shell, Navigation, Icon-Sprite
├── manifest.json              PWA-Manifest
├── sw.js                      Service Worker (Offline-Cache)
├── server.js                  lokaler Static-Server ohne Abhängigkeiten
├── package.json
├── KONZEPT.md                 Inhalte, Übersetzungen, Icon, Architektur, Quellen
├── README.md
└── assets/
    ├── css/styles.css         Designsystem und responsive Layouts
    ├── js/app.js              Routing, i18n, Filter, Notfall-Check, Druck
    ├── js/data/de.js          deutsche Inhalte
    ├── js/data/en.js          englische Inhalte
    ├── js/data/tr.js          türkische Inhalte
    ├── js/data/hr.js          kroatische Inhalte
    └── icons/                 SVG-/PNG-Icons und Flaggen
```

## Inhalte bearbeiten

Alle Texte liegen in `assets/js/data/<sprache>.js`. Die vier Dateien haben dieselbe Struktur. Nach Änderungen:

```bash
npm run check
```

Das prüft JavaScript-Syntax und die Gültigkeit des Manifests.

### Neue Sprache ergänzen

1. `assets/js/data/xx.js` anlegen (Struktur von `de.js` übernehmen).
2. In `index.html` vor `app.js` einbinden.
3. `LANGS` in `assets/js/app.js` ergänzen.
4. Flagge unter `assets/icons/flag-xx.svg` ergänzen.
5. In `sw.js` in `PRECACHE` aufnehmen und `VERSION` erhöhen.
6. `manifest.json` bleibt zunächst deutsch; die App-Sprache wird separat gewählt.

### PWA-Update ausliefern

`VERSION` in `sw.js` erhöhen (z. B. `stomakompass-v1.0.1`). Beim nächsten Besuch zeigt die App den Update-Hinweis; nach Bestätigung wird neu geladen. Der Cache wird beim Aktivieren bereinigt.

## Veröffentlichen auf GitHub

Schritt-für-Schritt-Anleitung inkl. GitHub Pages, PWA-Update und Troubleshooting: [GITHUB.md](GITHUB.md).

## Deployment

Jedes Static Hosting mit HTTPS ist geeignet, z. B. Netlify, Vercel, GitHub Pages oder ein eigener Webserver. Alle Dateien inklusive `manifest.json` und `sw.js` müssen im Web-Root bzw. im gewünschten Unterverzeichnis liegen; die Pfade sind relativ gehalten.

Wichtig:

- `sw.js` muss unter derselben Origin und im Scope der App erreichbar sein.
- Bei einem Unterverzeichnis die relativen Pfade beibehalten.
- Nach Änderungen die Service-Worker-Version erhöhen.
- Keine externen Tracker ergänzen, ohne Datenschutztext und CSP anzupassen.

## Qualitätssicherung

Empfohlen vor einem Livegang:

```bash
npm run check
```

Zusätzlich wurden im Projekt getestet:

- Playwright: Filter, Sprachwechsel, Notfall-Ampel, Karten-Persistenz, Reisecheckliste, alle Routen in vier Sprachen, mobiles Menü.
- axe-core: 0 WCAG-2.1-A/AA-Verstöße auf 28 Seitenkombinationen (7 Seiten × 4 Sprachen) und in mobilen/interaktiven Zuständen.
- Offline-Test: Reload ohne Netz, Offline-Banner, Service-Worker-Cache.
- Drucktest: Notfallkarte als einseitiges A4-PDF.
- Responsive Tests bei 360, 390, 768, 1024 und 1280 px.

**Wichtig:** Automatisierte Barrierefreiheitstests ersetzen kein Nutzertesting. Vor dem Livegang sind ein medizinisches Review sowie Tests mit älteren Menschen, Screenreader-Nutzer:innen und mehrsprachigen Zielgruppen erforderlich.

## Medizinischer Hinweis

Die Inhalte sind redaktionell erstellt und **nicht ärztlich geprüft**. Sie ersetzen keine Diagnose, Beratung oder Behandlung durch qualifiziertes medizinisches Fachpersonal. Bei akuten oder unklaren Beschwerden: Ärztin/Arzt, Stoma-Fachperson oder Notruf 144/112.

## Lizenz / Nutzung

Dieses Projekt ist als Arbeitsgrundlage für ein unabhängiges Informationsangebot gedacht. Vor einer Veröffentlichung müssen Impressum, Datenschutzerklärung, medizinische Freigabe und ggf. Lizenzfragen geklärt werden. Markennamen Dritter dienen nur der Orientierung; es besteht keine kommerzielle Verbindung.
