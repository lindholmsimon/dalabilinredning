-- =====================================================================
-- Storage: 'media' (publika produkt-/fordonsbilder och logotyp, används i
-- delade offerter och PDF) och 'internal' (byggnationsbilder, kopplings-
-- scheman, dokument – endast inloggade med behörighet).
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('media', 'media', true, 10485760, array['image/jpeg','image/png','image/webp','image/svg+xml','image/gif']),
  ('internal', 'internal', false, 52428800, null)
on conflict (id) do nothing;

-- media: alla kan läsa (publik bucket), aktiva användare med redigeringsrätt kan skriva
create policy media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (private.has_perm('articles.manage') or private.has_perm('vehicles.manage')
              or private.has_perm('settings.manage') or private.has_perm('standard_quotes.edit')));
create policy media_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and (private.has_perm('articles.manage') or private.has_perm('vehicles.manage')
         or private.has_perm('settings.manage') or private.has_perm('standard_quotes.edit')));
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (private.has_perm('articles.manage') or private.has_perm('vehicles.manage')
         or private.has_perm('settings.manage')));

-- internal/builds/<build_id>/...  internal/vehicles/<model_id>/...  internal/articles/<article_id>/...
create or replace function private.internal_object_readable(p_name text)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare v_parts text[] := string_to_array(p_name, '/'); v_id uuid;
begin
  if array_length(v_parts,1) < 2 then return false; end if;
  begin v_id := v_parts[2]::uuid; exception when others then return false; end;
  return case v_parts[1]
    when 'builds' then private.can_see_build(v_id)
    when 'vehicles' then private.has_perm('vehicles.view')
    when 'articles' then private.has_perm('articles.view')
    else false end;
end $$;

create or replace function private.internal_object_writable(p_name text)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare v_parts text[] := string_to_array(p_name, '/'); v_id uuid;
begin
  if array_length(v_parts,1) < 3 then return false; end if;
  begin v_id := v_parts[2]::uuid; exception when others then return false; end;
  return case v_parts[1]
    when 'builds' then private.can_work_build(v_id)
    when 'vehicles' then private.has_perm('vehicles.knowledge')
    when 'articles' then private.has_perm('articles.manage')
    else false end;
end $$;
grant execute on function private.internal_object_readable(text), private.internal_object_writable(text) to authenticated;

create policy internal_read on storage.objects for select to authenticated
  using (bucket_id = 'internal' and private.internal_object_readable(name));
create policy internal_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'internal' and private.internal_object_writable(name));
create policy internal_delete on storage.objects for delete to authenticated
  using (bucket_id = 'internal' and (owner_id = auth.uid()::text or private.has_perm('builds.manage')));
