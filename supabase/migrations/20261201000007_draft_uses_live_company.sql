-- Utkast visar alltid aktuella företagsuppgifter (logotyp, namn, färg). Låsta/publicerade versioner behåller sin ögonblicksbild.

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
    'company', case when not v.locked or v.company_snapshot = '{}'::jsonb then private.company_snapshot() else v.company_snapshot end,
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
    'company', case when v.status = 'draft' or v.company_snapshot = '{}'::jsonb then private.company_snapshot() else v.company_snapshot end,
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
