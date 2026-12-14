-- Einmal im Supabase-Dashboard unter "SQL Editor" ausführen.
create table if not exists public.items (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at bigint not null,
  server_updated_at timestamptz not null default now()
);

create index if not exists items_user_server_updated on public.items (user_id, server_updated_at);

create or replace function public.touch_server_updated_at() returns trigger
language plpgsql as $$
begin
  new.server_updated_at := now();
  return new;
end $$;

drop trigger if exists items_touch on public.items;
create trigger items_touch before insert or update on public.items
  for each row execute function public.touch_server_updated_at();

alter table public.items enable row level security;

drop policy if exists "eigene Einträge" on public.items;
create policy "eigene Einträge" on public.items
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Neuere Supabase-Projekte vergeben keine Rechte mehr automatisch an neue Tabellen.
grant select, insert, update, delete on public.items to authenticated;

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

-- Dateien (PDFs, Fotos) für Dokumente: privater Speicher, jeder sieht nur seinen eigenen Ordner.
insert into storage.buckets (id, name, public)
values ('files', 'files', false)
on conflict (id) do nothing;

drop policy if exists "eigene Dateien lesen" on storage.objects;
create policy "eigene Dateien lesen" on storage.objects for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "eigene Dateien hochladen" on storage.objects;
create policy "eigene Dateien hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "eigene Dateien ändern" on storage.objects;
create policy "eigene Dateien ändern" on storage.objects for update to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "eigene Dateien löschen" on storage.objects;
create policy "eigene Dateien löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
