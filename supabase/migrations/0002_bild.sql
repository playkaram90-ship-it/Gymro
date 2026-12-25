-- Nur nötig, wenn 0001 schon vor Version 1.1 eingespielt wurde. Mehrfach ausführen schadet nicht.
alter table profiles add column if not exists pic text check (char_length(pic) < 60000 and pic like 'data:image/jpeg;base64,%');
grant insert (pic), update (pic) on profiles to authenticated;
