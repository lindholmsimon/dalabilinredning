-- Acceptanstester för databaslogik. Körs efter migrationer + seed (lokal Postgres med shim).
-- Varje kontroll höjer ett undantag vid fel.
\set ON_ERROR_STOP 1

-- Testanvändare: admin (först = admin), säljare utan kostnadsbehörighet, montör, oaktiverad
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1','admin@test.local','{"full_name":"Admin Test"}');
insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000b2','saljare@test.local','{"invited_role":"seller"}'),
  ('00000000-0000-0000-0000-0000000000c3','montor@test.local','{"invited_role":"mechanic"}');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000d4','okand@test.local');
update public.profiles set can_view_costs = false where id = '00000000-0000-0000-0000-0000000000b2';

do $$ begin
  assert (select role_id from public.profiles where email = 'admin@test.local') = 1, 'första användaren ska bli admin';
  assert (select active from public.profiles where email = 'okand@test.local') = false, 'självregistrerad ska vara inaktiv';
  assert (select role_id from public.profiles where email = 'saljare@test.local') = 2, 'inbjuden säljare';
end $$;

create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, false);
  execute 'set role authenticated';
end $$;

-- ---------------------------------------------------------------- Kostnader skyddade
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
do $$ begin
  assert (select count(*) from public.articles) >= 50, 'säljare ser artiklar';
  assert (select count(*) from public.article_costs) = 0, 'säljare utan kostnadsbehörighet får inte se inköpspriser';
  assert (select count(*) from public.quote_item_costs) = 0, 'säljare utan kostnadsbehörighet får inte se radkostnader';
  assert (select count(*) from public.activity_logs where sensitive) = 0, 'känsliga loggar dolda';
end $$;
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000d4');
do $$ begin
  assert (select count(*) from public.articles) = 0, 'inaktiv användare ser inget';
  assert (select count(*) from public.customers) = 0, 'inaktiv användare ser inga kunder';
  begin
    perform public.save_quote('{"items":[]}'::jsonb);
    raise exception 'FEL: inaktiv användare kunde skapa offert';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Montör: ser tilldelade + färdiga byggnationer, inga offerter/kunder/kostnader
update public.builds set mechanic_id = '00000000-0000-0000-0000-0000000000c3' where registration_number = 'TST010';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3');
do $$ begin
  assert (select count(*) from public.quotes) = 0, 'montör ser inga offerter';
  assert (select count(*) from public.article_costs) = 0, 'montör ser inga inköpspriser';
  assert exists (select 1 from public.builds where registration_number = 'TST010'), 'montör ser tilldelad byggnation';
  assert not exists (select 1 from public.builds where registration_number = 'TST011'), 'montör ser inte andras pågående';
  assert (select count(*) from public.builds where status = 'completed') >= 9, 'montör ser historik';
  assert (select count(*) from public.customers) = 1, 'montör ser endast kund på tilldelad byggnation';
  -- montör får inte ändra pris
  begin
    update public.builds set sale_price_ore = 1 where registration_number = 'TST010';
    raise exception 'FEL: montör ändrade pris';
  exception when insufficient_privilege then null; end;
  update public.builds set actual_minutes = 120, install_notes = 'Test' where registration_number = 'TST010';
end $$;
reset role;

-- ---------------------------------------------------------------- Admin-flöden
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');

-- 1. Snabb offert med egen (tillfällig) artikel
do $$
declare r jsonb; v jsonb; doc jsonb;
begin
  r := public.save_quote(jsonb_build_object(
    'customer_id', (select id from public.customers where name like 'Bilhallen%'),
    'model_id', (select id from public.vehicle_models where name = 'Amarok'),
    'items', jsonb_build_array(
      jsonb_build_object('item_type','article','article_id',(select id from public.articles where article_number='DBI-EL-1001'),
                         'name','Extraljus LED 9" rund 90 W','quantity',1,'unit_price_ore',329000,'vat_rate',25),
      jsonb_build_object('item_type','custom','name','Specialfäste svetsat','quantity',2,'unit_price_ore',50050,'unit_cost_ore',20000,'vat_rate',25),
      jsonb_build_object('item_type','labor','name','Montering','unit','tim','quantity',1.5,'unit_price_ore',85000,'vat_rate',25),
      jsonb_build_object('item_type','text','name','Leverans vecka 12'))));
  select to_jsonb(qv) into v from public.quote_versions qv where id = (r->>'version_id')::uuid;
  -- 329000 + 100100 + 127500 = 556600; moms 25 % = 139150
  assert (v->>'subtotal_ore')::bigint = 556600, 'delsumma ' || (v->>'subtotal_ore');
  assert (v->>'vat_ore')::bigint = 139150, 'moms';
  assert (v->>'total_ore')::bigint = 695750, 'totalt';
  assert (select unit_cost_ore from public.quote_item_costs c join public.quote_items i on i.id = c.quote_item_id
          where i.version_id = (r->>'version_id')::uuid and i.item_type = 'custom') = 20000, 'egen kostnad sparad';
  assert (r->>'quote_number') like 'O-____-____', 'offertnummer';
  perform set_config('test.quote_id', r->>'quote_id', false);
