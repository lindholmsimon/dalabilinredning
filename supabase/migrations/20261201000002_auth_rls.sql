-- =====================================================================
-- Behörigheter, hjälpfunktioner, RLS, oföränderlighet och aktivitetslogg
-- =====================================================================

create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------
-- Roller och behörigheter (grunddata)
-- ---------------------------------------------------------------------
insert into public.roles (id, key, name, description) values
  (1, 'admin',    'Administratör', 'Fullständig tillgång till plattformen'),
  (2, 'seller',   'Säljare',       'Offerter, standardofferter (utkast), kunder, byggnationer och artikelregister'),
  (3, 'mechanic', 'Montör',        'Tilldelade byggnationer, monteringsanvisningar, artiklar och fordonshistorik');

insert into public.permissions (key, description) values
  ('settings.manage',        'Hantera företagsinställningar och offertutseende'),
  ('users.manage',           'Hantera användare och roller'),
  ('activity.view',          'Se fullständig aktivitetslogg'),
  ('vehicles.view',          'Se fordonsdatabasen'),
  ('vehicles.manage',        'Lägga till, redigera och arkivera fordon'),
  ('vehicles.knowledge',     'Skriva anteckningar, anvisningar och kända problem'),
  ('articles.view',          'Se artikelregistret'),
  ('articles.manage',        'Skapa och redigera artiklar'),
  ('categories.manage',      'Hantera artikelkategorier'),
  ('costs.view',             'Se inköpspriser, täckningsbidrag och marginaler'),
  ('suppliers.view',         'Se leverantörer'),
  ('suppliers.manage',       'Hantera leverantörer'),
  ('customers.view',         'Se kunder'),
  ('customers.manage',       'Hantera kunder'),
  ('quotes.view',            'Se offerter'),
  ('quotes.manage',          'Skapa och hantera offerter'),
  ('standard_quotes.view',   'Se standardofferter'),
  ('standard_quotes.edit',   'Skapa och redigera standardofferter i utkast'),
  ('standard_quotes.publish','Publicera och arkivera standardofferter'),
  ('builds.view_all',        'Se alla byggnationer'),
  ('builds.manage',          'Skapa och hantera byggnationer'),
  ('builds.assigned',        'Arbeta med tilldelade byggnationer'),
  ('builds.history',         'Se slutförda byggnationer'),
  ('testdata.manage',        'Radera testdata');

insert into public.role_permissions (role_id, permission_key)
select 1, key from public.permissions;

insert into public.role_permissions (role_id, permission_key) values
  (2,'vehicles.view'),(2,'vehicles.knowledge'),(2,'articles.view'),(2,'articles.manage'),
  (2,'costs.view'),(2,'suppliers.view'),(2,'customers.view'),(2,'customers.manage'),
  (2,'quotes.view'),(2,'quotes.manage'),(2,'standard_quotes.view'),(2,'standard_quotes.edit'),
  (2,'builds.view_all'),(2,'builds.manage'),(2,'builds.history'),(2,'builds.assigned'),
  (3,'vehicles.view'),(3,'vehicles.knowledge'),(3,'articles.view'),
  (3,'builds.assigned'),(3,'builds.history');

insert into public.company_settings (id) values (1);

-- ---------------------------------------------------------------------
-- Hjälpfunktioner (SECURITY DEFINER, läser profiler utan RLS-rekursion)
-- ---------------------------------------------------------------------
create or replace function private.is_active()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select p.active and p.role_id is not null from public.profiles p where p.id = auth.uid()), false)
$$;

create or replace function private.has_perm(p_key text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    join public.role_permissions rp on rp.role_id = p.role_id
    where p.id = auth.uid() and p.active and rp.permission_key = p_key)
$$;

create or replace function private.can_view_costs()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select case when not p.active or p.role_id is null then false
                when p.role_id = 1 then true
                when p.can_view_costs is not null then p.can_view_costs
                else exists (select 1 from public.role_permissions rp
                             where rp.role_id = p.role_id and rp.permission_key = 'costs.view') end
    from public.profiles p where p.id = auth.uid()), false)
$$;

grant execute on function private.is_active(), private.has_perm(text), private.can_view_costs() to authenticated;

