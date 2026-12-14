# 2nd Brain

Persönlicher Planer für Oberstufe und Alltag: Notizen (Cornell und weitere Vorlagen) und Karteikarten mit Wiederholungsplan wie in Anki. Läuft als Web-App (PWA) auf iPhone, iPad und Mac, auch offline.

## Funktionen (Stand Grundgerüst)

- **Karteikarten:** Stapel anlegen, Karten erstellen, lernen mit „Nochmal / Schwer / Gut / Einfach“ (SM-2-Verfahren, wie Anki).
- **Notizen** mit Vorlagen:
  - **Cornell:** Stichworte/Fragen, Notizen, Zusammenfassung. Jede Zeile der Fragen-Spalte wird per Knopfdruck eine Karteikarte. Mit `Frage :: Antwort` gibst du die Antwort direkt an.
  - **Vokabeln** und **Begriffe & Formeln:** Tabelle, jede Zeile wird eine Karteikarte.
  - **Freitext.**
- **Heute:** fällige Karten und zuletzt bearbeitete Notizen.

- **Sync:** Mit einem Konto (E-Mail + Passwort) gleichen sich alle Geräte automatisch ab. Die Daten liegen lokal (IndexedDB) und zusätzlich in Supabase.

## Entwickeln

```bash
npm install
npm run dev     # http://localhost:5173
npm test
npm run build
```

Auf iPhone/iPad: Seite in Safari öffnen → Teilen → „Zum Home-Bildschirm“.

## Einrichtung (einmalig)

### 1. Online stellen (GitHub Pages)

Im Repo unter **Settings → Pages** bei „Source“ **GitHub Actions** wählen. Nach jedem Merge in `main` wird die App veröffentlicht unter
`https://5dsk6j28np-spec.github.io/2nd-brain/`.

### 2. Sync (Supabase, kostenloser Plan)

1. Auf supabase.com ein Konto und ein neues Projekt anlegen.
2. Im Projekt unter **SQL Editor** den Inhalt von [`supabase/schema.sql`](supabase/schema.sql) ausführen.
3. Unter **Project Settings → API** die **Project URL** und den **anon/public key** kopieren.
4. Im GitHub-Repo unter **Settings → Secrets and variables → Actions → Variables** anlegen:
   - `SUPABASE_URL` = Project URL
   - `SUPABASE_ANON_KEY` = anon/public key
5. Deploy neu starten (Actions → „Deploy to GitHub Pages“ → „Run workflow“).
6. In der App unter **Sync** ein Konto erstellen und auf jedem Gerät damit anmelden.

Der anon key darf öffentlich sein: Die Tabelle ist per Row Level Security geschützt, jeder sieht nur seine eigenen Einträge.

Lokal entwickeln mit Sync: `.env.local` mit `VITE_SUPABASE_URL=…` und `VITE_SUPABASE_ANON_KEY=…` anlegen.
