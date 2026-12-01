-- =====================================================================
-- Affärslogik: offerter, standardofferter, byggnationer, delning
-- Alla skrivande funktioner är SECURITY DEFINER med explicita
-- behörighetskontroller och körs i en transaktion.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Gemensamma hjälpfunktioner
-- ---------------------------------------------------------------------
create or replace function private.require_perm(p_key text)
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.has_perm(p_key) then
    raise exception 'Behörighet saknas (%)', p_key using errcode = '42501';
  end if;
end $$;

create or replace function private.next_number(p_kind text)
returns text language plpgsql security definer set search_path = ''
as $$
declare v_year int := extract(year from now())::int; v_last int; v_prefix text;
begin
  insert into public.document_counters (kind, year, last) values (p_kind, v_year, 1)
  on conflict (kind, year) do update set last = public.document_counters.last + 1
  returning last into v_last;
  v_prefix := case p_kind when 'quote' then 'O' when 'build' then 'B' else upper(left(p_kind,1)) end;
  return v_prefix || '-' || v_year || '-' || lpad(v_last::text, 4, '0');
end $$;

create or replace function private.round_ore(p numeric)
returns bigint language sql immutable set search_path = ''
as $$ select round(p)::bigint $$;

-- Radbelopp: round(antal × á-pris) − round(brutto × rabatt%)
create or replace function private.line_total(p_qty numeric, p_unit bigint, p_discount numeric)
returns bigint language sql immutable set search_path = ''
as $$
  select private.round_ore(coalesce(p_qty,0) * coalesce(p_unit,0))
       - private.round_ore(private.round_ore(coalesce(p_qty,0) * coalesce(p_unit,0)) * coalesce(p_discount,0) / 100)
$$;

create or replace function private.company_snapshot()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'name', s.company_name, 'org_number', s.org_number, 'vat_number', s.vat_number,
    'address', s.address, 'postal_code', s.postal_code, 'city', s.city,
    'phone', s.phone, 'email', s.email, 'website', s.website, 'bankgiro', s.bankgiro,
    'logo_url', s.logo_url, 'primary_color', s.primary_color, 'accent_color', s.accent_color,
    'intro', s.quote_intro, 'footer', s.quote_footer,
    'show_product_images', s.show_product_images, 'show_vehicle_image', s.show_vehicle_image)
  from public.company_settings s where s.id = 1
$$;

create or replace function private.customer_snapshot(p_customer uuid, p_contact uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select jsonb_build_object(
      'id', c.id, 'name', c.name, 'customer_type', c.customer_type, 'org_number', c.org_number,
      'email', c.email, 'phone', c.phone, 'address', c.address, 'postal_code', c.postal_code, 'city', c.city,
      'contact', (select jsonb_build_object('name', cc.name, 'title', cc.title, 'email', cc.email, 'phone', cc.phone)
                  from public.customer_contacts cc where cc.id = p_contact and cc.customer_id = c.id))
    from public.customers c where c.id = p_customer), '{}'::jsonb)
$$;

create or replace function private.vehicle_snapshot(
  p_brand uuid, p_model uuid, p_generation uuid, p_variant uuid,
  p_year int default null, p_reg text default null, p_vin text default null)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'brand', (select name from public.vehicle_brands where id = p_brand),
    'model', (select name from public.vehicle_models where id = p_model),
    'generation', (select name from public.vehicle_generations where id = p_generation),
    'years', (select coalesce(year_from::text,'') || '–' || coalesce(year_to::text,'')
              from public.vehicle_generations where id = p_generation),
    'variant', (select name from public.vehicle_variants where id = p_variant),
    'body_type', (select body_type from public.vehicle_variants where id = p_variant),
    'model_year', p_year,
    'registration_number', nullif(upper(trim(p_reg)), ''),
    'vin', nullif(upper(trim(p_vin)), ''),
    'image_url', coalesce((select image_url from public.vehicle_generations where id = p_generation),
                          (select image_url from public.vehicle_models where id = p_model))))
$$;

-- ---------------------------------------------------------------------
-- Offertberäkning (samma regler som src/lib/pricing.ts)
-- ---------------------------------------------------------------------
create or replace function private.recalc_quote_version(p_version uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v public.quote_versions%rowtype;
  v_material bigint; v_labor bigint; v_sub bigint; v_disc bigint; v_net bigint; v_vat bigint;
  v_vat_base numeric; v_minutes int; v_default_vat numeric;
begin
  select * into v from public.quote_versions where id = p_version;
  update public.quote_items
     set line_total_ore = case when item_type = 'text' then 0
                               else private.line_total(quantity, unit_price_ore, discount_percent) end
   where version_id = p_version;

  select coalesce(sum(line_total_ore) filter (where item_type in ('article','custom')),0),
         coalesce(sum(line_total_ore) filter (where item_type = 'labor'),0),
         coalesce(sum(line_total_ore * vat_rate / 100),0),
         coalesce(sum(install_minutes),0)
    into v_material, v_labor, v_vat_base, v_minutes
    from public.quote_items where version_id = p_version;

  v_sub := v_material + v_labor;
  if v.package_price_ore is not null then
    v_net := v.package_price_ore;
    v_disc := v_sub - v_net;
  else
    v_disc := case v.discount_type
      when 'percent' then private.round_ore(v_sub * least(v.discount_value,100) / 100)
      when 'amount' then least(private.round_ore(v.discount_value * 100), v_sub)
      else 0 end;
    v_net := v_sub - v_disc;
  end if;
  select default_vat_rate into v_default_vat from public.company_settings where id = 1;
  if v_sub > 0 then
    v_vat := private.round_ore(v_vat_base * v_net / v_sub);
  else
    v_vat := private.round_ore(v_net * coalesce(v_default_vat,25) / 100);
  end if;

  update public.quote_versions set
    material_total_ore = v_material, labor_total_ore = v_labor, subtotal_ore = v_sub,
    discount_ore = v_disc, net_ore = v_net, vat_ore = v_vat, total_ore = v_net + v_vat,
    labor_minutes = v_minutes
  where id = p_version;
end $$;

-- Infogar rader i en offertversion. p_trust_costs = kostnader i payload får användas.
create or replace function private.insert_quote_items(
  p_version uuid, p_items jsonb, p_trust_costs boolean, p_old_costs jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  it jsonb; v_pos int := 0; v_id uuid; v_type text; v_cost bigint; v_article uuid;
  v_labor_cost bigint;
begin
  select labor_cost_ore into v_labor_cost from public.company_settings where id = 1;
  for it in select * from jsonb_array_elements(coalesce(p_items,'[]'::jsonb)) loop
    v_pos := v_pos + 1;
    v_type := coalesce(it->>'item_type','article');
    if v_type not in ('article','labor','custom','text') then
      raise exception 'Ogiltig radtyp: %', v_type;
    end if;
    v_article := nullif(it->>'article_id','')::uuid;
    if v_type in ('custom','text') then v_article := null; end if;
    if coalesce(trim(it->>'name'),'') = '' then
      raise exception 'Rad % saknar benämning', v_pos;
    end if;
    insert into public.quote_items (version_id, position, item_type, article_id, article_number, name,
      description, image_url, unit, quantity, unit_price_ore, discount_percent, vat_rate, install_minutes)
    values (p_version, v_pos, v_type, v_article, nullif(it->>'article_number',''), trim(it->>'name'),
      nullif(it->>'description',''), nullif(it->>'image_url',''), coalesce(nullif(it->>'unit',''),'st'),
      case when v_type = 'text' then 0 else coalesce((it->>'quantity')::numeric, 1) end,
      case when v_type = 'text' then 0 else coalesce((it->>'unit_price_ore')::bigint, 0) end,
      coalesce((it->>'discount_percent')::numeric, 0),
      coalesce((it->>'vat_rate')::numeric, 25),
      coalesce((it->>'install_minutes')::int, 0))
    returning id into v_id;

    if v_type <> 'text' then
      v_cost := null;
      if p_trust_costs and it ? 'unit_cost_ore' and nullif(it->>'unit_cost_ore','') is not null then
        v_cost := (it->>'unit_cost_ore')::bigint;
      elsif nullif(it->>'source_item_id','') is not null and p_old_costs ? (it->>'source_item_id') then
        v_cost := (p_old_costs->>(it->>'source_item_id'))::bigint;
      elsif v_article is not null then
        select purchase_price_ore into v_cost from public.article_costs where article_id = v_article;
      elsif v_type = 'labor' then
        v_cost := v_labor_cost;
      elsif v_type = 'custom' and it ? 'unit_cost_ore' and nullif(it->>'unit_cost_ore','') is not null then
        -- ny tillfällig rad: kostnaden får anges även utan läsbehörighet
        v_cost := (it->>'unit_cost_ore')::bigint;
      end if;
      insert into public.quote_item_costs (quote_item_id, unit_cost_ore)
      values (v_id, greatest(coalesce(v_cost, 0), 0));
    end if;
  end loop;
end $$;

-- Kopierar rader (inkl. kostnader) från en version till jsonb för vidare infogning
create or replace function private.quote_version_items_json(p_version uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'item_type', qi.item_type, 'article_id', qi.article_id, 'article_number', qi.article_number,
    'name', qi.name, 'description', qi.description, 'image_url', qi.image_url, 'unit', qi.unit,
    'quantity', qi.quantity, 'unit_price_ore', qi.unit_price_ore, 'discount_percent', qi.discount_percent,
    'vat_rate', qi.vat_rate, 'install_minutes', qi.install_minutes,
    'unit_cost_ore', qic.unit_cost_ore) order by qi.position), '[]'::jsonb)
  from public.quote_items qi
  left join public.quote_item_costs qic on qic.quote_item_id = qi.id
  where qi.version_id = p_version