-- Publikt anropbar sammanfattning av den inloggades behörigheter (för UI)
create or replace function public.my_access()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', p.id,
    'email', p.email,
    'full_name', p.full_name,
    'active', p.active,
    'role', r.key,
    'role_name', r.name,
    'can_view_costs', private.can_view_costs(),
    'permissions', coalesce((select jsonb_agg(rp.permission_key order by rp.permission_key)
                             from public.role_permissions rp where rp.role_id = p.role_id and p.active), '[]'::jsonb))
  from public.profiles p left join public.roles r on r.id = p.role_id
  where p.id = auth.uid()
$$;

-- ---------------------------------------------------------------------
-- Profil skapas automatiskt för nya auth-användare.
-- Första användaren blir aktiv administratör, övriga inaktiva utan roll
-- tills en administratör aktiverar dem (skydd mot öppen registrering).
-- ---------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_first boolean;
  v_role  smallint;
begin
  select not exists (select 1 from public.profiles) into v_first;
  v_role := case
    when v_first then 1
    -- roll kan sättas av admin-inbjudan (app_metadata sätts endast med service role)
    when (new.raw_app_meta_data ->> 'invited_role') in ('admin','seller','mechanic')
      then (select id from public.roles where key = new.raw_app_meta_data ->> 'invited_role')
    else null end;
  insert into public.profiles (id, email, full_name, role_id, active)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
          v_role, v_role is not null);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Endast användaradministratörer får ändra roll/aktiv/kostnadsbehörighet
create or replace function private.guard_profile_update()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (new.role_id is distinct from old.role_id
      or new.active is distinct from old.active
      or new.can_view_costs is distinct from old.can_view_costs
      or new.email is distinct from old.email)
     and not private.has_perm('users.manage')
     and current_user not in ('postgres','service_role','supabase_admin') then
    raise exception 'Behörighet saknas för att ändra roll eller status' using errcode = '42501';
  end if;
  if new.id = auth.uid() and old.role_id = 1 and (new.role_id is distinct from 1 or not new.active) then
    raise exception 'Du kan inte ta bort din egen administratörsbehörighet' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function private.guard_profile_update();

-- ---------------------------------------------------------------------
-- Aktivitetslogg
-- ---------------------------------------------------------------------
alter table public.activity_logs add column sensitive boolean not null default false;

create or replace function private.log_activity(
  p_action text, p_entity_type text, p_entity_id uuid, p_summary text,
  p_details jsonb default '{}'::jsonb, p_sensitive boolean default false)
returns void language sql security definer set search_path = ''
as $$
  insert into public.activity_logs (actor_id, action, entity_type, entity_id, summary, details, sensitive)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, p_summary, coalesce(p_details,'{}'::jsonb), p_sensitive);
$$;

create or replace function private.tg_log_article()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.log_activity('article.created','article',new.id,
      'Artikel skapad: ' || new.name || ' (' || new.article_number || ')');
  else
    if new.sale_price_ore is distinct from old.sale_price_ore then
      perform private.log_activity('article.price_changed','article',new.id,
        'Försäljningspris ändrat: ' || new.name,
        jsonb_build_object('from_ore', old.sale_price_ore, 'to_ore', new.sale_price_ore));
    end if;
    if new.archived is distinct from old.archived then
      perform private.log_activity(case when new.archived then 'article.archived' else 'article.restored' end,
        'article', new.id, case when new.archived then 'Artikel arkiverad: ' else 'Artikel återställd: ' end || new.name);
    end if;
  end if;
  return new;
end $$;
create trigger articles_log after insert or update on public.articles
  for each row execute function private.tg_log_article();

create or replace function private.tg_log_article_cost()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_name text;
begin
  if tg_op = 'UPDATE' and new.purchase_price_ore is not distinct from old.purchase_price_ore then
    return new;
  end if;
  select name into v_name from public.articles where id = new.article_id;
  if tg_op = 'UPDATE' then
    perform private.log_activity('article.cost_changed','article',new.article_id,
      'Inköpspris ändrat: ' || coalesce(v_name,''),
      jsonb_build_object('from_ore', old.purchase_price_ore, 'to_ore', new.purchase_price_ore), true);
  end if;
  return new;
end $$;
create trigger article_costs_log after update on public.article_costs
  for each row execute function private.tg_log_article_cost();

