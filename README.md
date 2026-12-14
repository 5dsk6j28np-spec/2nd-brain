# 2nd Brain

Persönlicher Planer für Oberstufe und Alltag: Notizen (Cornell und weitere Vorlagen) und Karteikarten mit Wiederholungsplan wie in Anki. Läuft als Web-App (PWA) auf iPhone, iPad und Mac, auch offline.

## Funktionen

- **Heute (Dashboard):** Kennzahlen, Wochenübersicht mit Terminen und Aufgaben, Lernstapel, nächste Klausuren, bald Fälliges, zuletzt bearbeitete Notizen, Schnell-Eingabe.
- **Planer:** Aufgaben mit Fälligkeitsdatum, Monatskalender und Übersicht nach Fach; Klausurenplan mit Countdown und Lernplan (Themen werden auf die Tage bis zur Klausur verteilt).
- **Fokus:** Lern-Timer mit Reise-Motiv (Ziel = Fach), Flugbuch und Lernzeit pro Fach.
- **Suche** (⌘K / Strg+K) über Notizen, Ordner, Stapel, Karten, Aufgaben und Klausuren.
- **Karten:** Stapel, Karten mit Text und Bildern, Karten aus Fotos (Bereiche verdecken oder Texterkennung auf dem Gerät), Lernen mit „Nochmal / Schwer / Gut / Einfach“ (SM-2, wie Anki).
- **Notizen** in Ordnern (mit Unterordnern), mit angehängten PDFs und Fotos (beim Schreiben nebeneinander sichtbar), Vorlage „Arbeitsblatt / PDF“ für mehrseitige Dokumente, Schreiben und Markieren auf Seiten (Apple Pencil), Verknüpfungen mit [[Titel]] und Rückverweisen, und Vorlagen Cornell, Vokabeln, Begriffe & Formeln und Freitext. Aus Cornell-Fragen (`Frage :: Antwort`) und Tabellenzeilen werden per Knopfdruck Karteikarten.
- **Statistik:** heute wiederholt, Serie, Trefferquote, Verlauf der letzten 14 Tage, Kartenstand.
- **Apple Kalender:** Termine eines iCloud-Kalenders erscheinen in der App; Aufgaben mit Datum lassen sich im Apple Kalender abonnieren.
- **Sync:** Mit einem Konto (E-Mail + Passwort) gleichen sich alle Geräte automatisch ab.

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
3. Project URL und Publishable Key stehen in [`.env`](.env) (bereits eingetragen).
4. Unter **Authentication → URL Configuration** als Site URL `https://5dsk6j28np-spec.github.io/2nd-brain/` eintragen (dorthin führt der Bestätigungslink aus der E-Mail).
5. In der App unter **Statistik → Konto & Sync** ein Konto erstellen und auf jedem Gerät damit anmelden.

Der Publishable Key darf öffentlich sein: Die Tabelle ist per Row Level Security geschützt, jeder sieht nur seine eigenen Einträge.


### 3. Update für bestehende Projekte

Wer die App schon vor ToDos und Kalender eingerichtet hat, führt einmal [`supabase/migration-002.sql`](supabase/migration-002.sql) im SQL Editor aus.

Für Klausuren, Fokus-Timer und Ordner zusätzlich [`supabase/migration-003.sql`](supabase/migration-003.sql) ausführen.

Für PDFs und Fotos (Dateispeicher) zusätzlich [`supabase/migration-004.sql`](supabase/migration-004.sql) ausführen.

### 4. Apple Kalender (Supabase Edge Function)

1. In Supabase links **Edge Functions** öffnen und eine neue Funktion mit dem Namen `calendar` im Editor anlegen.
2. Den Inhalt von [`supabase/functions/calendar/index.ts`](supabase/functions/calendar/index.ts) einfügen und bereitstellen.
3. In den Einstellungen der Funktion die JWT-Prüfung („Verify JWT“) ausschalten. Der Apple Kalender kann sich nicht anmelden; die Funktion prüft selbst, wer was sehen darf.
4. In der App unter **Statistik → Apple Kalender** den Freigabe-Link eines iCloud-Kalenders einfügen und „Abonnieren“ antippen.
