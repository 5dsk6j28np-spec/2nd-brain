# 2nd Brain

Persönlicher Planer für Oberstufe und Alltag: Notizen (Cornell und weitere Vorlagen) und Karteikarten mit Wiederholungsplan wie in Anki. Läuft als Web-App (PWA) auf iPhone, iPad und Mac, auch offline.

## Funktionen (Stand Grundgerüst)

- **Karteikarten:** Stapel anlegen, Karten erstellen, lernen mit „Nochmal / Schwer / Gut / Einfach“ (SM-2-Verfahren, wie Anki).
- **Notizen** mit Vorlagen:
  - **Cornell:** Stichworte/Fragen, Notizen, Zusammenfassung. Jede Zeile der Fragen-Spalte wird per Knopfdruck eine Karteikarte. Mit `Frage :: Antwort` gibst du die Antwort direkt an.
  - **Vokabeln** und **Begriffe & Formeln:** Tabelle, jede Zeile wird eine Karteikarte.
  - **Freitext.**
- **Heute:** fällige Karten und zuletzt bearbeitete Notizen.

Die Daten liegen vorerst nur im Browser des jeweiligen Geräts (IndexedDB). Der Abgleich zwischen den Geräten kommt im nächsten Schritt.

## Entwickeln

```bash
npm install
npm run dev     # http://localhost:5173
npm test
npm run build
```

Auf iPhone/iPad: Seite in Safari öffnen → Teilen → „Zum Home-Bildschirm“.