create or replace function private.tg_log_quote()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare labels jsonb := '{"draft":"Utkast","sent":"Skickad","accepted":"Accepterad","rejected":"Nekad","expired":"Utgången","archived":"Arkiverad"}';
begin
  if tg_op = 'INSERT' then
    perform private.log_activity('quote.created','quote',new.id,'Offert skapad: ' || new.quote_number);
  elsif new.status is distinct from old.status then
    perform private.log_activity('quote.status_changed','quote',new.id,
      'Offert ' || new.quote_number || ': ' || coalesce(labels->>old.status, old.status) || ' → ' || coalesce(labels->>new.status, new.status),
      jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return new;
end $$;
create trigger quotes_log after insert or update on public.quotes
  for each row execute function private.tg_log_quote();

create or replace function private.tg_log_sqv()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_name text;
begin
  select name into v_name from public.standard_quotes where id = new.standard_quote_id;
  if tg_op = 'INSERT' then
    perform private.log_activity('standard_quote.version_created','standard_quote',new.standard_quote_id,
      'Standardoffert ' || coalesce(v_name,'') || ' – version ' || new.version_no || ' skapad');
  elsif new.status is distinct from old.status then
    perform private.log_activity('standard_quote.' || new.status,'standard_quote',new.standard_quote_id,
      'Standardoffert ' || coalesce(v_name,'') || ' v' || new.version_no || ' ' ||
      case new.status when 'published' then 'publicerad' when 'archived' then 'arkiverad' else new.status end,
      jsonb_build_object('version_id', new.id, 'version_no', new.version_no));
  end if;
  return new;
end $$;
create trigger sqv_log after insert or update on public.standard_quote_versions
  for each row execute function private.tg_log_sqv();

create or replace function private.tg_log_build()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare labels jsonb := '{"planned":"Planerad","in_progress":"Pågående","completed":"Färdig","archived":"Arkiverad"}';
begin
  if tg_op = 'INSERT' then
    perform private.log_activity('build.created','build',new.id,'Byggnation skapad: ' || new.build_number);
  elsif new.status is distinct from old.status then
    perform private.log_activity('build.status_changed','build',new.id,
      'Byggnation ' || new.build_number || ': ' || (labels->>old.status) || ' → ' || (labels->>new.status));
  end if;
  return new;
end $$;
create trigger builds_log after insert or update on public.builds
  for each row execute function private.tg_log_build();

create or replace function private.tg_log_settings()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.log_activity('settings.updated','company_settings',null,'Företagsinställningar uppdaterade',
    case when new.labor_rate_ore is distinct from old.labor_rate_ore
         then jsonb_build_object('labor_rate_from', old.labor_rate_ore, 'labor_rate_to', new.labor_rate_ore)
         else '{}'::jsonb end);
  return new;
end $$;
create trigger company_settings_log after update on public.company_settings
  for each row execute function private.tg_log_settings();

create or replace function private.tg_log_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.role_id is distinct from old.role_id or new.active is distinct from old.active
     or new.can_view_costs is distinct from old.can_view_costs then
    perform private.log_activity('user.access_changed','profile',new.id,
      'Behörighet ändrad för ' || coalesce(nullif(new.full_name,''), new.email),
      jsonb_build_object('role_id', new.role_id, 'active', new.active, 'can_view_costs', new.can_view_costs));
  end if;
  return new;
end $$;
create trigger profiles_log after update on public.profiles
  for each row execute function private.tg_log_profile();

-- ---------------------------------------------------------------------
-- Oföränderlighet (ögonblicksbilder)
-- app.bypass_lock sätts endast av delete_test_data() (admin).
-- ---------------------------------------------------------------------
create or replace function private.bypass_lock()
returns boolean language sql stable set search_path = ''
as $$ select coalesce(current_setting('app.bypass_lock', true), '') = 'on' $$;

create or replace function private.tg_quote_version_immutable()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if private.bypass_lock() then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    if old.locked then raise exception 'En skickad offertversion kan inte raderas' using errcode = '42501'; end if;
    return old;
  end if;
  if old.locked then
    raise exception 'Offertversion % är låst (skickad). Skapa en ny version för att göra ändringar.', old.version_no
      using errcode = '42501';
  end if;
  return new;
end $$;
create trigger quote_versions_immutable before update or delete on public.quote_versions
  for each row execute function private.tg_quote_version_immutable();

create or replace function private.tg_quote_item_immutable()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_version uuid; v_locked boolean;
begin
  if private.bypass_lock() then return coalesce(new, old); end if;
  if tg_table_name = 'quote_items' then
    v_version := coalesce(new.version_id, old.version_id);
  else
    select qi.version_id into v_version from public.quote_items qi
     where qi.id = coalesce(new.quote_item_id, old.quote_item_id);
  end if;
  select locked into v_locked from public.quote_versions where id = v_version;
  if coalesce(v_locked, false) then
    raise exception 'Raderna i en skickad offertversion kan inte ändras' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger quote_items_immutable before insert or update or delete on public.quote_items
  for each row execute function private.tg_quote_item_immutable();
create trigger quote_item_costs_immutable before insert or update or delete on public.quote_item_costs
  for each row execute function private.tg_quote_item_immutable();

create or replace function private.tg_sqv_immutable()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if private.bypass_lock() then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception 'Publicerade eller arkiverade versioner kan inte raderas' using errcode = '42501';
    end if;
    return old;
  end if;
  if new.status is distinct from old.status and new.status in ('published','archived')
     and not private.has_perm('standard_quotes.publish')
     and current_user not in ('postgres','service_role','supabase_admin') then
    raise exception 'Behörighet saknas för att publicera eller arkivera standardofferter' using errcode = '42501';
  end if;
  if old.status <> 'draft' then
    if new.status = 'draft' then
      raise exception 'En publicerad version kan inte återgå till utkast. Skapa en ny version.' using errcode = '42501';
    end if;
    if (new.title, new.description, new.fixed_price_ore, new.vat_rate, new.show_item_prices, new.terms,
        new.validity_days, new.valid_until, new.images, new.items_total_ore, new.labor_minutes,
        new.version_no, new.standard_quote_id, new.vehicle_snapshot, new.company_snapshot, new.published_at)
       is distinct from
       (old.title, old.description, old.fixed_price_ore, old.vat_rate, old.show_item_prices, old.terms,
        old.validity_days, old.valid_until, old.images, old.items_total_ore, old.labor_minutes,
        old.version_no, old.standard_quote_id, old.vehicle_snapshot, old.company_snapshot, old.published_at) then
      raise exception 'Standardofferten är publicerad och låst. Skapa en ny version för att göra ändringar.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger sqv_immutable before update or delete on public.standard_quote_versions
  for each row execute function private.tg_sqv_immutable();

create or replace function private.tg_sq_item_immutable()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_version uuid; v_status text;
begin
  if private.bypass_lock() then return coalesce(new, old); end if;
  if tg_table_name = 'standard_quote_items' then
    v_version := coalesce(new.version_id, old.version_id);
  else
    select i.version_id into v_version from public.standard_quote_items i
     where i.id = coalesce(new.standard_quote_item_id, old.standard_quote_item_id);
  end if;
  select status into v_status from public.standard_quote_versions where id = v_version;
  if coalesce(v_status, 'draft') <> 'draft' then
    raise exception 'Innehållet i en publicerad standardoffert är låst' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger sqi_immutable before insert or update or delete on public.standard_quote_items
  for each row execute function private.tg_sq_item_immutable();
create trigger sqi_costs_immutable before insert or update or delete on public.standard_quote_item_costs
  for each row execute function private.tg_sq_item_immutable();

-- Arkiverade byggnationer är låsta; montörer får bara ändra arbetsfält.
create or replace function private.tg_build_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if private.bypass_lock() then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    raise exception 'Byggnationer raderas inte – arkivera i stället' using errcode = '42501';
  end if;
  if old.status = 'archived' and new.status = 'archived' then
    raise exception 'Arkiverade byggnationer kan inte ändras' using errcode = '42501';
  end if;
  if not private.has_perm('builds.manage')
     and current_user not in ('postgres','service_role','supabase_admin') then
    if (new.customer_id, new.brand_id, new.model_id, new.generation_id, new.variant_id, new.model_year,
        new.registration_number, new.vin, new.mechanic_id, new.sale_price_ore, new.estimated_minutes,
        new.build_number, new.title, new.source_type) is distinct from
       (old.customer_id, old.brand_id, old.model_id, old.generation_id, old.variant_id, old.model_year,
        old.registration_number, old.vin, old.mechanic_id, old.sale_price_ore, old.estimated_minutes,
        old.build_number, old.title, old.source_type) then
      raise exception 'Montörer kan endast uppdatera arbetstid, anteckningar, datum och status' using errcode = '42501';
    end if;
    if new.status = 'archived' then
      raise exception 'Endast administratör/säljare kan arkivera byggnationer' using errcode = '42501';
    end if;
  end if;
  if new.status = 'completed' and old.status <> 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
    new.end_date := coalesce(new.end_date, current_date);
  end if;
  return new;
end $$;
create trigger builds_guard before update or delete on public.builds
  for each row execute function private.tg_build_guard();

create or replace function private.tg_build_child_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_status text;
begin
  if private.bypass_lock() then return coalesce(new, old); end if;
  select status into v_status from public.builds
   where id = coalesce(new.build_id, old.build_id);
  if v_status = 'archived' then
    raise exception 'Arkiverade byggnationer kan inte ändras' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger build_items_guard before insert or update or delete on public.build_items
  for each row execute function private.tg_build_child_guard();

-- Kostnadsögonblicksbild skapas automatiskt för nya rader med artikel
create or replace function private.tg_snapshot_item_cost()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_cost bigint;
begin
  if new.article_id is null then return new; end if;
  select purchase_price_ore into v_cost from public.article_costs where article_id = new.article_id;
  if tg_table_name = 'build_items' then
    insert into public.build_item_costs (build_item_id, unit_cost_ore)
    values (new.id, coalesce(v_cost,0)) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger build_items_cost_snapshot after insert on public.build_items
  for each row execute function private.tg_snapshot_item_cost();

-- Artiklar med historik får inte raderas – arkivera i stället
create or replace function private.tg_article_delete_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if private.bypass_lock() then return old; end if;
  if exists (select 1 from public.quote_items where article_id = old.id)
     or exists (select 1 from public.build_items where article_id = old.id)
     or exists (select 1 from public.standard_quote_items where article_id = old.id) then
    raise exception 'Artikeln har historik i offerter eller byggnationer och kan endast arkiveras' using errcode = '23503';
  end if;
  return old;
end $$;
create trigger articles_delete_guard before delete on public.articles
  for each row execute function private.tg_article_delete_guard();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'roles','permissions','role_permissions','profiles','company_settings','document_counters',
    'vehicle_brands','vehicle_models','vehicle_generations','vehicle_variants','vehicle_knowledge_entries',
    'suppliers','article_categories','articles','article_costs','article_documents','article_vehicle_compatibility',
    'customers','customer_contacts','customer_article_prices',
    'quotes','quote_versions','quote_items','quote_item_costs',
    'standard_quotes','standard_quote_versions','standard_quote_items','standard_quote_item_costs',
    'quote_share_links','quote_recipients',
    'builds','build_items','build_item_costs','build_images','build_documents',
    'activity_logs','integration_connections']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- Roller/behörigheter
