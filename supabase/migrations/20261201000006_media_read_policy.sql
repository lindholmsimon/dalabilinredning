-- 'media' är en publik bucket. Läspolicy för inloggade krävs för att kunna skriva över (upsert) en befintlig fil.
create policy media_read on storage.objects for select to authenticated using (bucket_id = 'media');
