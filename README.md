# lernen.

Englisch-Grammatik und Vokabeln üben – allein (Handy, Tablet, Laptop) oder im Tafelmodus mit Teams.

- **Grammatik fest eingebaut**: Themen statt Klassen, je Thema 3 Stufen (5/6, 7/8, 9/10 – nur Inhalt/Sprache) × 3 Niveaus (leicht, mittel, schwer).
- **Aufgaben entstehen automatisch** aus der Satzbank (`src/content/sentences.js`): Richtige Form, Form einsetzen, Fehlerjagd, Satzbaustelle.
- **error vs. mistake**: erster Fehler → „Schau noch einmal hin“ (Selbstkorrektur = Flüchtigkeit), zweiter → Regel + Lösung (Verständnisproblem). Tippfehler werden erkannt. Jeder Fehler hat einen festen Typ (`TAGS` in `src/grammar.js`).
- **Keine Ranglisten, kein Zeitdruck** beim Alleinlernen. Lernstand anonym im Browser.
- **Vokabeln**: Liste einfügen → Karteikarten, Zuordnen, Tippen, Formen (eigene Wörter in der Grammatik).

## Entwickeln

```
npm install
npm run dev        # baut und startet auf http://localhost:3000
npm test           # prüft jeden Satz der Satzbank
```

Neue Sätze: in `src/content/sentences.js` im Format `My sister always [gets:get] up at seven.` ergänzen, dann `npm test`.

## Server

Wie die Uni-App: eigener LXC-Container auf Proxmox, `deploy/install-lxc.sh`, Updates mit `deploy/update.sh`, automatisch mit `deploy/auto-update.sh 1h`. Erreichbar über Cloudflare Tunnel unter lernen.morten-schulz.de.
Anmelden ist nur zum Eintragen von Vokabellisten nötig (Passkey, Passwort aus `/etc/lernen.env` als Rückfall).