create policy roles_read on public.roles for select to authenticated using (private.is_active());
create policy permissions_read on public.permissions for select to authenticated using (private.is_active());
create policy role_permissions_read on public.role_permissions for select to authenticated using (private.is_active());
create policy role_permissions_write on public.role_permissions for all to authenticated
  using (private.has_perm('users.manage')) with check (private.has_perm('users.manage'));

-- Profiler
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or private.is_active());
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_update_admin on public.profiles for update to authenticated
  using (private.has_perm('users.manage')) with check (private.has_perm('users.manage'));

-- Inställningar
create policy settings_read on public.company_settings for select to authenticated using (private.is_active());
create policy settings_write on public.company_settings for update to authenticated
  using (private.has_perm('settings.manage')) with check (private.has_perm('settings.manage'));
create policy integrations_admin on public.integration_connections for all to authenticated
  using (private.has_perm('settings.manage')) with check (private.has_perm('settings.manage'));
-- document_counters: endast via funktioner (ingen policy)

-- Fordon
do $$
declare t text;
begin
  foreach t in array array['vehicle_brands','vehicle_models','vehicle_generations','vehicle_variants'] loop
    execute format('create policy %I on public.%I for select to authenticated using (private.has_perm(''vehicles.view''))', t || '_read', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (private.has_perm(''vehicles.manage''))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (private.has_perm(''vehicles.manage'')) with check (private.has_perm(''vehicles.manage''))', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (private.has_perm(''vehicles.manage''))', t || '_delete', t);
  end loop;