$$;

-- ---------------------------------------------------------------------
-- Offert: skapa/spara (kärna)
-- ---------------------------------------------------------------------
create or replace function private.save_quote_core(p jsonb, p_trust_costs boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  q public.quotes%rowtype;
  v public.quote_versions%rowtype;
  v_quote_id uuid := nullif(p->>'quote_id','')::uuid;
  v_version_id uuid;
  v_settings public.company_settings%rowtype;
  v_old_costs jsonb := '{}'::jsonb;
  v_valid date;
begin
  select * into v_settings from public.company_settings where id = 1;
  v_valid := coalesce(nullif(p->>'valid_until','')::date, current_date + v_settings.quote_validity_days);

  if v_quote_id is null then
    insert into public.quotes (quote_number, title, customer_id, contact_id, brand_id, model_id, generation_id,
      variant_id, model_year, registration_number, vin, status, valid_until, owner_id, is_test_data,
      source_type, source_build_id, source_standard_quote_version_id, source_quote_id)
    values (private.next_number('quote'), nullif(p->>'title',''),
      nullif(p->>'customer_id','')::uuid, nullif(p->>'contact_id','')::uuid,
      nullif(p->>'brand_id','')::uuid, nullif(p->>'model_id','')::uuid,
      nullif(p->>'generation_id','')::uuid, nullif(p->>'variant_id','')::uuid,
      nullif(p->>'model_year','')::int, nullif(upper(trim(p->>'registration_number')),''),
      nullif(upper(trim(p->>'vin')),''), 'draft', v_valid, auth.uid(),
      coalesce((p->>'is_test_data')::boolean, false),
      coalesce(nullif(p->>'source_type',''),'manual'),
      nullif(p->>'source_build_id','')::uuid, nullif(p->>'source_standard_quote_version_id','')::uuid,
      nullif(p->>'source_quote_id','')::uuid)
    returning * into q;
    insert into public.quote_versions (quote_id, version_no, created_by) values (q.id, 1, auth.uid())
    returning * into v;
    update public.quotes set current_version_id = v.id where id = q.id;
  else
    select * into q from public.quotes where id = v_quote_id for update;
    if not found then raise exception 'Offerten finns inte'; end if;
    if q.status in ('accepted','archived') then
      raise exception 'En % offert kan inte ändras. Duplicera den för att skapa en ny.',
        case q.status when 'accepted' then 'accepterad' else 'arkiverad' end using errcode = '42501';
    end if;
    update public.quotes set
      title = nullif(p->>'title',''),
      customer_id = nullif(p->>'customer_id','')::uuid, contact_id = nullif(p->>'contact_id','')::uuid,
      brand_id = nullif(p->>'brand_id','')::uuid, model_id = nullif(p->>'model_id','')::uuid,
      generation_id = nullif(p->>'generation_id','')::uuid, variant_id = nullif(p->>'variant_id','')::uuid,
      model_year = nullif(p->>'model_year','')::int,
      registration_number = nullif(upper(trim(p->>'registration_number')),''),
      vin = nullif(upper(trim(p->>'vin')),''), valid_until = v_valid
    where id = q.id returning * into q;

    select * into v from public.quote_versions where id = q.current_version_id;
    if v.locked then
      -- skickad version är oföränderlig: ny version skapas
      insert into public.quote_versions (quote_id, version_no, created_by)
      values (q.id, (select max(version_no) + 1 from public.quote_versions where quote_id = q.id), auth.uid())
      returning * into v;
      update public.quotes set current_version_id = v.id, status = 'draft' where id = q.id;
      select coalesce(jsonb_object_agg(qi.id::text, qic.unit_cost_ore), '{}'::jsonb) into v_old_costs
        from public.quote_items qi join public.quote_item_costs qic on qic.quote_item_id = qi.id
       where qi.version_id = q.current_version_id;
    else
      select coalesce(jsonb_object_agg(qi.id::text, qic.unit_cost_ore), '{}'::jsonb) into v_old_costs
        from public.quote_items qi join public.quote_item_costs qic on qic.quote_item_id = qi.id
       where qi.version_id = v.id;
      delete from public.quote_items where version_id = v.id;
    end if;
  end if;

  update public.quote_versions set
    price_display = coalesce(nullif(p->>'price_display',''), 'itemized'),
    discount_type = coalesce(nullif(p->>'discount_type',''), 'none'),
    discount_value = coalesce(nullif(p->>'discount_value','')::numeric, 0),
    package_price_ore = nullif(p->>'package_price_ore','')::bigint,
    customer_message = nullif(p->>'customer_message',''),
    internal_notes = nullif(p->>'internal_notes',''),
    payment_terms = coalesce(nullif(p->>'payment_terms',''), v_settings.payment_terms),
    delivery_terms = coalesce(nullif(p->>'delivery_terms',''), v_settings.delivery_terms),
    other_terms = coalesce(nullif(p->>'other_terms',''), v_settings.other_terms),
    valid_until = v_valid,
    customer_snapshot = private.customer_snapshot(q.customer_id, q.contact_id),
    vehicle_snapshot = private.vehicle_snapshot(q.brand_id, q.model_id, q.generation_id, q.variant_id,
                                                q.model_year, q.registration_number, q.vin),
    company_snapshot = private.company_snapshot()
  where id = v.id;

  perform private.insert_quote_items(v.id, p->'items', p_trust_costs, v_old_costs);
  perform private.recalc_quote_version(v.id);

  return jsonb_build_object('quote_id', q.id, 'version_id', v.id, 'quote_number', q.quote_number,
                            'version_no', v.version_no);
end $$;

create or replace function public.save_quote(p jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_perm('quotes.manage');
  return private.save_quote_core(p - 'source_type' - 'is_test_data', private.can_view_costs());
end $$;

-- Låser aktuell version (ögonblicksbild)
create or replace function private.lock_current_version(p_quote uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare q public.quotes%rowtype; v public.quote_versions%rowtype; v_days int;
begin
  select * into q from public.quotes where id = p_quote for update;
  if not found then raise exception 'Offerten finns inte'; end if;
  select * into v from public.quote_versions where id = q.current_version_id;
  if not exists (select 1 from public.quote_items where version_id = v.id) then
    raise exception 'Offerten saknar rader';
  end if;
  if not v.locked then
    select quote_validity_days into v_days from public.company_settings where id = 1;
    update public.quote_versions set
      company_snapshot = private.company_snapshot(),
      customer_snapshot = private.customer_snapshot(q.customer_id, q.contact_id),
      valid_until = coalesce(valid_until, current_date + v_days),
      locked = true, locked_at = now()
    where id = v.id;
  end if;
  return v.id;
end $$;

create or replace function public.send_quote(p_quote_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_version uuid; q public.quotes%rowtype;
begin
  perform private.require_perm('quotes.manage');
  select * into q from public.quotes where id = p_quote_id;
  if q.status in ('accepted','archived','rejected') then
    raise exception 'Offerten kan inte skickas i nuvarande status';
  end if;
  v_version := private.lock_current_version(p_quote_id);
  update public.quotes set status = 'sent', sent_at = coalesce(sent_at, now()),
    valid_until = (select valid_until from public.quote_versions where id = v_version)
  where id = p_quote_id;
  return jsonb_build_object('quote_id', p_quote_id, 'version_id', v_version);
end $$;

create or replace function public.set_quote_status(p_quote_id uuid, p_status text)
returns void language plpgsql security definer set search_path = ''
as $$
declare q public.quotes%rowtype; v_locked boolean;
begin
  perform private.require_perm('quotes.manage');
  select * into q from public.quotes where id = p_quote_id for update;
  if not found then raise exception 'Offerten finns inte'; end if;
  if p_status not in ('accepted','rejected','expired','archived','restore') then
    raise exception 'Ogiltig status';
  end if;
  if p_status = 'restore' then
    select locked into v_locked from public.quote_versions where id = q.current_version_id;
    update public.quotes set status = case when v_locked then 'sent' else 'draft' end where id = q.id;
    return;
  end if;
  if p_status in ('accepted','rejected') then
    perform private.lock_current_version(q.id);
  end if;
  update public.quotes set status = p_status,
    accepted_at = case when p_status = 'accepted' then now() else accepted_at end,
    sent_at = case when p_status in ('accepted','rejected') then coalesce(sent_at, now()) else sent_at end
  where id = q.id;
end $$;

create or replace function public.new_quote_version(p_quote_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare q public.quotes%rowtype; v public.quote_versions%rowtype; v_new uuid;
begin
  perform private.require_perm('quotes.manage');
  select * into q from public.quotes where id = p_quote_id for update;
  if q.status in ('accepted','archived') then raise exception 'Offerten kan inte ändras i nuvarande status'; end if;
  select * into v from public.quote_versions where id = q.current_version_id;
  if not v.locked then return v.id; end if;
  insert into public.quote_versions (quote_id, version_no, price_display, discount_type, discount_value,
    package_price_ore, customer_message, internal_notes, payment_terms, delivery_terms, other_terms,
    valid_until, customer_snapshot, vehicle_snapshot, company_snapshot, created_by)
  values (q.id, (select max(version_no)+1 from public.quote_versions where quote_id = q.id), v.price_display,
    v.discount_type, v.discount_value, v.package_price_ore, v.customer_message, v.internal_notes,
    v.payment_terms, v.delivery_terms, v.other_terms, null, v.customer_snapshot, v.vehicle_snapshot,
    v.company_snapshot, auth.uid())
  returning id into v_new;
  perform private.insert_quote_items(v_new, private.quote_version_items_json(v.id), true);
  perform private.recalc_quote_version(v_new);
  update public.quotes set current_version_id = v_new, status = 'draft' where id = q.id;
  return v_new;
end $$;

create or replace function public.duplicate_quote(p_quote_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare q public.quotes%rowtype; v public.quote_versions%rowtype;
begin
  perform private.require_perm('quotes.manage');
  select * into q from public.quotes where id = p_quote_id;
  if not found then raise exception 'Offerten finns inte'; end if;
  select * into v from public.quote_versions where id = q.current_version_id;
  return private.save_quote_core(jsonb_build_object(
    'title', q.title, 'customer_id', q.customer_id, 'contact_id', q.contact_id,
    'brand_id', q.brand_id, 'model_id', q.model_id, 'generation_id', q.generation_id, 'variant_id', q.variant_id,
    'model_year', q.model_year, 'price_display', v.price_display, 'discount_type', v.discount_type,
    'discount_value', v.discount_value, 'package_price_ore', v.package_price_ore,
    'customer_message', v.customer_message, 'internal_notes', v.internal_notes,
    'payment_terms', v.payment_terms, 'delivery_terms', v.delivery_terms, 'other_terms', v.other_terms,
    'source_type', 'quote', 'source_quote_id', q.id,
    'items', private.quote_version_items_json(v.id)), true);
end $$;

-- Ny offert från byggnation: p_price_mode = 'historical' | 'current'
create or replace function public.create_quote_from_build(
  p_build_id uuid, p_price_mode text default 'historical', p_customer_id uuid default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare b public.builds%rowtype; v_kind text; v_items jsonb; v_settings public.company_settings%rowtype;
begin
  perform private.require_perm('quotes.manage');
  if not private.can_see_build(p_build_id) then raise exception 'Byggnationen finns inte' using errcode='42501'; end if;
  select * into b from public.builds where id = p_build_id;
  select * into v_settings from public.company_settings where id = 1;
  v_kind := case when exists (select 1 from public.build_items where build_id = b.id and kind = 'installed')
                 then 'installed' else 'planned' end;
  select coalesce(jsonb_agg(jsonb_build_object(
      'item_type', bi.item_type,
      'article_id', case when a.id is not null then bi.article_id end,
      'article_number', case when p_price_mode = 'current' and a.id is not null then a.article_number else bi.article_number end,
      'name', case when p_price_mode = 'current' and a.id is not null then a.name else bi.name end,
      'description', case when p_price_mode = 'current' and a.id is not null then a.description else bi.description end,
      'image_url', a.image_url,
      'unit', bi.unit, 'quantity', bi.quantity, 'vat_rate', bi.vat_rate, 'install_minutes', bi.install_minutes,
      'unit_price_ore', case
         when p_price_mode = 'current' and a.id is not null and not a.archived then a.sale_price_ore
         when p_price_mode = 'current' and bi.item_type = 'labor' then v_settings.labor_rate_ore
         else bi.unit_price_ore end,
      'unit_cost_ore', case
         when p_price_mode = 'current' and a.id is not null and not a.archived then coalesce(ac.purchase_price_ore, 0)
         when p_price_mode = 'current' and bi.item_type = 'labor' then v_settings.labor_cost_ore
         else coalesce(bic.unit_cost_ore, 0) end
    ) order by bi.position), '[]'::jsonb)
  into v_items
  from public.build_items bi
  left join public.articles a on a.id = bi.article_id
  left join public.article_costs ac on ac.article_id = bi.article_id
  left join public.build_item_costs bic on bic.build_item_id = bi.id
  where bi.build_id = b.id and bi.kind = v_kind;

  return private.save_quote_core(jsonb_build_object(
    'title', coalesce(b.title, 'Baserad på ' || b.build_number),
    'customer_id', coalesce(p_customer_id, b.customer_id),
    'brand_id', b.brand_id, 'model_id', b.model_id, 'generation_id', b.generation_id, 'variant_id', b.variant_id,
    'model_year', b.model_year, 'source_type', 'build', 'source_build_id', b.id,
    'internal_notes', 'Skapad från byggnation ' || b.build_number ||
       case when p_price_mode = 'current' then ' med aktuella priser' else ' med historiska priser' end,
    'items', v_items), true);
end $$;

-- ---------------------------------------------------------------------
-- Standardofferter
-- ---------------------------------------------------------------------
create or replace function private.insert_sq_items(p_version uuid, p_items jsonb, p_trust_costs boolean,
  p_old_costs jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare it jsonb; v_pos int := 0; v_id uuid; v_type text; v_cost bigint; v_article uuid; v_labor_cost bigint;
begin
  select labor_cost_ore into v_labor_cost from public.company_settings where id = 1;
  for it in select * from jsonb_array_elements(coalesce(p_items,'[]'::jsonb)) loop
    v_pos := v_pos + 1;
    v_type := coalesce(it->>'item_type','article');
    v_article := case when v_type in ('article','labor') then nullif(it->>'article_id','')::uuid end;
    if coalesce(trim(it->>'name'),'') = '' then raise exception 'Rad % saknar benämning', v_pos; end if;
    insert into public.standard_quote_items (version_id, position, item_type, article_id, article_number, name,
      description, image_url, unit, quantity, unit_price_ore, vat_rate, line_total_ore, install_minutes)
    values (p_version, v_pos, v_type, v_article, nullif(it->>'article_number',''), trim(it->>'name'),
      nullif(it->>'description',''), nullif(it->>'image_url',''), coalesce(nullif(it->>'unit',''),'st'),
      case when v_type = 'text' then 0 else coalesce((it->>'quantity')::numeric,1) end,
      case when v_type = 'text' then 0 else coalesce((it->>'unit_price_ore')::bigint,0) end,
      coalesce((it->>'vat_rate')::numeric,25),
      case when v_type = 'text' then 0 else private.line_total(coalesce((it->>'quantity')::numeric,1),
           coalesce((it->>'unit_price_ore')::bigint,0), 0) end,
      coalesce((it->>'install_minutes')::int,0))
    returning id into v_id;
    if v_type <> 'text' then
      v_cost := null;
      if p_trust_costs and nullif(it->>'unit_cost_ore','') is not null then
        v_cost := (it->>'unit_cost_ore')::bigint;
      elsif nullif(it->>'source_item_id','') is not null and p_old_costs ? (it->>'source_item_id') then
        v_cost := (p_old_costs->>(it->>'source_item_id'))::bigint;
      elsif v_article is not null then
        select purchase_price_ore into v_cost from public.article_costs where article_id = v_article;
      elsif v_type = 'labor' then
        v_cost := v_labor_cost;
      elsif nullif(it->>'unit_cost_ore','') is not null then
        v_cost := (it->>'unit_cost_ore')::bigint;
      end if;
      insert into public.standard_quote_item_costs (standard_quote_item_id, unit_cost_ore)
      values (v_id, greatest(coalesce(v_cost,0),0));
    end if;
  end loop;
end $$;

create or replace function private.sq_items_json(p_version uuid, p_refresh_prices boolean default false)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'item_type', i.item_type, 'article_id', i.article_id,
    'article_number', case when p_refresh_prices and a.id is not null then a.article_number else i.article_number end,
    'name', case when p_refresh_prices and a.id is not null then a.name else i.name end,
    'description', case when p_refresh_prices and a.id is not null then coalesce(a.description, i.description) else i.description end,
    'image_url', case when p_refresh_prices and a.id is not null then coalesce(a.image_url, i.image_url) else i.image_url end,
    'unit', i.unit, 'quantity', i.quantity, 'vat_rate', i.vat_rate, 'install_minutes', i.install_minutes,
    'unit_price_ore', case when p_refresh_prices and a.id is not null and not a.archived then a.sale_price_ore else i.unit_price_ore end,
    'unit_cost_ore', case when p_refresh_prices and a.id is not null and not a.archived then coalesce(ac.purchase_price_ore,0)
                          else coalesce(c.unit_cost_ore,0) end) order by i.position), '[]'::jsonb)
  from public.standard_quote_items i
  left join public.standard_quote_item_costs c on c.standard_quote_item_id = i.id
  left join public.articles a on a.id = i.article_id
  left join public.article_costs ac on ac.article_id = i.article_id
  where i.version_id = p_version
$$;

create or replace function private.recalc_sq_version(p_version uuid)
returns void language sql security definer set search_path = ''
as $$
  update public.standard_quote_versions v set
    items_total_ore = coalesce((select sum(line_total_ore) from public.standard_quote_items where version_id = v.id),0),
    labor_minutes = coalesce((select sum(install_minutes) from public.standard_quote_items where version_id = v.id),0)
  where v.id = p_version;
$$;

create or replace function public.save_standard_quote(p jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_sq_id uuid := nullif(p->>'standard_quote_id','')::uuid;
  v_version_id uuid := nullif(p->>'version_id','')::uuid;
  sq public.standard_quotes%rowtype;
  v public.standard_quote_versions%rowtype;
  v_old_costs jsonb := '{}'::jsonb;
begin
  perform private.require_perm('standard_quotes.edit');
  if coalesce(trim(p->>'name'),'') = '' then raise exception 'Namn saknas'; end if;
  if v_sq_id is null then
    insert into public.standard_quotes (name, brand_id, model_id, generation_id, created_by)
    values (trim(p->>'name'), nullif(p->>'brand_id','')::uuid, nullif(p->>'model_id','')::uuid,
            nullif(p->>'generation_id','')::uuid, auth.uid())
    returning * into sq;
    insert into public.standard_quote_versions (standard_quote_id, version_no, title, created_by)
    values (sq.id, 1, trim(p->>'name'), auth.uid()) returning * into v;
  else
    update public.standard_quotes set name = trim(p->>'name'),
      brand_id = nullif(p->>'brand_id','')::uuid, model_id = nullif(p->>'model_id','')::uuid,
      generation_id = nullif(p->>'generation_id','')::uuid
    where id = v_sq_id returning * into sq;
    if not found then raise exception 'Standardofferten finns inte'; end if;
    select * into v from public.standard_quote_versions
     where id = coalesce(v_version_id, (select id from public.standard_quote_versions
                                        where standard_quote_id = sq.id and status = 'draft'
                                        order by version_no desc limit 1))
       and standard_quote_id = sq.id;
    if not found or v.status <> 'draft' then
      raise exception 'Det finns inget utkast att spara. Skapa en ny version först.' using errcode = '42501';
    end if;
    select coalesce(jsonb_object_agg(i.id::text, c.unit_cost_ore), '{}'::jsonb) into v_old_costs
      from public.standard_quote_items i join public.standard_quote_item_costs c on c.standard_quote_item_id = i.id
     where i.version_id = v.id;
    delete from public.standard_quote_items where version_id = v.id;
  end if;

  update public.standard_quote_versions set
    title = coalesce(nullif(trim(p->>'title'),''), sq.name),
    description = nullif(p->>'description',''),
    fixed_price_ore = coalesce(nullif(p->>'fixed_price_ore','')::bigint, 0),
    vat_rate = coalesce(nullif(p->>'vat_rate','')::numeric, 25),
    show_item_prices = coalesce((p->>'show_item_prices')::boolean, false),
    terms = nullif(p->>'terms',''),
    validity_days = coalesce(nullif(p->>'validity_days','')::int, 30),
    valid_until = nullif(p->>'valid_until','')::date,
    images = coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(p->'images','[]'::jsonb)) x), '{}')
  where id = v.id;

  perform private.insert_sq_items(v.id, p->'items', private.can_view_costs(), v_old_costs);
  perform private.recalc_sq_version(v.id);
  return jsonb_build_object('standard_quote_id', sq.id, 'version_id', v.id, 'version_no', v.version_no);
end $$;

create or replace function public.publish_standard_quote_version(p_version_id uuid, p_archive_previous boolean default true)
returns void language plpgsql security definer set search_path = ''
as $$
declare v public.standard_quote_versions%rowtype; sq public.standard_quotes%rowtype;
begin
  perform private.require_perm('standard_quotes.publish');
  select * into v from public.standard_quote_versions where id = p_version_id for update;
  if not found then raise exception 'Versionen finns inte'; end if;
  if v.status <> 'draft' then raise exception 'Endast utkast kan publiceras'; end if;
  if not exists (select 1 from public.standard_quote_items where version_id = v.id) then
    raise exception 'Standardofferten saknar artiklar';
  end if;
  if v.fixed_price_ore <= 0 then raise exception 'Ange ett fast försäljningspris'; end if;
  select * into sq from public.standard_quotes where id = v.standard_quote_id;
  if p_archive_previous then
    update public.standard_quote_versions set status = 'archived', archived_at = now()
     where standard_quote_id = v.standard_quote_id and status = 'published' and id <> v.id;
  end if;
  update public.standard_quote_versions set
    vehicle_snapshot = private.vehicle_snapshot(sq.brand_id, sq.model_id, sq.generation_id, null),
    company_snapshot = private.company_snapshot(),
    status = 'published', published_at = now(), published_by = auth.uid()
  where id = v.id;
end $$;

create or replace function public.archive_standard_quote_version(p_version_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_perm('standard_quotes.publish');
  update public.standard_quote_versions set status = 'archived', archived_at = now()
   where id = p_version_id and status = 'published';
  if not found then raise exception 'Endast publicerade versioner kan arkiveras'; end if;
end $$;

create or replace function public.new_standard_quote_version(
  p_standard_quote_id uuid, p_from_version_id uuid default null, p_refresh_prices boolean default false)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare src public.standard_quote_versions%rowtype; v_new uuid;
begin
  perform private.require_perm('standard_quotes.edit');
  if exists (select 1 from public.standard_quote_versions where standard_quote_id = p_standard_quote_id and status = 'draft') then
    raise exception 'Det finns redan ett utkast för denna standardoffert';
  end if;
  select * into src from public.standard_quote_versions
   where id = coalesce(p_from_version_id, (select id from public.standard_quote_versions
                         where standard_quote_id = p_standard_quote_id order by version_no desc limit 1));
  insert into public.standard_quote_versions (standard_quote_id, version_no, title, description, fixed_price_ore,
    vat_rate, show_item_prices, terms, validity_days, images, created_by)
  values (p_standard_quote_id,
    (select max(version_no)+1 from public.standard_quote_versions where standard_quote_id = p_standard_quote_id),
    src.title, src.description, src.fixed_price_ore, src.vat_rate, src.show_item_prices, src.terms,
    src.validity_days, src.images, auth.uid())
  returning id into v_new;
  perform private.insert_sq_items(v_new, private.sq_items_json(src.id, p_refresh_prices), true);
  perform private.recalc_sq_version(v_new);
  return v_new;
end $$;

create or replace function public.duplicate_standard_quote(p_standard_quote_id uuid, p_name text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare sq public.standard_quotes%rowtype; src public.standard_quote_versions%rowtype; v_sq uuid; v_new uuid;
begin
  perform private.require_perm('standard_quotes.edit');
  select * into sq from public.standard_quotes where id = p_standard_quote_id;
  select * into src from public.standard_quote_versions where standard_quote_id = sq.id order by version_no desc limit 1;
  insert into public.standard_quotes (name, brand_id, model_id, generation_id, created_by)
  values (coalesce(nullif(trim(p_name),''), 'Kopia av ' || sq.name), sq.brand_id, sq.model_id, sq.generation_id, auth.uid())
  returning id into v_sq;
  insert into public.standard_quote_versions (standard_quote_id, version_no, title, description, fixed_price_ore,
    vat_rate, show_item_prices, terms, validity_days, images, created_by)
  values (v_sq, 1, coalesce(nullif(trim(p_name),''), 'Kopia av ' || src.title), src.description, src.fixed_price_ore,
    src.vat_rate, src.show_item_prices, src.terms, src.validity_days, src.images, auth.uid())
  returning id into v_new;
  perform private.insert_sq_items(v_new, private.sq_items_json(src.id, false), true);
  perform private.recalc_sq_version(v_new);
  return v_sq;
end $$;

-- Kundspecifik kopia: skapar en vanlig offert (utkast) med fast paketpris
create or replace function public.create_quote_from_standard(
  p_version_id uuid, p_customer_id uuid, p_contact_id uuid default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v public.standard_quote_versions%rowtype; sq public.standard_quotes%rowtype; r jsonb;
begin
  perform private.require_perm('quotes.manage');
  select * into v from public.standard_quote_versions where id = p_version_id;
  if not found or v.status <> 'published' then
    raise exception 'Endast publicerade standardofferter kan användas';
  end if;
  select * into sq from public.standard_quotes where id = v.standard_quote_id;
  r := private.save_quote_core(jsonb_build_object(
    'title', v.title, 'customer_id', p_customer_id, 'contact_id', p_contact_id,
    'brand_id', sq.brand_id, 'model_id', sq.model_id, 'generation_id', sq.generation_id,
    'price_display', case when v.show_item_prices then 'itemized' else 'package' end,
    'package_price_ore', v.fixed_price_ore,
    'customer_message', v.description, 'other_terms', v.terms,
    'valid_until', (current_date + v.validity_days)::text,
    'source_type', 'standard_quote', 'source_standard_quote_version_id', v.id,
    'items', (select coalesce(jsonb_agg(x || jsonb_build_object('discount_percent', 0)), '[]'::jsonb)
              from jsonb_array_elements(private.sq_items_json(v.id, false)) x)), true);
  insert into public.quote_recipients (standard_quote_version_id, customer_id, contact_id, derived_quote_id, channel, sent_by)
  values (v.id, p_customer_id, p_contact_id, (r->>'quote_id')::uuid, 'copy', auth.uid());
  return r;
end $$;

-- ---------------------------------------------------------------------
-- Delningslänkar
-- ---------------------------------------------------------------------
create or replace function private.new_token()
returns text language sql volatile set search_path = ''
as $$
  select translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_')
$$;

create or replace function public.create_quote_share_link(p_quote_id uuid, p_expires_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_version uuid; v_token text := private.new_token(); v_id uuid; q public.quotes%rowtype;
begin
  perform private.require_perm('quotes.manage');
  select * into q from public.quotes where id = p_quote_id;
  if not found then raise exception 'Offerten finns inte'; end if;
  if q.status = 'draft' then
    perform public.send_quote(p_quote_id);
  else
    perform private.lock_current_version(p_quote_id);
  end if;
  select current_version_id into v_version from public.quotes where id = p_quote_id;
  insert into public.quote_share_links (token, quote_version_id, customer_id, expires_at, created_by)
  values (v_token, v_version, q.customer_id, p_expires_at, auth.uid()) returning id into v_id;
  perform private.log_activity('share.created','quote',p_quote_id,'Delningslänk skapad för ' || q.quote_number);
  return jsonb_build_object('link_id', v_id, 'token', v_token, 'version_id', v_version);
end $$;

create or replace function public.share_standard_quote(
  p_version_id uuid, p_customer_ids uuid[], p_expires_at timestamptz default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v public.standard_quote_versions%rowtype; c record; v_token text; v_link uuid;
        v_result jsonb := '[]'::jsonb; v_name text;
begin
  perform private.require_perm('standard_quotes.view');
  if not (private.has_perm('quotes.manage') or private.has_perm('standard_quotes.edit')) then
    raise exception 'Behörighet saknas' using errcode = '42501';
  end if;
  select * into v from public.standard_quote_versions where id = p_version_id;
  if not found or v.status <> 'published' then
    raise exception 'Endast publicerade standardofferter kan delas';
  end if;
  select name into v_name from public.standard_quotes where id = v.standard_quote_id;
  for c in select id, name from public.customers where id = any(p_customer_ids) loop
    v_token := private.new_token();
    insert into public.quote_share_links (token, standard_quote_version_id, customer_id, expires_at, created_by)
    values (v_token, v.id, c.id, p_expires_at, auth.uid()) returning id into v_link;
    insert into public.quote_recipients (standard_quote_version_id, customer_id, contact_id, share_link_id, channel, note, sent_by)
    values (v.id, c.id,
            (select id from public.customer_contacts where customer_id = c.id order by is_primary desc, created_at limit 1),
            v_link, 'link', p_note, auth.uid());
    v_result := v_result || jsonb_build_object('customer_id', c.id, 'customer_name', c.name, 'link_id', v_link, 'token', v_token);
  end loop;
  perform private.log_activity('standard_quote.shared','standard_quote',v.standard_quote_id,
    v_name || ' v' || v.version_no || ' delad med ' || jsonb_array_length(v_result) || ' mottagare');
  return v_result;
end $$;

create or replace function public.revoke_share_link(p_link_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not (private.has_perm('quotes.manage') or private.has_perm('standard_quotes.edit')) then
    raise exception 'Behörighet saknas' using errcode = '42501';
  end if;
  update public.quote_share_links set revoked_at = now(), revoked_by = auth.uid()
   where id = p_link_id and revoked_at is null;
  perform private.log_activity('share.revoked','share_link',p_link_id,'Delningslänk återkallad');
end $$;

-- ---------------------------------------------------------------------
-- Kundsynliga dokument (inga inköpspriser, marginaler eller interna noteringar)
-- ---------------------------------------------------------------------
create or replace function private.quote_document(p_version uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v public.quote_versions%rowtype; q public.quotes%rowtype; v_pkg boolean; v_items jsonb;
begin
  select * into v from public.quote_versions where id = p_version;
  if not found then return null; end if;
  select * into q from public.quotes where id = v.quote_id;
  v_pkg := v.price_display = 'package';
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'type', i.item_type, 'name', i.name, 'description', i.description,
      'article_number', i.article_number, 'image_url', i.image_url, 'unit', i.unit,
      'quantity', case when i.item_type = 'text' then null else i.quantity end,
      'unit_price_ore', case when v_pkg or i.item_type = 'text' then null else i.unit_price_ore end,
      'discount_percent', case when v_pkg or i.discount_percent = 0 then null else i.discount_percent end,
      'line_total_ore', case when v_pkg or i.item_type = 'text' then null else i.line_total_ore end
    )) order by i.position), '[]'::jsonb)
  into v_items from public.quote_items i where i.version_id = v.id;

  return jsonb_build_object(
    'kind', 'quote',
    'number', q.quote_number,
    'version_no', v.version_no,
    'title', q.title,
    'status', q.status,
    'locked', v.locked,
    'date', coalesce(v.locked_at, v.created_at)::date,
    'valid_until', v.valid_until,
    'company', case when v.company_snapshot = '{}'::jsonb then private.company_snapshot() else v.company_snapshot end,
    'customer', v.customer_snapshot - 'id',
    'vehicle', v.vehicle_snapshot,
    'price_display', v.price_display,
    'message', v.customer_message,
    'items', v_items,
    'totals', jsonb_strip_nulls(jsonb_build_object(
       'material_ore', case when v_pkg then null else v.material_total_ore end,
       'labor_ore', case when v_pkg then null else v.labor_total_ore end,
       'subtotal_ore', case when v_pkg then null else v.subtotal_ore end,
       'discount_ore', case when v_pkg or v.discount_ore <= 0 then null else v.discount_ore end,
       'net_ore', v.net_ore, 'vat_ore', v.vat_ore, 'total_ore', v.total_ore)),
    'terms', jsonb_strip_nulls(jsonb_build_object(
       'payment', v.payment_terms, 'delivery', v.delivery_terms, 'other', v.other_terms)));
end $$;

create or replace function private.standard_document(p_version uuid, p_customer uuid, p_date date default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v public.standard_quote_versions%rowtype; sq public.standard_quotes%rowtype; v_items jsonb;
        v_vat bigint; v_date date; v_show boolean;
begin
  select * into v from public.standard_quote_versions where id = p_version;
  if not found then return null; end if;
  select * into sq from public.standard_quotes where id = v.standard_quote_id;
  v_show := v.show_item_prices;
  v_date := coalesce(p_date, v.published_at::date, current_date);
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'type', i.item_type, 'name', i.name, 'description', i.description,
      'article_number', i.article_number, 'image_url', i.image_url, 'unit', i.unit,
      'quantity', case when i.item_type = 'text' then null else i.quantity end,
      'unit_price_ore', case when v_show and i.item_type <> 'text' then i.unit_price_ore end,
      'line_total_ore', case when v_show and i.item_type <> 'text' then i.line_total_ore end
    )) order by i.position), '[]'::jsonb)
  into v_items from public.standard_quote_items i where i.version_id = v.id;
  v_vat := private.round_ore(v.fixed_price_ore * v.vat_rate / 100);
  return jsonb_build_object(
    'kind', 'standard_quote',
    'number', 'Paket ' || upper(left(replace(sq.id::text,'-',''), 6)) || '-v' || v.version_no,
    'version_no', v.version_no,
    'title', v.title,
    'description', v.description,
    'status', v.status,
    'locked', v.status <> 'draft',
    'date', v_date,
    'valid_until', coalesce(v.valid_until, v_date + v.validity_days),
    'company', case when v.company_snapshot = '{}'::jsonb then private.company_snapshot() else v.company_snapshot end,
    'customer', case when p_customer is null then '{}'::jsonb else private.customer_snapshot(p_customer, null) - 'id' end,
    'vehicle', case when v.vehicle_snapshot = '{}'::jsonb
                    then private.vehicle_snapshot(sq.brand_id, sq.model_id, sq.generation_id, null)
                    else v.vehicle_snapshot end,
    'images', to_jsonb(v.images),
    'price_display', case when v_show then 'itemized' else 'package' end,
    'message', v.description,
    'items', v_items,
    'totals', jsonb_build_object('net_ore', v.fixed_price_ore, 'vat_ore', v_vat, 'total_ore', v.fixed_price_ore + v_vat),
    'terms', jsonb_strip_nulls(jsonb_build_object(
       'payment', (select payment_terms from public.company_settings where id = 1),
       'delivery', (select delivery_terms from public.company_settings where id = 1),
       'other', coalesce(v.terms, (select other_terms from public.company_settings where id = 1)))));
end $$;

-- Publik: endast via giltig token. Returnerar null om länken saknas/återkallats/gått ut.
create or replace function public.get_shared_document(p_token text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare l public.quote_share_links%rowtype; v_doc jsonb;
begin
  if p_token is null or length(p_token) < 40 or length(p_token) > 64 then return null; end if;
  select * into l from public.quote_share_links where token = p_token;
  if not found or l.revoked_at is not null or (l.expires_at is not null and l.expires_at < now()) then
    return null;
  end if;
  update public.quote_share_links set view_count = view_count + 1, last_viewed_at = now() where id = l.id;
  if l.quote_version_id is not null then
    v_doc := private.quote_document(l.quote_version_id);
  else
    v_doc := private.standard_document(l.standard_quote_version_id, l.customer_id, l.created_at::date);
  end if;
  return v_doc || jsonb_build_object('shared_at', l.created_at, 'expires_at', l.expires_at);
end $$;

create or replace function public.get_quote_document(p_version_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_perm('quotes.view');
  return private.quote_document(p_version_id);
end $$;

create or replace function public.get_standard_quote_document(p_version_id uuid, p_customer_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_perm('standard_quotes.view');
  return private.standard_document(p_version_id, p_customer_id, null);
end $$;

-- ---------------------------------------------------------------------
-- Byggnationer
-- ---------------------------------------------------------------------
create or replace function private.insert_build_items(p_build uuid, p_kind text, p_items jsonb, p_trust_costs boolean,
  p_old_costs jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare it jsonb; v_pos int := 0; v_id uuid; v_type text; v_cost bigint; v_article uuid; v_labor_cost bigint;
begin
  select labor_cost_ore into v_labor_cost from public.company_settings where id = 1;
  for it in select * from jsonb_array_elements(coalesce(p_items,'[]'::jsonb)) loop
    v_type := coalesce(it->>'item_type','article');
    if v_type = 'text' then continue; end if;
    v_pos := v_pos + 1;
    v_article := case when v_type in ('article','labor') then nullif(it->>'article_id','')::uuid end;
    if coalesce(trim(it->>'name'),'') = '' then raise exception 'Rad % saknar benämning', v_pos; end if;
    insert into public.build_items (build_id, kind, position, item_type, article_id, article_number, name, description,
      unit, quantity, unit_price_ore, vat_rate, install_minutes, notes, created_by)
    values (p_build, p_kind, v_pos, v_type, v_article, nullif(it->>'article_number',''), trim(it->>'name'),
      nullif(it->>'description',''), coalesce(nullif(it->>'unit',''),'st'),
      coalesce((it->>'quantity')::numeric,1), coalesce((it->>'unit_price_ore')::bigint,0),
      coalesce((it->>'vat_rate')::numeric,25), coalesce((it->>'install_minutes')::int,0),
      nullif(it->>'notes',''), auth.uid())
    returning id into v_id;
    v_cost := null;
    if p_trust_costs and nullif(it->>'unit_cost_ore','') is not null then
      v_cost := (it->>'unit_cost_ore')::bigint;
    elsif nullif(it->>'source_item_id','') is not null and p_old_costs ? (it->>'source_item_id') then
      v_cost := (p_old_costs->>(it->>'source_item_id'))::bigint;
    elsif v_article is not null then
      select purchase_price_ore into v_cost from public.article_costs where article_id = v_article;
    elsif v_type = 'labor' then
      v_cost := v_labor_cost;
    elsif nullif(it->>'unit_cost_ore','') is not null then
      v_cost := (it->>'unit_cost_ore')::bigint;
    end if;
    insert into public.build_item_costs (build_item_id, unit_cost_ore) values (v_id, greatest(coalesce(v_cost,0),0))
    on conflict (build_item_id) do update set unit_cost_ore = excluded.unit_cost_ore;
  end loop;
end $$;

create or replace function private.create_build_core(p jsonb, p_trust_costs boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare b public.builds%rowtype;
begin
  insert into public.builds (build_number, title, customer_id, brand_id, model_id, generation_id, variant_id,
    model_year, registration_number, vin, status, mechanic_id, start_date, end_date, estimated_minutes,
    sale_price_ore, install_notes, source_type, source_build_id, source_quote_id, source_quote_version_id,
    source_standard_quote_version_id, is_test_data, created_by)
  values (private.next_number('build'), nullif(p->>'title',''), nullif(p->>'customer_id','')::uuid,
    nullif(p->>'brand_id','')::uuid, nullif(p->>'model_id','')::uuid, nullif(p->>'generation_id','')::uuid,
    nullif(p->>'variant_id','')::uuid, nullif(p->>'model_year','')::int,
    nullif(upper(trim(p->>'registration_number')),''), nullif(upper(trim(p->>'vin')),''),
    coalesce(nullif(p->>'status',''),'planned'), nullif(p->>'mechanic_id','')::uuid,
    nullif(p->>'start_date','')::date, nullif(p->>'end_date','')::date,
    coalesce(nullif(p->>'estimated_minutes','')::int, 0), coalesce(nullif(p->>'sale_price_ore','')::bigint, 0),
    nullif(p->>'install_notes',''), coalesce(nullif(p->>'source_type',''),'manual'),
    nullif(p->>'source_build_id','')::uuid, nullif(p->>'source_quote_id','')::uuid,
    nullif(p->>'source_quote_version_id','')::uuid, nullif(p->>'source_standard_quote_version_id','')::uuid,
    coalesce((p->>'is_test_data')::boolean,false), auth.uid())
  returning * into b;
  update public.builds set
    customer_snapshot = private.customer_snapshot(b.customer_id, null),
    vehicle_snapshot = private.vehicle_snapshot(b.brand_id, b.model_id, b.generation_id, b.variant_id,
                                                b.model_year, b.registration_number, b.vin)
  where id = b.id;
  perform private.insert_build_items(b.id, 'planned', p->'items', p_trust_costs);
  if coalesce(nullif(p->>'estimated_minutes','')::int, 0) = 0 then
    update public.builds set estimated_minutes =
      coalesce((select sum(install_minutes) from public.build_items where build_id = b.id and kind = 'planned'),0)
    where id = b.id;
  end if;
  if coalesce(nullif(p->>'sale_price_ore','')::bigint, 0) = 0 then
    update public.builds set sale_price_ore =
      coalesce((select sum(private.line_total(quantity, unit_price_ore, 0)) from public.build_items
                where build_id = b.id and kind = 'planned'),0)
    where id = b.id;
  end if;
  return jsonb_build_object('build_id', b.id, 'build_number', b.build_number);
end $$;

create or replace function public.create_build(p jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_perm('builds.manage');
  return private.create_build_core(
    (p - 'source_type' - 'source_build_id' - 'source_quote_id' - 'source_quote_version_id'
       - 'source_standard_quote_version_id' - 'is_test_data') || '{"source_type":"manual"}'::jsonb,
    private.can_view_costs());
end $$;

create or replace function public.update_build(p_build_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare b public.builds%rowtype;
begin
  perform private.require_perm('builds.manage');
  update public.builds set
    title = nullif(p->>'title',''), customer_id = nullif(p->>'customer_id','')::uuid,
    brand_id = nullif(p->>'brand_id','')::uuid, model_id = nullif(p->>'model_id','')::uuid,
    generation_id = nullif(p->>'generation_id','')::uuid, variant_id = nullif(p->>'variant_id','')::uuid,
    model_year = nullif(p->>'model_year','')::int,
    registration_number = nullif(upper(trim(p->>'registration_number')),''), vin = nullif(upper(trim(p->>'vin')),''),
    mechanic_id = nullif(p->>'mechanic_id','')::uuid,
    start_date = nullif(p->>'start_date','')::date, end_date = nullif(p->>'end_date','')::date,
    estimated_minutes = coalesce(nullif(p->>'estimated_minutes','')::int, estimated_minutes),
    sale_price_ore = coalesce(nullif(p->>'sale_price_ore','')::bigint, sale_price_ore)
  where id = p_build_id returning * into b;
  if not found then raise exception 'Byggnationen finns inte'; end if;
  update public.builds set
    customer_snapshot = private.customer_snapshot(b.customer_id, null),
    vehicle_snapshot = private.vehicle_snapshot(b.brand_id, b.model_id, b.generation_id, b.variant_id,
                                                b.model_year, b.registration_number, b.vin)
  where id = b.id;
end $$;

create or replace function public.create_build_from_quote(p_quote_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare q public.quotes%rowtype; v public.quote_versions%rowtype; r jsonb;
begin
  perform private.require_perm('builds.manage');
  perform private.require_perm('quotes.view');
  select * into q from public.quotes where id = p_quote_id;
  if not found then raise exception 'Offerten finns inte'; end if;
  if q.status <> 'accepted' then raise exception 'Endast accepterade offerter kan bli byggnationer'; end if;
  select * into v from public.quote_versions where id = q.current_version_id;
  r := private.create_build_core(jsonb_build_object(
    'title', coalesce(q.title, 'Offert ' || q.quote_number), 'customer_id', q.customer_id,
    'brand_id', q.brand_id, 'model_id', q.model_id, 'generation_id', q.generation_id, 'variant_id', q.variant_id,
    'model_year', q.model_year, 'registration_number', q.registration_number, 'vin', q.vin,
    'estimated_minutes', v.labor_minutes, 'sale_price_ore', v.net_ore,
    'source_type', 'quote', 'source_quote_id', q.id, 'source_quote_version_id', v.id,
    'is_test_data', q.is_test_data,
    'items', private.quote_version_items_json(v.id)), true);
  return r;
end $$;

create or replace function public.create_build_from_build(p_build_id uuid, p_customer_id uuid default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare b public.builds%rowtype; v_kind text; v_items jsonb;
begin
  perform private.require_perm('builds.manage');
  if not private.can_see_build(p_build_id) then raise exception 'Byggnationen finns inte'; end if;
  select * into b from public.builds where id = p_build_id;
  v_kind := case when exists (select 1 from public.build_items where build_id = b.id and kind = 'installed')
                 then 'installed' else 'planned' end;
  select coalesce(jsonb_agg(jsonb_build_object(
      'item_type', bi.item_type, 'article_id', bi.article_id, 'article_number', bi.article_number,
      'name', bi.name, 'description', bi.description, 'unit', bi.unit, 'quantity', bi.quantity,
      'unit_price_ore', bi.unit_price_ore, 'vat_rate', bi.vat_rate, 'install_minutes', bi.install_minutes,
      'unit_cost_ore', c.unit_cost_ore) order by bi.position), '[]'::jsonb)
  into v_items
  from public.build_items bi left join public.build_item_costs c on c.build_item_id = bi.id
  where bi.build_id = b.id and bi.kind = v_kind;
  return private.create_build_core(jsonb_build_object(
    'title', b.title, 'customer_id', p_customer_id,
    'brand_id', b.brand_id, 'model_id', b.model_id, 'generation_id', b.generation_id, 'variant_id', b.variant_id,
    'model_year', b.model_year, 'source_type', 'build', 'source_build_id', b.id, 'items', v_items), true);
end $$;

create or replace function public.create_build_from_standard(p_version_id uuid, p_customer_id uuid default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v public.standard_quote_versions%rowtype; sq public.standard_quotes%rowtype;
begin
  perform private.require_perm('builds.manage');
  perform private.require_perm('standard_quotes.view');
  select * into v from public.standard_quote_versions where id = p_version_id;
  if not found or v.status = 'draft' then raise exception 'Välj en publicerad standardoffert'; end if;
  select * into sq from public.standard_quotes where id = v.standard_quote_id;
  return private.create_build_core(jsonb_build_object(
    'title', v.title, 'customer_id', p_customer_id,
    'brand_id', sq.brand_id, 'model_id', sq.model_id, 'generation_id', sq.generation_id,
    'sale_price_ore', v.fixed_price_ore, 'estimated_minutes', v.labor_minutes,
    'source_type', 'standard_quote', 'source_standard_quote_version_id', v.id,
    'items', private.sq_items_json(v.id, false)), true);
end $$;

create or replace function public.save_build_items(p_build_id uuid, p_kind text, p_items jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_old jsonb; v_manager boolean := private.has_perm('builds.manage');
begin
  if p_kind not in ('planned','installed') then raise exception 'Ogiltig typ'; end if;
  if not private.can_work_build(p_build_id) then raise exception 'Behörighet saknas' using errcode = '42501'; end if;
  if p_kind = 'planned' and not v_manager then
    raise exception 'Endast säljare/administratör kan ändra planerade artiklar' using errcode = '42501';
  end if;
  select coalesce(jsonb_object_agg(bi.id::text, c.unit_cost_ore), '{}'::jsonb) into v_old
    from public.build_items bi join public.build_item_costs c on c.build_item_id = bi.id
   where bi.build_id = p_build_id and bi.kind = p_kind;
  delete from public.build_items where build_id = p_build_id and kind = p_kind;
  perform private.insert_build_items(p_build_id, p_kind, p_items, private.can_view_costs(), v_old);
  if p_kind = 'planned' then
    update public.builds set estimated_minutes =
      coalesce((select sum(install_minutes) from public.build_items where build_id = p_build_id and kind = 'planned'),0)
    where id = p_build_id;
  end if;
end $$;

create or replace function private.copy_planned_to_installed(p_build_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_items jsonb;
begin
  if exists (select 1 from public.build_items where build_id = p_build_id and kind = 'installed') then return; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'item_type', bi.item_type, 'article_id', bi.article_id, 'article_number', bi.article_number,
      'name', bi.name, 'description', bi.description, 'unit', bi.unit, 'quantity', bi.quantity,
      'unit_price_ore', bi.unit_price_ore, 'vat_rate', bi.vat_rate, 'install_minutes', bi.install_minutes,
      'unit_cost_ore', c.unit_cost_ore, 'notes', bi.notes) order by bi.position), '[]'::jsonb)
    into v_items
    from public.build_items bi left join public.build_item_costs c on c.build_item_id = bi.id
   where bi.build_id = p_build_id and bi.kind = 'planned';
  perform private.insert_build_items(p_build_id, 'installed', v_items, true);
end $$;

create or replace function public.set_build_status(p_build_id uuid, p_status text)
returns void language plpgsql security definer set search_path = ''
as $$
declare b public.builds%rowtype;
begin
  if p_status not in ('planned','in_progress','completed','archived') then raise exception 'Ogiltig status'; end if;
  if not private.can_work_build(p_build_id) then raise exception 'Behörighet saknas' using errcode = '42501'; end if;
  if p_status = 'archived' and not private.has_perm('builds.manage') then
    raise exception 'Behörighet saknas för att arkivera' using errcode = '42501';
  end if;
  select * into b from public.builds where id = p_build_id for update;
  if b.status = 'archived' then raise exception 'Arkiverade byggnationer kan inte ändras'; end if;
  if p_status = 'completed' then
    -- inga avvikelser registrerade: planerade artiklar räknas som monterade
    perform private.copy_planned_to_installed(b.id);
  end if;
  update public.builds set status = p_status,
    start_date = case when p_status = 'in_progress' then coalesce(start_date, current_date) else start_date end
  where id = b.id;
end $$;

-- ---------------------------------------------------------------------
-- Statistik och kunskapsbank (SECURITY INVOKER – följer RLS)
-- ---------------------------------------------------------------------
create or replace function public.vehicle_article_stats(p_model_id uuid, p_generation_id uuid default null,
  p_model_year int default null)
returns table (article_id uuid, article_number text, name text, build_count bigint, total_quantity numeric,
               avg_install_minutes numeric, last_installed timestamptz)
language sql stable security invoker set search_path = ''
as $$
  select vi.article_id, max(vi.article_number), max(vi.name), count(distinct vi.build_id),
         sum(vi.quantity), round(avg(vi.install_minutes), 0), max(vi.completed_at)
  from public.vehicle_installed_items vi
  where vi.model_id = p_model_id
    and (p_generation_id is null or vi.generation_id = p_generation_id)
    and (p_model_year is null or vi.model_year = p_model_year)
    and vi.item_type <> 'labor'
  group by vi.article_id, case when vi.article_id is null then lower(vi.name) end
  order by count(distinct vi.build_id) desc, max(vi.completed_at) desc
  limit 50
$$;

create or replace function public.vehicle_article_combinations(p_model_id uuid, p_generation_id uuid default null)
returns table (article_a uuid, name_a text, article_b uuid, name_b text, together_count bigint)
language sql stable security invoker set search_path = ''
as $$
  with x as (
    select distinct build_id, article_id, name from public.vehicle_installed_items
    where model_id = p_model_id and article_id is not null and item_type = 'article'
      and (p_generation_id is null or generation_id = p_generation_id))
  select a.article_id, max(a.name), b.article_id, max(b.name), count(*)
  from x a join x b on a.build_id = b.build_id and a.article_id < b.article_id
  group by a.article_id, b.article_id
  having count(*) >= 2
  order by count(*) desc
  limit 15
$$;

create or replace function public.dashboard_stats()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'active_quotes', (select count(*) from public.quotes where status in ('draft','sent')),
    'sent_quotes', (select count(*) from public.quotes where status = 'sent'),
    'accepted_quotes', (select count(*) from public.quotes where status = 'accepted'),
    'active_quote_value_ore', (select coalesce(sum(v.net_ore),0) from public.quotes q
                                join public.quote_versions v on v.id = q.current_version_id
                               where q.status in ('draft','sent')),
    'accepted_value_ore', (select coalesce(sum(v.net_ore),0) from public.quotes q
                            join public.quote_versions v on v.id = q.current_version_id
                           where q.status = 'accepted'),
    'builds_planned', (select count(*) from public.builds where status = 'planned'),
    'builds_in_progress', (select count(*) from public.builds where status = 'in_progress'),
    'builds_completed', (select count(*) from public.builds where status = 'completed'),
    'articles', (select count(*) from public.articles where not archived),
    'standard_quotes_published', (select count(*) from public.standard_quote_versions where status = 'published'),
    'top_models', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select m.id, br.name as brand, m.name as model, count(*) as count
        from (select model_id from public.builds union all select model_id from public.quotes) s
        join public.vehicle_models m on m.id = s.model_id
        join public.vehicle_brands br on br.id = m.brand_id
        group by m.id, br.name, m.name order by count(*) desc limit 6) t),
    'top_articles', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select a.id, a.name, a.article_number, count(*) as count
        from (select article_id from public.quote_items where article_id is not null and item_type = 'article'
              union all select article_id from public.build_items where article_id is not null and item_type = 'article') s
        join public.articles a on a.id = s.article_id
        group by a.id, a.name, a.article_number order by count(*) desc limit 6) t))
$$;

-- ---------------------------------------------------------------------
-- Testdata: radera allt märkt is_test_data (verklig data påverkas ej)
-- ---------------------------------------------------------------------
create or replace function public.delete_test_data()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare r jsonb := '{}'::jsonb; n int;
begin
  perform private.require_perm('testdata.manage');
  perform set_config('app.bypass_lock', 'on', true);

  delete from public.quote_recipients where is_test_data
     or customer_id in (select id from public.customers where is_test_data)
     or standard_quote_version_id in (select v.id from public.standard_quote_versions v
                                      join public.standard_quotes s on s.id = v.standard_quote_id where s.is_test_data);
  delete from public.quote_share_links where
     quote_version_id in (select v.id from public.quote_versions v join public.quotes q on q.id = v.quote_id where q.is_test_data)
     or standard_quote_version_id in (select v.id from public.standard_quote_versions v
                                      join public.standard_quotes s on s.id = v.standard_quote_id where s.is_test_data);
  update public.quotes set source_build_id = null where source_build_id in (select id from public.builds where is_test_data);
  update public.builds set source_quote_id = null, source_quote_version_id = null
   where source_quote_id in (select id from public.quotes where is_test_data);

  delete from public.builds where is_test_data; get diagnostics n = row_count; r := r || jsonb_build_object('builds', n);
  update public.quotes set current_version_id = null where is_test_data;
  delete from public.quotes where is_test_data; get diagnostics n = row_count; r := r || jsonb_build_object('quotes', n);
  delete from public.standard_quotes where is_test_data; get diagnostics n = row_count; r := r || jsonb_build_object('standard_quotes', n);
  delete from public.article_vehicle_compatibility where is_test_data;
  delete from public.vehicle_knowledge_entries where is_test_data;
  delete from public.articles a where a.is_test_data; get diagnostics n = row_count; r := r || jsonb_build_object('articles', n);
  delete from public.customers c where c.is_test_data
    and not exists (select 1 from public.quotes q where q.customer_id = c.id)
    and not exists (select 1 from public.builds b where b.customer_id = c.id);
  get diagnostics n = row_count; r := r || jsonb_build_object('customers', n);
  delete from public.suppliers s where s.is_test_data; get diagnostics n = row_count; r := r || jsonb_build_object('suppliers', n);
  delete from public.vehicle_variants x where x.is_test_data
    and not exists (select 1 from public.quotes where variant_id = x.id)
    and not exists (select 1 from public.builds where variant_id = x.id);
  delete from public.vehicle_generations x where x.is_test_data
    and not exists (select 1 from public.vehicle_variants where generation_id = x.id)
    and not exists (select 1 from public.quotes where generation_id = x.id)
    and not exists (select 1 from public.builds where generation_id = x.id)
    and not exists (select 1 from public.standard_quotes where generation_id = x.id)
    and not exists (select 1 from public.article_vehicle_compatibility where generation_id = x.id);
  delete from public.vehicle_models x where x.is_test_data
    and not exists (select 1 from public.vehicle_generations where model_id = x.id)
    and not exists (select 1 from public.quotes where model_id = x.id)
    and not exists (select 1 from public.builds where model_id = x.id)
    and not exists (select 1 from public.standard_quotes where model_id = x.id)
    and not exists (select 1 from public.article_vehicle_compatibility where model_id = x.id);
  delete from public.vehicle_brands x where x.is_test_data
    and not exists (select 1 from public.vehicle_models where brand_id = x.id)
    and not exists (select 1 from public.article_vehicle_compatibility where brand_id = x.id);
  get diagnostics n = row_count; r := r || jsonb_build_object('vehicle_brands', n);

  perform private.log_activity('testdata.deleted','system',null,'Testdata raderad', r);
  return r;
end $$;

-- ---------------------------------------------------------------------
-- Rättigheter för funktioner
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on all functions in schema private to authenticated;
grant execute on function public.get_shared_document(text) to anon;
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema private revoke execute on functions from public, anon;