end $$;

-- 7. Skickad offert låses – ändring ger ny version, originalet orört
do $$
declare q uuid := current_setting('test.quote_id')::uuid; v1 uuid; r jsonb; doc jsonb;
begin
  perform public.send_quote(q);
  select current_version_id into v1 from public.quotes where id = q;
  update public.quote_items set unit_price_ore = 1 where version_id = v1;  -- RLS: ingen effekt
  assert not exists (select 1 from public.quote_items where version_id = v1 and unit_price_ore = 1), 'låst rad ändrades';
  -- artikelpris ändras i registret
  update public.articles set sale_price_ore = 999900 where article_number = 'DBI-EL-1001';
  assert (select unit_price_ore from public.quote_items where version_id = v1 and article_number is null and item_type='article'
          or (version_id = v1 and name like 'Extraljus LED 9%')) = 329000, 'skickad offert behåller pris';
  r := public.save_quote(jsonb_build_object('quote_id', q, 'items', jsonb_build_array(
        jsonb_build_object('item_type','custom','name','Ny rad','quantity',1,'unit_price_ore',1000))));
  assert (r->>'version_no')::int = 2, 'ny version skapad';
  assert (select status from public.quotes where id = q) = 'draft', 'status utkast efter ändring';
  assert (select count(*) from public.quote_items where version_id = v1) = 4, 'version 1 orörd';
  -- dokumentet för version 1 är fortfarande detsamma
  doc := public.get_quote_document(v1);
  assert (doc->'totals'->>'total_ore')::bigint = 695750, 'dokument v1 oförändrat';
  update public.articles set sale_price_ore = 329000 where article_number = 'DBI-EL-1001';
end $$;

-- 4. Publicerad standardoffert påverkas inte av artikelprisändring
do $$
declare v uuid; before jsonb; after jsonb;
begin
  select v2.id into v from public.standard_quote_versions v2 join public.standard_quotes s on s.id = v2.standard_quote_id
   where s.name like '%Basic' and v2.status = 'published';
  before := public.get_standard_quote_document(v, null);
  update public.articles set sale_price_ore = sale_price_ore * 2, name = name || ' NY' where article_number = 'DBI-EL-1001';
  update public.article_costs set purchase_price_ore = 1 where article_id = (select id from public.articles where article_number = 'DBI-EL-1001');
  after := public.get_standard_quote_document(v, null);
  assert before->'items' = after->'items' and before->'totals' = after->'totals', 'publicerad standardoffert förändrades';
  update public.standard_quote_versions set fixed_price_ore = 1 where id = v;  -- RLS: ingen effekt
  delete from public.standard_quote_items where version_id = v;
  assert (select fixed_price_ore from public.standard_quote_versions where id = v) <> 1, 'publicerad version ändrades';
  assert exists (select 1 from public.standard_quote_items where version_id = v), 'rader i publicerad version raderades';
  update public.articles set sale_price_ore = sale_price_ore / 2, name = replace(name, ' NY', '') where article_number = 'DBI-EL-1001';
end $$;

-- 5 + 6. Samma standardoffert delas med flera återförsäljare; mottagare ser inga interna data
do $$
declare v uuid; links jsonb; doc jsonb; doc2 jsonb; txt text; t1 text; t2 text; v_new uuid;
begin
  select v2.id into v from public.standard_quote_versions v2 join public.standard_quotes s on s.id = v2.standard_quote_id
   where s.name like '%Entreprenad%' and v2.status = 'published';
  links := public.share_standard_quote(v, array(select id from public.customers where customer_type = 'dealer'));
  assert jsonb_array_length(links) = 5, 'delad med 5 återförsäljare';
  assert (select count(*) from public.quote_recipients where standard_quote_version_id = v) = 5, 'mottagarhistorik';
  t1 := links->0->>'token'; t2 := links->1->>'token';
  assert t1 <> t2 and length(t1) >= 43, 'unika långa tokens';
  perform set_config('test.token', t1, false);
  perform set_config('test.sqv', v::text, false);

  -- Ny version publiceras – delad länk visar fortfarande gamla versionen
  v_new := public.new_standard_quote_version((select standard_quote_id from public.standard_quote_versions where id = v));
  update public.standard_quote_versions set fixed_price_ore = 2500000 where id = v_new;
  perform public.publish_standard_quote_version(v_new, true);
  assert (select status from public.standard_quote_versions where id = v) = 'archived', 'gammal version arkiverad';
end $$;
reset role;