end $$;

create policy vke_read on public.vehicle_knowledge_entries for select to authenticated using (private.has_perm('vehicles.view'));
create policy vke_insert on public.vehicle_knowledge_entries for insert to authenticated
  with check (private.has_perm('vehicles.knowledge') and created_by = auth.uid());
create policy vke_update on public.vehicle_knowledge_entries for update to authenticated
  using (private.has_perm('vehicles.manage') or (created_by = auth.uid() and private.has_perm('vehicles.knowledge')))
  with check (private.has_perm('vehicles.knowledge'));
create policy vke_delete on public.vehicle_knowledge_entries for delete to authenticated
  using (private.has_perm('vehicles.manage') or (created_by = auth.uid() and private.has_perm('vehicles.knowledge')));

-- Leverantörer
create policy suppliers_read on public.suppliers for select to authenticated using (private.has_perm('suppliers.view'));
create policy suppliers_write on public.suppliers for all to authenticated
  using (private.has_perm('suppliers.manage')) with check (private.has_perm('suppliers.manage'));

-- Kategorier
create policy categories_read on public.article_categories for select to authenticated using (private.is_active());
create policy categories_write on public.article_categories for all to authenticated
  using (private.has_perm('categories.manage')) with check (private.has_perm('categories.manage'));

-- Artiklar
create policy articles_read on public.articles for select to authenticated using (private.has_perm('articles.view'));
create policy articles_insert on public.articles for insert to authenticated with check (private.has_perm('articles.manage'));
create policy articles_update on public.articles for update to authenticated
  using (private.has_perm('articles.manage')) with check (private.has_perm('articles.manage'));
