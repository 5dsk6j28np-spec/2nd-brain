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
