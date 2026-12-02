# StomaKompass auf GitHub veröffentlichen

Diese Anleitung beschreibt den schnellsten Weg zu einer öffentlichen, installierbaren PWA über **GitHub Pages**.

## Voraussetzungen

- Ein GitHub-Konto.
- Die Dateien aus diesem Ordner (`stoma-kompass/`), nicht der übergeordnete Ordner.
- Für die PWA-Installation: **HTTPS** – GitHub Pages liefert automatisch HTTPS.

## Variante A: Ohne Git-Kenntnisse (Web-Upload)

1. Auf GitHub ein neues Repository anlegen, z. B. **`stoma-kompass`**.
   - **Public** wählen (GitHub Pages ist im Free-Plan für öffentliche Repositories verfügbar).
   - Kein README, keine .gitignore und keine Lizenz initial hinzufügen.
2. Im leeren Repository auf **„uploading an existing file“** klicken.
3. Den **Inhalt** von `stoma-kompass/` hineinziehen:
   - `index.html`, `manifest.json`, `sw.js`, `assets/`, `docs/`, `README.md`, `KONZEPT.md`, `package.json`, `server.js`, `.nojekyll`.
   - Nicht den Ordner `stoma-kompass` selbst als Unterordner hochladen.
4. Commit-Message z. B. `Initial StomaKompass PWA` und **Commit changes**.
5. Im Repository: **Settings → Pages**.
6. Unter **Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main`
   - **Folder:** `/ (root)`
   - **Save**
7. Nach 1–2 Minuten ist die Seite erreichbar unter:

   ```text
   https://<DEIN-GITHUB-NAME>.github.io/stoma-kompass/
   ```

8. Auf dem Smartphone öffnen und installieren:
   - Android/Chrome: Menü → „App installieren“ / „Zum Startbildschirm hinzufügen“
   - iPhone/Safari: Teilen → „Zum Home-Bildschirm“

## Variante B: Mit Git (Terminal)

Repository zuerst auf GitHub anlegen (leer, ohne README). Dann:

```bash
cd /root/Ergebnisse/stoma-kompass
git init
git add .
git commit -m "Initial StomaKompass PWA"
git branch -M main
git remote add origin https://github.com/<DEIN-GITHUB-NAME>/stoma-kompass.git
git push -u origin main
```

Danach **Settings → Pages** wie in Variante A einstellen.

### Mit GitHub CLI

Falls `gh` installiert und angemeldet ist:

```bash
gh auth login
cd /root/Ergebnisse/stoma-kompass
git init
git add .
git commit -m "Initial StomaKompass PWA"
git branch -M main
gh repo create stoma-kompass --public --source=. --remote=origin --push
```

GitHub Pages anschließend in den Repository-Einstellungen aktivieren.

## Nach dem ersten Deployment testen

1. Startseite lädt: `https://<NAME>.github.io/stoma-kompass/`
2. Sprachumschalter testen (Deutsch, English, Türkçe, Hrvatski).
3. Stoma-Filter testen und Seite neu laden – Auswahl muss erhalten bleiben.
4. Notfall-Check testen (rotes Warnzeichen → 144/112).
5. Notfallkarte ausfüllen und drucken.
6. App installieren; danach Flugmodus einschalten und die App erneut öffnen.
7. `manifest.json` und Icons im Browser-DevTools-Netzwerkwerkzeug prüfen (Status 200).

## Wichtige Hinweise

### Service Worker und Updates

GitHub Pages cached Dateien teilweise. Nach Änderungen:

1. `VERSION` in `sw.js` erhöhen, z. B. `stomakompass-v1.0.1`.
2. Committen und pushen.
3. Die App zeigt beim nächsten Besuch den Update-Hinweis; nach Bestätigung neu laden.

Falls eine alte Version hängen bleibt: Website-Daten in den Browser-Einstellungen löschen oder die Seite mit hartem Reload (Strg/Cmd + Shift + R) neu laden.

### Richtiger Ordner

Häufigster Fehler: Im Repository liegt ein Unterordner `stoma-kompass/` mit den Dateien. GitHub Pages sucht `index.html` im eingestellten Ordner. Richtig ist:

```text
repository/
├── index.html
├── manifest.json
├── sw.js
└── assets/
```

Nicht:

```text
repository/
└── stoma-kompass/
    ├── index.html
    └── ...
```

### Datenschutz und Impressum

GitHub Pages ist ein Hosting-Dienst. Auch wenn die App selbst keine Daten an einen Server sendet, verarbeitet GitHub technische Zugriffsdaten (z. B. IP-Adresse, Zeitpunkt, User-Agent). Das muss in einer Datenschutzerklärung für die veröffentlichte Website berücksichtigt werden. Vor dem Livegang außerdem ergänzen:

- Impressum (Betreiber, Anschrift, Kontakt),
- Datenschutzerklärung inkl. GitHub Pages,
- medizinischen Disclaimer (in der App vorhanden),
- ggf. rechtliche Prüfung, ob die App als Medizinprodukt einzustufen ist.

### Keine Geheimnisse veröffentlichen

Das Projekt enthält keine API-Keys oder Zugangsdaten. Trotzdem vor dem Push prüfen:

```bash
git status
git diff --cached
```

Keine `.env`-Dateien, Tokens oder personenbezogenen Daten committen.

## Optional: Eigene Domain

Unter **Settings → Pages → Custom domain** eine Domain eintragen und bei deinem DNS-Anbieter den CNAME setzen. Danach **Enforce HTTPS** aktivieren. Die relativen Pfade der App bleiben kompatibel.

## Wenn etwas nicht funktioniert

| Problem | Ursache / Lösung |
|---|---|
| 404 nach dem Aktivieren | Pages-Build abwarten; Branch/Folder prüfen; `index.html` muss im Root liegen. |
| Seite leer, Assets 404 | Dateien liegen eine Ebene zu tief; Repository-Inhalt prüfen. |
| Installation wird nicht angeboten | HTTPS/localhost nötig; Manifest und Icons prüfen; in Chrome „Installierbarkeit“ in DevTools. |
| Alte Version sichtbar | `VERSION` in `sw.js` erhöhen; Website-Daten löschen; Hard Reload. |
| Offline funktioniert nicht | Seite einmal mit Internet öffnen, damit der Service Worker installieren kann. |
| Sprache/Schriften falsch | Browser-Cache leeren; `?lang=de` bzw. `?lang=tr` testen. |