create policy articles_delete on public.articles for delete to authenticated using (private.has_perm('articles.manage'));

create policy article_costs_read on public.article_costs for select to authenticated using (private.can_view_costs());
create policy article_costs_insert on public.article_costs for insert to authenticated
  with check (private.has_perm('articles.manage'));
create policy article_costs_update on public.article_costs for update to authenticated
  using (private.can_view_costs() and private.has_perm('articles.manage'))
  with check (private.can_view_costs() and private.has_perm('articles.manage'));

create policy article_docs_read on public.article_documents for select to authenticated using (private.has_perm('articles.view'));
create policy article_docs_write on public.article_documents for all to authenticated
  using (private.has_perm('articles.manage')) with check (private.has_perm('articles.manage'));

create policy avc_read on public.article_vehicle_compatibility for select to authenticated using (private.has_perm('articles.view'));
create policy avc_write on public.article_vehicle_compatibility for all to authenticated
  using (private.has_perm('articles.manage')) with check (private.has_perm('articles.manage'));

-- Kunder
create policy customers_read on public.customers for select to authenticated
  using (private.has_perm('customers.view')
         or exists (select 1 from public.builds b where b.customer_id = customers.id and b.mechanic_id = auth.uid()));
create policy customers_insert on public.customers for insert to authenticated with check (private.has_perm('customers.manage'));
create policy customers_update on public.customers for update to authenticated
  using (private.has_perm('customers.manage')) with check (private.has_perm('customers.manage'));

create policy contacts_read on public.customer_contacts for select to authenticated using (private.has_perm('customers.view'));
create policy contacts_write on public.customer_contacts for all to authenticated
  using (private.has_perm('customers.manage')) with check (private.has_perm('customers.manage'));

create policy cap_read on public.customer_article_prices for select to authenticated using (private.has_perm('customers.view'));
create policy cap_write on public.customer_article_prices for all to authenticated
  using (private.has_perm('customers.manage')) with check (private.has_perm('customers.manage'));

-- Offerter (skrivning av versioner/rader sker via RPC-funktioner)
create policy quotes_read on public.quotes for select to authenticated using (private.has_perm('quotes.view'));
create policy quotes_update on public.quotes for update to authenticated
  using (private.has_perm('quotes.manage')) with check (private.has_perm('quotes.manage'));
create policy quote_versions_read on public.quote_versions for select to authenticated using (private.has_perm('quotes.view'));
create policy quote_items_read on public.quote_items for select to authenticated using (private.has_perm('quotes.view'));
create policy quote_item_costs_read on public.quote_item_costs for select to authenticated
  using (private.can_view_costs() and private.has_perm('quotes.view'));