-- Anonym mottagare
set role anon;
do $$
declare doc jsonb; txt text;
begin
  doc := public.get_shared_document(current_setting('test.token'));
  assert doc is not null, 'delad länk fungerar utan konto';
  assert (doc->'totals'->>'net_ore')::bigint = 1890000, 'delad länk visar ursprunglig version (pris 18 900 kr)';
  txt := doc::text;
  assert txt not like '%cost%' and txt not like '%internal%' and txt not like '%purchase%'
     and txt not like '%margin%' and txt not like '%Ramavtal%', 'inga interna fält i delad offert: ' || txt;
  assert doc->'customer'->>'name' like 'Bilhallen%' or doc->'customer' ? 'name', 'mottagarens namn';
  assert public.get_shared_document('felaktig-token-som-inte-finns-0000000000000000') is null, 'okänd token';
  begin
    perform count(*) from public.quotes;
    raise exception 'FEL: anon kunde läsa offerter';
  exception when insufficient_privilege then null; end;
  begin
    perform public.save_quote('{}'::jsonb);
    raise exception 'FEL: anon kunde anropa save_quote';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Återkallad länk slutar fungera
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.revoke_share_link((select id from public.quote_share_links where token = current_setting('test.token')));
reset role;
set role anon;
do $$ begin
  assert public.get_shared_document(current_setting('test.token')) is null, 'återkallad länk ska vara ogiltig';
end $$;
reset role;

-- 2 + 3. Fordonsmodell visar faktiskt monterad utrustning; byggnation → ny offert
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
do $$
declare m uuid; r jsonb; b uuid; hist bigint; cur bigint;
begin
  select id into m from public.vehicle_models where name = 'Amarok';
  assert (select count(*) from public.vehicle_article_stats(m, null)) >= 8, 'monterade artiklar för Amarok';
  assert exists (select 1 from public.vehicle_article_stats(m, null) where article_number = 'DBI-VL-3001'),
    'faktiskt monterat (avvikelse) syns i historik';
  assert not exists (select 1 from public.vehicle_installed_items vi join public.builds b2 on b2.id = vi.build_id
                     where b2.status <> 'completed' and b2.status <> 'archived'), 'endast färdiga byggnationer i historik';

  select id into b from public.builds where registration_number = 'TST001';
  update public.articles set sale_price_ore = 400000 where article_number = 'DBI-EL-1001';
  r := public.create_quote_from_build(b, 'historical');
  select unit_price_ore into hist from public.quote_items where version_id = (r->>'version_id')::uuid and article_number = 'DBI-EL-1001';
  r := public.create_quote_from_build(b, 'current');
  select unit_price_ore into cur from public.quote_items where version_id = (r->>'version_id')::uuid and article_number = 'DBI-EL-1001';
  assert hist = 329000 and cur = 400000, format('historiska %s / aktuella %s priser', hist, cur);
  -- historisk byggnation oförändrad
  assert (select unit_price_ore from public.build_items where build_id = b and article_number = 'DBI-EL-1001' and kind = 'installed') = 329000,
    'byggnation behåller historiskt pris';
  update public.articles set sale_price_ore = 329000 where article_number = 'DBI-EL-1001';
end $$;

-- Standardoffert → kundkopia (15-sekundersflödet) och accepterad offert → byggnation
do $$
declare v uuid; r jsonb; br jsonb; q uuid;
begin
  select v2.id into v from public.standard_quote_versions v2 join public.standard_quotes s on s.id = v2.standard_quote_id
   where s.name like '%Basic' and v2.status = 'published';
  r := public.create_quote_from_standard(v, (select id from public.customers where name like 'Falu%'));
  q := (r->>'quote_id')::uuid;
  assert (select net_ore from public.quote_versions where id = (r->>'version_id')::uuid) = 549000, 'fast paketpris';
  perform public.set_quote_status(q, 'accepted');
  br := public.create_build_from_quote(q);
  assert (select count(*) from public.build_items where build_id = (br->>'build_id')::uuid and kind = 'planned') = 5, 'planerade artiklar';
  assert (select sale_price_ore from public.builds where id = (br->>'build_id')::uuid) = 549000, 'försäljningspris från offert';
  perform public.set_build_status((br->>'build_id')::uuid, 'completed');
  assert (select count(*) from public.build_items where build_id = (br->>'build_id')::uuid and kind = 'installed') = 5, 'monterade vid färdig';
end $$;

reset role;
-- Triggers skyddar även mot privilegierade skrivningar (t.ex. service role / felaktig RPC)
do $$
declare v uuid;
begin
  select id into v from public.quote_versions where locked limit 1;
  begin
    update public.quote_items set unit_price_ore = 1 where version_id = v;
    raise exception 'FEL: trigger släppte igenom ändring av låst offertrad';
  exception when insufficient_privilege then null; end;
  select id into v from public.standard_quote_versions where status = 'published' limit 1;
  begin
    update public.standard_quote_versions set fixed_price_ore = 1 where id = v;
    raise exception 'FEL: trigger släppte igenom ändring av publicerad standardoffert';
  exception when insufficient_privilege then null; end;
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
-- Testdata kan raderas utan att påverka riktig data
do $$
declare r jsonb; real_cust uuid;
begin
  insert into public.customers (name) values ('Riktig Kund AB') returning id into real_cust;
  r := public.delete_test_data();
  assert (select count(*) from public.articles where is_test_data) = 0, 'testartiklar borta';
  assert exists (select 1 from public.customers where id = real_cust), 'riktig kund kvar';
  assert (select count(*) from public.quotes where is_test_data) = 0, 'testofferter borta';
end $$;
reset role;

select 'Alla acceptanstester godkända' as resultat;
