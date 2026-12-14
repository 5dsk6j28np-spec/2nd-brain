-- Für bestehende Projekte: einmal im SQL Editor ausführen (erlaubt ToDos und Lernstatistik im Sync).
alter table public.items drop constraint if exists items_kind_check;
alter table public.items add constraint items_kind_check
  check (kind in ('decks', 'cards', 'notes', 'todos', 'reviews'));

-- Kalender: geheimer Abo-Link für ToDos und der Freigabe-Link des iCloud-Kalenders.
create table if not exists public.calendar_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  feed_token uuid not null unique default gen_random_uuid(),
  ical_url text
);
alter table public.calendar_settings enable row level security;
drop policy if exists "eigene Einstellungen" on public.calendar_settings;
create policy "eigene Einstellungen" on public.calendar_settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.calendar_settings to authenticated;