-- Standardofferter
create policy sq_read on public.standard_quotes for select to authenticated using (private.has_perm('standard_quotes.view'));
create policy sq_update on public.standard_quotes for update to authenticated
  using (private.has_perm('standard_quotes.edit')) with check (private.has_perm('standard_quotes.edit'));
create policy sqv_read on public.standard_quote_versions for select to authenticated using (private.has_perm('standard_quotes.view'));
create policy sqi_read on public.standard_quote_items for select to authenticated using (private.has_perm('standard_quotes.view'));
create policy sqic_read on public.standard_quote_item_costs for select to authenticated
  using (private.can_view_costs() and private.has_perm('standard_quotes.view'));

-- Delningslänkar och mottagare (skapas/återkallas via RPC)
create policy share_links_read on public.quote_share_links for select to authenticated
  using (private.has_perm('quotes.view') or private.has_perm('standard_quotes.view'));
create policy recipients_read on public.quote_recipients for select to authenticated
  using (private.has_perm('standard_quotes.view'));

-- Byggnationer
create or replace function private.can_see_build(p_build uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.builds b where b.id = p_build and (
    private.has_perm('builds.view_all')
    or (b.mechanic_id = auth.uid() and private.has_perm('builds.assigned'))
    or (b.status in ('completed','archived') and private.has_perm('builds.history'))))
$$;
create or replace function private.can_work_build(p_build uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.builds b where b.id = p_build and (
    private.has_perm('builds.manage')
    or (b.mechanic_id = auth.uid() and private.has_perm('builds.assigned'))))
$$;
grant execute on function private.can_see_build(uuid), private.can_work_build(uuid) to authenticated;

create policy builds_read on public.builds for select to authenticated
  using (private.has_perm('builds.view_all')
         or (mechanic_id = auth.uid() and private.has_perm('builds.assigned'))
         or (status in ('completed','archived') and private.has_perm('builds.history')));
create policy builds_update on public.builds for update to authenticated
  using (private.has_perm('builds.manage') or (mechanic_id = auth.uid() and private.has_perm('builds.assigned')))
  with check (private.has_perm('builds.manage') or (mechanic_id = auth.uid() and private.has_perm('builds.assigned')));

create policy build_items_read on public.build_items for select to authenticated using (private.can_see_build(build_id));
create policy build_items_write on public.build_items for all to authenticated
  using (private.can_work_build(build_id)) with check (private.can_work_build(build_id));
create policy build_item_costs_read on public.build_item_costs for select to authenticated
  using (private.can_view_costs() and exists (select 1 from public.build_items bi where bi.id = build_item_id));

create policy build_images_read on public.build_images for select to authenticated using (private.can_see_build(build_id));
create policy build_images_insert on public.build_images for insert to authenticated
  with check (private.can_work_build(build_id) and uploaded_by = auth.uid());
create policy build_images_update on public.build_images for update to authenticated
  using (private.can_work_build(build_id)) with check (private.can_work_build(build_id));
create policy build_images_delete on public.build_images for delete to authenticated
  using (private.has_perm('builds.manage') or uploaded_by = auth.uid());

create policy build_docs_read on public.build_documents for select to authenticated using (private.can_see_build(build_id));
create policy build_docs_insert on public.build_documents for insert to authenticated
  with check (private.can_work_build(build_id) and uploaded_by = auth.uid());
create policy build_docs_delete on public.build_documents for delete to authenticated
  using (private.has_perm('builds.manage') or uploaded_by = auth.uid());

-- Aktivitetslogg
create policy activity_read on public.activity_logs for select to authenticated
  using (private.is_active() and (not sensitive or private.can_view_costs()));

-- ---------------------------------------------------------------------
-- Vy: faktiskt monterad utrustning (endast färdiga byggnationer)
-- ---------------------------------------------------------------------
create view public.vehicle_installed_items with (security_invoker = true) as
select bi.id, bi.build_id, b.build_number, b.brand_id, b.model_id, b.generation_id, b.variant_id,
       b.model_year, b.completed_at, b.actual_minutes, b.customer_id,
       bi.article_id, bi.article_number, bi.name, bi.description, bi.unit, bi.quantity,
       bi.unit_price_ore, bi.install_minutes, bi.notes, bi.item_type
from public.build_items bi
join public.builds b on b.id = bi.build_id
where bi.kind = 'installed' and b.status in ('completed','archived');
revoke all on public.vehicle_installed_items from anon;
