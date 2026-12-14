-- Für bestehende Projekte: einmal im SQL Editor ausführen (Klausuren, Fokus-Timer, Ordner).
-- Die Liste erlaubter Datentypen entfällt, damit neue Funktionen keine weitere Migration brauchen.
alter table public.items drop constraint if exists items_kind_check;
