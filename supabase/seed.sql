-- =====================================================================
-- TESTDATA – Dalabilinredning
-- Allt här är märkt is_test_data = true och kan tas bort med
--   select public.delete_test_data();   (som administratör i appen: Inställningar → Testdata)
-- Priser, artikelnummer, leverantörer och kunder är påhittade.
-- Kompatibilitet i testdata är INTE verifierad information.
-- =====================================================================

-- Kategorier (verklig grunddata, ej testdata)
insert into public.article_categories (name, icon, sort_order) values
  ('Extraljus','lightbulb',1),('LED-ramper','rows-3',2),('Varningsljus','siren',3),('Arbetsbelysning','lamp',4),
  ('Bilinredning','package',5),('Fästen','wrench',6),('Kablage','cable',7),('Elkomponenter','cpu',8),
  ('Styrsystem','toggle-left',9),('Batterier','battery',10),('Inverters','zap',11),
  ('Förbrukningsmaterial','box',12),('Montering','hammer',13),('Övrigt','ellipsis',14)
on conflict do nothing;

insert into public.article_categories (parent_id, name, sort_order)
select c.id, s.name, s.ord from (values
  ('Extraljus','Fjärrljus',1),('Extraljus','Bredstrålande',2),
  ('Varningsljus','Blixtljus',1),('Varningsljus','Ljusramper',2),('Varningsljus','Dolda blixtljus',3),
  ('Arbetsbelysning','Backljus',1),('Arbetsbelysning','Sidobelysning',2),('Arbetsbelysning','Flakbelysning',3),
  ('Bilinredning','Hyllsystem',1),('Bilinredning','Golv och väggar',2),('Bilinredning','Takräcken',3),
  ('Kablage','Kabelstammar',1),('Kablage','Kabel och skarvdon',2),
  ('Batterier','Fritidsbatterier',1),('Batterier','Laddare och DC/DC',2)
) s(parent, name, ord)
join public.article_categories c on c.name = s.parent and c.parent_id is null
on conflict do nothing;

update public.company_settings set
  company_name = 'Dala Bilinredning AB', org_number = '559XXX-XXXX (test)', address = 'Verkstadsvägen 1',
  postal_code = '781 00', city = 'Borlänge', phone = '0243-00 00 00', email = 'offert@dalabilinredning.se',
  website = 'dalabilinredning.se', bankgiro = '000-0000',
  quote_intro = 'Tack för din förfrågan! Här är vårt förslag på fordonsanpassning.',
  payment_terms = 'Betalning 30 dagar netto mot faktura. Privatpersoner betalar vid leverans.',
  delivery_terms = 'Montering sker i vår verkstad i Borlänge. Leveranstid enligt överenskommelse, normalt 1–2 veckor.',
  other_terms = 'Garanti enligt respektive tillverkares villkor. Monteringsgaranti 12 månader. Priser exklusive moms om inget annat anges.',
  quote_footer = 'Dala Bilinredning AB – fordonsanpassning för proffs'
where id = 1;

do $seed$
declare
  b_vw uuid; b_ford uuid; b_mb uuid; b_toy uuid; b_ren uuid;
  m_amarok uuid; m_transporter uuid; m_crafter uuid; m_ranger uuid; m_custom uuid; m_sprinter uuid; m_hilux uuid; m_master uuid;
  g_amarok1 uuid; g_amarok2 uuid; g_t61 uuid; g_t7 uuid; g_crafter2 uuid; g_ranger3 uuid; g_ranger4 uuid;
  g_custom1 uuid; g_custom2 uuid; g_sprinter uuid; g_hilux8 uuid; g_master3 uuid; g_master4 uuid;
  v_amarok2_dh uuid; v_ranger4_dh uuid; v_sprinter_l2 uuid; v_hilux_dh uuid; v_crafter_l3 uuid; v_t61_lwb uuid;
  s_ljus uuid; s_inred uuid; s_el uuid; s_varn uuid;
  c_bilia uuid; c_dalabil uuid; c_norrauto uuid; c_siljan uuid; c_falu uuid; c_bygg uuid; c_el uuid; c_skog uuid; c_priv1 uuid; c_priv2 uuid;
  r jsonb; v_qid uuid; v_bid uuid; v_sq uuid; v_sqv uuid; v_sqv2 uuid;
  labor_rate bigint := 85000;
begin
  -- -------------------------------------------------------------- Fordon
  insert into public.vehicle_brands (name, sort_order, is_test_data) values ('Volkswagen',1,true) returning id into b_vw;
  insert into public.vehicle_brands (name, sort_order, is_test_data) values ('Ford',2,true) returning id into b_ford;
  insert into public.vehicle_brands (name, sort_order, is_test_data) values ('Mercedes-Benz',3,true) returning id into b_mb;
  insert into public.vehicle_brands (name, sort_order, is_test_data) values ('Toyota',4,true) returning id into b_toy;
  insert into public.vehicle_brands (name, sort_order, is_test_data) values ('Renault',5,true) returning id into b_ren;

  insert into public.vehicle_models (brand_id, name, vehicle_type, description, is_test_data) values
    (b_vw,'Amarok','Pickup','Populär arbetspickup. Vanliga byggen: extraljus, LED-ramp på tak, flakbelysning.',true) returning id into m_amarok;
  insert into public.vehicle_models (brand_id, name, vehicle_type, is_test_data) values (b_vw,'Transporter','Skåpbil',true) returning id into m_transporter;
  insert into public.vehicle_models (brand_id, name, vehicle_type, is_test_data) values (b_vw,'Crafter','Stor skåpbil',true) returning id into m_crafter;
  insert into public.vehicle_models (brand_id, name, vehicle_type, is_test_data) values (b_ford,'Ranger','Pickup',true) returning id into m_ranger;
  insert into public.vehicle_models (brand_id, name, vehicle_type, is_test_data) values (b_ford,'Transit Custom','Skåpbil',true) returning id into m_custom;
  insert into public.vehicle_models (brand_id, name, vehicle_type, is_test_data) values (b_mb,'Sprinter','Stor skåpbil',true) returning id into m_sprinter;
  insert into public.vehicle_models (brand_id, name, vehicle_type, is_test_data) values (b_toy,'Hilux','Pickup',true) returning id into m_hilux;
  insert into public.vehicle_models (brand_id, name, vehicle_type, is_test_data) values (b_ren,'Master','Stor skåpbil',true) returning id into m_master;

  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_amarok,'Generation 1',2010,2022,true) returning id into g_amarok1;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_amarok,'Generation 2',2023,null,true) returning id into g_amarok2;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_transporter,'T6.1',2019,2024,true) returning id into g_t61;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_transporter,'T7',2025,null,true) returning id into g_t7;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_crafter,'Generation 2',2017,null,true) returning id into g_crafter2;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_ranger,'Generation 3',2012,2022,true) returning id into g_ranger3;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_ranger,'Generation 4',2023,null,true) returning id into g_ranger4;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_custom,'Generation 1',2012,2023,true) returning id into g_custom1;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_custom,'Generation 2',2024,null,true) returning id into g_custom2;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_sprinter,'W907',2018,null,true) returning id into g_sprinter;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_hilux,'Generation 8',2016,null,true) returning id into g_hilux8;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_master,'Generation 3',2010,2024,true) returning id into g_master3;
  insert into public.vehicle_generations (model_id,name,year_from,year_to,is_test_data) values (m_master,'Generation 4',2024,null,true) returning id into g_master4;

  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_amarok2,'Dubbelhytt','Dubbelhytt',true) returning id into v_amarok2_dh;
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_amarok1,'Dubbelhytt','Dubbelhytt',true);
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_ranger4,'Dubbelhytt','Dubbelhytt',true) returning id into v_ranger4_dh;
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_ranger4,'Super Cab','Extended cab',true);
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_t61,'Skåp kort hjulbas','Skåp',true);
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_t61,'Skåp lång hjulbas','Skåp',true) returning id into v_t61_lwb;
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_crafter2,'Skåp L3H3','Skåp',true) returning id into v_crafter_l3;
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_crafter2,'Skåp L4H3','Skåp',true);
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_sprinter,'Skåp L2H2','Skåp',true) returning id into v_sprinter_l2;
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_sprinter,'Skåp L3H2','Skåp',true);
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_hilux8,'Dubbelhytt','Dubbelhytt',true) returning id into v_hilux_dh;
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_hilux8,'Extra Cab','Extended cab',true);
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_custom2,'Skåp L1H1','Skåp',true);
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_custom2,'Skåp L2H1','Skåp',true);
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_master4,'Skåp L2H2','Skåp',true);
  insert into public.vehicle_variants (generation_id,name,body_type,is_test_data) values (g_master3,'Skåp L3H2','Skåp',true);

  -- -------------------------------------------------------------- Leverantörer
  insert into public.suppliers (name, contact_person, email, phone, website, customer_number, internal_notes, is_test_data) values
    ('Ljusgrossisten Norden AB (test)','Anna Berg','order@ljusgrossisten.example','010-000 00 01','https://ljusgrossisten.example','K-10442','Leverans inom 2 dagar. Fraktfritt över 5 000 kr.',true) returning id into s_ljus;
  insert into public.suppliers (name, contact_person, email, phone, website, customer_number, is_test_data) values
    ('Inredningspartner Sverige AB (test)','Johan Lind','info@inredningspartner.example','010-000 00 02','https://inredningspartner.example','IP-2231',true) returning id into s_inred;
  insert into public.suppliers (name, contact_person, email, phone, website, customer_number, is_test_data) values
    ('Elkomponent Grossist AB (test)','Maria Ek','sales@elkomponent.example','010-000 00 03','https://elkomponent.example','EK-778',true) returning id into s_el;
  insert into public.suppliers (name, contact_person, email, phone, website, customer_number, is_test_data) values
    ('Varningsljus Direkt AB (test)','Peter Holm','order@varningsljus.example','010-000 00 04','https://varningsljus.example','VD-0091',true) returning id into s_varn;

  -- -------------------------------------------------------------- Artiklar (54 st)
  with data(num, supnum, name, cat, sub, sup, cost, price, unit, minutes, universal, descr) as (values
    ('DBI-EL-1001','LG-9R90','Extraljus LED 9" rund 90 W','Extraljus','Fjärrljus','ljus',189000,329000,'par',60,true,'Rund LED-lampa med fjärrljuskaraktär, E-märkt, positionsljusring.'),
    ('DBI-EL-1002','LG-7R60','Extraljus LED 7" rund 60 W','Extraljus','Fjärrljus','ljus',129000,229000,'par',60,true,'Kompakt rund LED-lampa, E-märkt.'),
    ('DBI-EL-1003','LG-SQ45','Extraljus LED fyrkant 45 W','Extraljus','Bredstrålande','ljus',69000,129000,'st',40,true,'Bredstrålande extraljus för skog och väg.'),
    ('DBI-EL-1004','LG-OV120','Extraljus LED oval 120 W','Extraljus','Fjärrljus','ljus',249000,419000,'par',70,true,'Oval LED med lång räckvidd, Ref. 37,5.'),
    ('DBI-EL-1005','LG-SL10','Extraljus slim LED 10" 50 W','Extraljus','Bredstrålande','ljus',89000,159000,'st',45,true,'Låg profil, passar i grillen.'),
    ('DBI-LR-2001','LG-R22','LED-ramp 22" 120 W kombi','LED-ramper',null,'ljus',159000,279000,'st',90,true,'Kombinerad fjärr/bred, E-märkt.'),
    ('DBI-LR-2002','LG-R32','LED-ramp 32" 180 W kombi','LED-ramper',null,'ljus',219000,379000,'st',120,true,'Takmonterad ramp, kräver takfäste.'),
    ('DBI-LR-2003','LG-R42','LED-ramp 42" 240 W','LED-ramper',null,'ljus',289000,489000,'st',120,true,'Kraftfull ramp för takmontage.'),
    ('DBI-LR-2004','LG-R14','LED-ramp 14" 60 W grillmontage','LED-ramper',null,'ljus',89000,159000,'st',75,true,'Kompakt ramp för grill.'),
    ('DBI-LR-2005','LG-R50C','LED-ramp 50" böjd 288 W','LED-ramper',null,'ljus',369000,599000,'st',150,true,'Böjd ramp för takräcke.'),
    ('DBI-VL-3001','VD-BL12','Blixtljus LED gult, 12/24 V','Varningsljus','Blixtljus','varn',49000,89000,'st',40,true,'R65-godkänt, magnetfäste eller skruv.'),
    ('DBI-VL-3002','VD-RAMP120','Varningsljusramp 120 cm gul','Varningsljus','Ljusramper','varn',459000,749000,'st',180,true,'Takmonterad ramp med flera blixtmönster, R65.'),
    ('DBI-VL-3003','VD-RAMP90','Varningsljusramp 90 cm gul','Varningsljus','Ljusramper','varn',379000,629000,'st',180,true,'Kompakt takramp R65.'),
    ('DBI-VL-3004','VD-GRILL4','Dolda blixtljus grill, 4-pack gul','Varningsljus','Dolda blixtljus','varn',119000,219000,'sats',120,true,'Monteras bakom grill.'),
    ('DBI-VL-3005','VD-SIGN-BAK','Blixtljus bak, par gul','Varningsljus','Blixtljus','varn',69000,129000,'par',60,true,'För montage på bakdörrar.'),
    ('DBI-VL-3006','VD-ROT','Roterande varningsljus magnet','Varningsljus','Blixtljus','varn',59000,109000,'st',15,true,'Med spiralsladd och cigarettändarkontakt.'),
    ('DBI-AB-4001','LG-WL40','Arbetsbelysning LED 40 W','Arbetsbelysning',null,'ljus',39000,79000,'st',45,true,'Bred arbetsbelysning, IP68.'),
    ('DBI-AB-4002','LG-BL25','Backljus LED 25 W','Arbetsbelysning','Backljus','ljus',35000,69000,'st',60,true,'Kopplas till backväxel och separat brytare.'),
    ('DBI-AB-4003','LG-SID','Sidobelysning LED-list 50 cm','Arbetsbelysning','Sidobelysning','ljus',45000,89000,'st',50,true,'Lågprofil list för skåpsida.'),
    ('DBI-AB-4004','LG-FLAK','Flakbelysning LED-list 120 cm','Arbetsbelysning','Flakbelysning','ljus',39000,79000,'st',60,true,'För flak/kåpa.'),
    ('DBI-AB-4005','LG-INT','Lastrumsbelysning LED-plafond','Arbetsbelysning',null,'ljus',19000,39000,'st',30,true,'Ytmonterad plafond 12 V.'),
    ('DBI-BI-5001','IP-HY-L2','Hyllsystem aluminium, L2 vänster','Bilinredning','Hyllsystem','inred',1290000,1990000,'sats',360,false,'Modulärt hyllsystem för skåp L2.'),
    ('DBI-BI-5002','IP-HY-L3','Hyllsystem aluminium, L3 vänster','Bilinredning','Hyllsystem','inred',1490000,2290000,'sats',420,false,'Modulärt hyllsystem för skåp L3.'),
    ('DBI-BI-5003','IP-GOLV-L2','Golv halkfri plywood 12 mm, L2','Bilinredning','Golv och väggar','inred',390000,690000,'st',180,false,'Måttanpassat golv med halkfri yta.'),
    ('DBI-BI-5004','IP-GOLV-L3','Golv halkfri plywood 12 mm, L3','Bilinredning','Golv och väggar','inred',450000,790000,'st',210,false,'Måttanpassat golv med halkfri yta.'),
    ('DBI-BI-5005','IP-VAGG-L2','Väggbeklädnad plywood, L2','Bilinredning','Golv och väggar','inred',290000,520000,'sats',180,false,'Väggskivor 6 mm.'),
    ('DBI-BI-5006','IP-TAK-ALU','Takräcke aluminium skåpbil','Bilinredning','Takräcken','inred',690000,1090000,'st',180,false,'Med stege och lastkant.'),
    ('DBI-BI-5007','IP-LADA','Låda dragbar för pickupflak','Bilinredning',null,'inred',990000,1490000,'st',150,false,'Utdragbar låda, 1 200 mm.'),
    ('DBI-BI-5008','IP-SURR','Surrningsskenor, sats 4 st','Bilinredning',null,'inred',89000,159000,'sats',90,true,'Aluminiumskenor med beslag.'),
    ('DBI-FA-6001','LG-TF-AMA2','Takfäste LED-ramp, Amarok Gen 2','Fästen',null,'ljus',89000,149000,'sats',30,false,'Modellspecifikt takfäste.'),
    ('DBI-FA-6002','LG-GF-AMA2','Grillfäste extraljus, Amarok Gen 2','Fästen',null,'ljus',59000,99000,'sats',30,false,'Modellspecifikt grillfäste.'),
    ('DBI-FA-6003','LG-GF-RAN4','Grillfäste extraljus, Ranger Gen 4','Fästen',null,'ljus',59000,99000,'sats',30,false,'Modellspecifikt grillfäste.'),
    ('DBI-FA-6004','LG-TF-HIL','Takfäste LED-ramp, Hilux','Fästen',null,'ljus',79000,139000,'sats',30,false,'Modellspecifikt takfäste.'),
    ('DBI-FA-6005','LG-UF','Universalfäste rör 50–60 mm','Fästen',null,'ljus',19000,39000,'par',20,true,'Klammer för rörbåge.'),
    ('DBI-FA-6006','VD-TF-SKAP','Takfäste varningsramp skåpbil','Fästen',null,'varn',69000,119000,'sats',30,true,'För takräcke eller takskena.'),
    ('DBI-KA-7001','EK-KS-EXTRA','Kabelstam extraljus med relä','Kablage','Kabelstammar','el',29000,59000,'st',30,true,'Komplett kabelstam med relä och säkring.'),
    ('DBI-KA-7002','EK-KS-AMA2','Plug & play kabelstam, Amarok Gen 2','Kablage','Kabelstammar','el',69000,119000,'st',20,false,'Ansluter till fjärrljus utan att kapa original.'),
    ('DBI-KA-7003','EK-KS-RAN4','Plug & play kabelstam, Ranger Gen 4','Kablage','Kabelstammar','el',69000,119000,'st',20,false,'Ansluter till fjärrljus via originalkontakt.'),
    ('DBI-KA-7004','EK-KAB-2.5','Kabel 2 × 2,5 mm² (meter)','Kablage','Kabel och skarvdon','el',1500,3500,'m',0,true,'Fordonskabel, svart/röd.'),
    ('DBI-KA-7005','EK-SKARV','Skarvdon och kabelskor, sats','Kablage','Kabel och skarvdon','el',9000,19000,'sats',0,true,'Krympskarvar och kabelskor.'),
    ('DBI-EK-8001','EK-REL40','Relä 40 A med hållare','Elkomponenter',null,'el',4500,9900,'st',10,true,'12 V relä.'),
    ('DBI-EK-8002','EK-SAKH','Säkringshållare ATO vattentät','Elkomponenter',null,'el',3500,7900,'st',10,true,'Inklusive säkring.'),
    ('DBI-EK-8003','EK-DIST','Strömfördelare 6 utgångar','Elkomponenter',null,'el',49000,89000,'st',45,true,'Säkringscentral för påbyggnad.'),
    ('DBI-SS-9001','EK-SW-PANEL','Brytarpanel 6 brytare med symboler','Styrsystem',null,'el',129000,219000,'st',90,true,'Panel för instrumentbräda.'),
    ('DBI-SS-9002','EK-SW-SINGLE','Brytare med LED-indikering','Styrsystem',null,'el',9000,19000,'st',20,true,'Vippbrytare 12/24 V.'),
    ('DBI-SS-9003','EK-CANBUS','CAN-bus-modul för extraljus','Styrsystem',null,'el',89000,159000,'st',45,true,'Aktiverar extraljus med helljus via CAN.'),
    ('DBI-BA-1101','EK-AGM100','Fritidsbatteri AGM 100 Ah','Batterier','Fritidsbatterier','el',189000,299000,'st',60,true,'Djupcykel AGM.'),
    ('DBI-BA-1102','EK-LI100','Litiumbatteri LiFePO4 100 Ah','Batterier','Fritidsbatterier','el',590000,890000,'st',60,true,'Med inbyggt BMS.'),
    ('DBI-BA-1103','EK-DCDC30','DC/DC-laddare 30 A','Batterier','Laddare och DC/DC','el',229000,369000,'st',120,true,'Laddar fritidsbatteri från generator.'),
    ('DBI-IN-1201','EK-INV1500','Inverter ren sinus 1500 W','Inverters',null,'el',289000,459000,'st',90,true,'12 V → 230 V, ren sinus.'),
    ('DBI-IN-1202','EK-INV3000','Inverter ren sinus 3000 W','Inverters',null,'el',529000,829000,'st',120,true,'12 V → 230 V, med fjärrpanel.'),
    ('DBI-FM-1301','EK-BUNT','Buntband, krympslang och tejp','Förbrukningsmaterial',null,'el',4000,15000,'sats',0,true,'Förbrukningsmaterial per montage.'),
    ('DBI-FM-1302','EK-TATN','Tätningsmassa och genomföringar','Förbrukningsmaterial',null,'el',6000,19000,'sats',0,true,'Tätning för genomföringar i kaross.'),
    ('DBI-OV-1401','IP-DEKAL','Dekalsats varningsmarkering bak','Övrigt',null,'inred',89000,159000,'sats',60,true,'Reflekterande chevronmönster.')
  )
  insert into public.articles (article_number, supplier_article_number, name, category_id, subcategory_id, supplier_id,
    sale_price_ore, unit, est_install_minutes, is_universal, description, is_test_data)
  select d.num, d.supnum, d.name,
    (select id from public.article_categories where name = d.cat and parent_id is null),
    (select c2.id from public.article_categories c2 join public.article_categories p on p.id = c2.parent_id
      where c2.name = d.sub and p.name = d.cat),
    case d.sup when 'ljus' then s_ljus when 'inred' then s_inred when 'el' then s_el else s_varn end,
    d.price, d.unit, d.minutes, d.universal, d.descr, true
  from data d;

  insert into public.article_costs (article_id, purchase_price_ore)
  select a.id, d.cost from public.articles a join (values
    ('DBI-EL-1001',189000),('DBI-EL-1002',129000),('DBI-EL-1003',69000),('DBI-EL-1004',249000),('DBI-EL-1005',89000),
    ('DBI-LR-2001',159000),('DBI-LR-2002',219000),('DBI-LR-2003',289000),('DBI-LR-2004',89000),('DBI-LR-2005',369000),
    ('DBI-VL-3001',49000),('DBI-VL-3002',459000),('DBI-VL-3003',379000),('DBI-VL-3004',119000),('DBI-VL-3005',69000),('DBI-VL-3006',59000),
    ('DBI-AB-4001',39000),('DBI-AB-4002',35000),('DBI-AB-4003',45000),('DBI-AB-4004',39000),('DBI-AB-4005',19000),
    ('DBI-BI-5001',1290000),('DBI-BI-5002',1490000),('DBI-BI-5003',390000),('DBI-BI-5004',450000),('DBI-BI-5005',290000),
    ('DBI-BI-5006',690000),('DBI-BI-5007',990000),('DBI-BI-5008',89000),
    ('DBI-FA-6001',89000),('DBI-FA-6002',59000),('DBI-FA-6003',59000),('DBI-FA-6004',79000),('DBI-FA-6005',19000),('DBI-FA-6006',69000),
    ('DBI-KA-7001',29000),('DBI-KA-7002',69000),('DBI-KA-7003',69000),('DBI-KA-7004',1500),('DBI-KA-7005',9000),
    ('DBI-EK-8001',4500),('DBI-EK-8002',3500),('DBI-EK-8003',49000),
    ('DBI-SS-9001',129000),('DBI-SS-9002',9000),('DBI-SS-9003',89000),
    ('DBI-BA-1101',189000),('DBI-BA-1102',590000),('DBI-BA-1103',229000),
    ('DBI-IN-1201',289000),('DBI-IN-1202',529000),('DBI-FM-1301',4000),('DBI-FM-1302',6000),('DBI-OV-1401',89000)
  ) d(num, cost) on a.article_number = d.num;

  -- Monteringsartiklar
  insert into public.articles (article_number, name, category_id, sale_price_ore, unit, is_labor, is_universal, description, is_test_data)
  values
    ('DBI-MO-0001','Montering, timdebitering',(select id from public.article_categories where name='Montering' and parent_id is null),labor_rate,'tim',true,true,'Monteringsarbete i verkstad.',true),
    ('DBI-MO-0002','Elarbete, timdebitering',(select id from public.article_categories where name='Montering' and parent_id is null),95000,'tim',true,true,'El- och kabeldragning.',true);
  insert into public.article_costs (article_id, purchase_price_ore)
  select id, 45000 from public.articles where article_number in ('DBI-MO-0001','DBI-MO-0002');

  -- Kompatibilitet (TESTDATA – ej verifierad)
  insert into public.article_vehicle_compatibility (article_id, brand_id, model_id, generation_id, status, note, is_test_data)
  select a.id, x.brand, x.model, x.gen, x.status, 'TESTDATA – ej verifierad information', true
  from (values
    ('DBI-FA-6001', b_vw, m_amarok, g_amarok2, 'unknown'),
    ('DBI-FA-6002', b_vw, m_amarok, g_amarok2, 'unknown'),
    ('DBI-KA-7002', b_vw, m_amarok, g_amarok2, 'unknown'),
    ('DBI-KA-7002', b_vw, m_amarok, g_amarok1, 'incompatible'),
    ('DBI-FA-6003', b_ford, m_ranger, g_ranger4, 'unknown'),
    ('DBI-KA-7003', b_ford, m_ranger, g_ranger4, 'unknown'),
    ('DBI-FA-6004', b_toy, m_hilux, g_hilux8, 'unknown'),
    ('DBI-BI-5001', b_mb, m_sprinter, g_sprinter, 'unknown'),
    ('DBI-BI-5003', b_mb, m_sprinter, g_sprinter, 'unknown'),
    ('DBI-BI-5002', b_vw, m_crafter, g_crafter2, 'unknown'),
    ('DBI-BI-5004', b_vw, m_crafter, g_crafter2, 'unknown'),
    ('DBI-BI-5007', b_vw, m_amarok, null, 'unknown')
  ) x(num, brand, model, gen, status)
  join public.articles a on a.article_number = x.num;

  -- -------------------------------------------------------------- Kunder
  insert into public.customers (customer_type,name,org_number,email,phone,address,postal_code,city,default_discount_percent,internal_notes,is_test_data)
  values ('dealer','Bilhallen Dalarna AB (test)','556000-0001','fordon@bilhallen-dalarna.example','023-00 00 01','Bilgatan 4','791 00','Falun',8,'Ramavtal: 8 % rabatt på artiklar. Beställer främst Amarok-paket.',true) returning id into c_bilia;
  insert into public.customers (customer_type,name,org_number,email,phone,address,postal_code,city,default_discount_percent,is_test_data)
  values ('dealer','Dala Bil & Transport AB (test)','556000-0002','order@dalabil.example','0243-00 00 02','Industrigatan 12','781 70','Borlänge',5,true) returning id into c_dalabil;
  insert into public.customers (customer_type,name,org_number,email,phone,address,postal_code,city,default_discount_percent,is_test_data)
  values ('dealer','Norra Auto Försäljning AB (test)','556000-0003','info@norraauto.example','026-00 00 03','Bilvägen 9','802 00','Gävle',5,true) returning id into c_norrauto;
  insert into public.customers (customer_type,name,org_number,email,phone,address,postal_code,city,default_discount_percent,is_test_data)
  values ('dealer','Siljan Transportbilar AB (test)','556000-0004','salj@siljantransport.example','0248-00 00 04','Siljansvägen 2','795 00','Rättvik',6,true) returning id into c_siljan;
  insert into public.customers (customer_type,name,org_number,email,phone,address,postal_code,city,default_discount_percent,is_test_data)
  values ('dealer','Falu Nyttofordon AB (test)','556000-0005','nytto@falunyttofordon.example','023-00 00 05','Nyttovägen 1','791 50','Falun',7,true) returning id into c_falu;
  insert into public.customers (customer_type,name,org_number,email,phone,address,postal_code,city,is_test_data)
  values ('company','Dalarnas Bygg & Mark AB (test)','556000-0006','inkop@dalabygg.example','023-00 00 06','Byggvägen 3','791 30','Falun',true) returning id into c_bygg;
  insert into public.customers (customer_type,name,org_number,email,phone,address,postal_code,city,is_test_data)
  values ('company','Elinstallationer i Mora AB (test)','556000-0007','info@moraeil.example','0250-00 00 07','Elgatan 5','792 30','Mora',true) returning id into c_el;
  insert into public.customers (customer_type,name,org_number,email,phone,address,postal_code,city,is_test_data)
  values ('company','Skogsentreprenad Västerdal AB (test)','556000-0008','kontor@skogvasterdal.example','0281-00 00 08','Skogsvägen 8','780 41','Gagnef',true) returning id into c_skog;
  insert into public.customers (customer_type,name,email,phone,address,postal_code,city,is_test_data)
  values ('private','Erik Testsson (test)','erik.testsson@example.com','070-000 00 09','Byvägen 1','781 93','Borlänge',true) returning id into c_priv1;
  insert into public.customers (customer_type,name,email,phone,address,postal_code,city,is_test_data)
  values ('private','Karin Exempel (test)','karin.exempel@example.com','070-000 00 10','Sjövägen 7','793 31','Leksand',true) returning id into c_priv2;

  insert into public.customer_contacts (customer_id, name, title, email, phone, is_primary) values
    (c_bilia,'Lena Andersson','Försäljningschef nyttofordon','lena@bilhallen-dalarna.example','070-100 00 01',true),
    (c_bilia,'Mikael Ström','Säljare','mikael@bilhallen-dalarna.example','070-100 00 02',false),
    (c_bilia,'Sara Nyberg','Eftermarknad','sara@bilhallen-dalarna.example','070-100 00 03',false),
    (c_dalabil,'Thomas Wik','Platschef','thomas@dalabil.example','070-200 00 01',true),
    (c_dalabil,'Emma Sjö','Säljare','emma@dalabil.example','070-200 00 02',false),
    (c_norrauto,'Johan Falk','Säljare transportbilar','johan@norraauto.example','070-300 00 01',true),
    (c_siljan,'Anders Hed','VD','anders@siljantransport.example','070-400 00 01',true),
    (c_siljan,'Maja Lund','Säljare','maja@siljantransport.example','070-400 00 02',false),
    (c_falu,'Patrik Ros','Säljansvarig','patrik@falunyttofordon.example','070-500 00 01',true),
    (c_bygg,'Henrik Malm','Fordonsansvarig','henrik@dalabygg.example','070-600 00 01',true),
    (c_el,'Sofia Berg','Inköp','sofia@moraeil.example','070-700 00 01',true),
    (c_skog,'Nils Hagström','Ägare','nils@skogvasterdal.example','070-800 00 01',true);

  insert into public.customer_article_prices (customer_id, article_id, price_ore, note)
  select c_bilia, id, round(sale_price_ore * 0.9)::bigint, 'Avtalspris 2026 (test)' from public.articles
  where article_number in ('DBI-EL-1001','DBI-LR-2001','DBI-LR-2002');

  -- -------------------------------------------------------------- Kunskapsbank
  insert into public.vehicle_knowledge_entries (model_id, generation_id, kind, title, body, solution, is_test_data) values
    (m_amarok, g_amarok2, 'instruction', 'Demontering av grill (Gen 2)', E'1. Lossa 6 st clips i överkant.\n2. Ta bort 2 st T30 bakom emblem.\n3. Dra grillen rakt fram – försiktigt vid radarsensorn.', null, true),
    (m_amarok, g_amarok2, 'issue', 'Radarsensor störs av grillmonterat extraljus', 'Adaptiv farthållare gav felkod efter montage av ramp i grill.', 'Montera extraljus minst 10 cm ovanför radarns synfält, eller välj takmonterad ramp. Kalibrering behövs ej om sensorn inte flyttats.', true),
    (m_amarok, g_amarok2, 'note', 'Kabeldragning till hytt', 'Använd befintlig genomföring vänster sida bakom batteriet. Tätningsmassa krävs.', null, true),
    (m_amarok, g_amarok1, 'issue', 'Plug & play-stam passar ej Gen 1', 'Kontaktdon skiljer mellan generationerna.', 'Använd universal kabelstam DBI-KA-7001 med relä.', true),
    (m_ranger, g_ranger4, 'instruction', 'Fjärrljussignal Ranger Gen 4', 'Fjärrljussignal tas enklast via plug & play-stam vid strålkastare höger.', null, true),
    (m_ranger, g_ranger4, 'issue', 'Felkod lampfel vid CAN-anslutning', 'Instrumentet visar lampfel när extraljus kopplas direkt på fjärrljus.', 'Använd CAN-bus-modul DBI-SS-9003 eller plug & play-stam med relä.', true),
    (m_sprinter, g_sprinter, 'instruction', 'Hyllsystem L2H2 – fästpunkter', 'Använd fabrikens fästpunkter i sidovägg (M6). Borra inte i balkar bakom B-stolpe.', null, true),
    (m_sprinter, g_sprinter, 'note', 'Extra batteri', 'Plats för fritidsbatteri under passagerarsäte. Kontrollera att originalets extra batteriförberedelse finns.', null, true),
    (m_crafter, g_crafter2, 'issue', 'Takräcke och takluckans tätning', 'Läckage efter montage av takräcke vid främre fäste.', 'Använd butylband + tätningsmassa och dra fästen med momentnyckel 12 Nm.', true),
    (m_hilux, g_hilux8, 'note', 'Takfäste Hilux', 'Takfäste kräver tillfällig demontering av takkantlist.', null, true);
end $seed$;

-- Hjälpfunktion för seed: bygg offertrader från artikelnummer
create or replace function pg_temp.items(p text[], p_hours numeric default 0)
returns jsonb language sql as $$
  select coalesce(jsonb_agg(x order by ord), '[]'::jsonb) from (
    select ord, jsonb_build_object('item_type','article','article_id',a.id,'article_number',a.article_number,
      'name',a.name,'description',a.description,'unit',a.unit,'quantity',split_part(e,':',2)::numeric,
      'unit_price_ore',a.sale_price_ore,'vat_rate',a.vat_rate,
      'install_minutes',a.est_install_minutes * split_part(e,':',2)::numeric,
      'unit_cost_ore',coalesce(ac.purchase_price_ore,0)) x
    from unnest(p) with ordinality u(e, ord)
    join public.articles a on a.article_number = split_part(e,':',1)
    left join public.article_costs ac on ac.article_id = a.id
    union all
    select 1000, jsonb_build_object('item_type','labor','article_id',(select id from public.articles where article_number='DBI-MO-0001'),
      'article_number','DBI-MO-0001','name','Montering','unit','tim','quantity',p_hours,'unit_price_ore',85000,
      'vat_rate',25,'install_minutes',0,'unit_cost_ore',45000)
    where p_hours > 0) t
$$;

create or replace function pg_temp.vid(p_model text, p_gen text) returns jsonb language sql as $$
  select jsonb_build_object('brand_id', m.brand_id, 'model_id', m.id, 'generation_id', g.id)
  from public.vehicle_models m join public.vehicle_generations g on g.model_id = m.id
  where m.name = p_model and g.name = p_gen
$$;

create or replace function pg_temp.cid(p_name text) returns uuid language sql as $$
  select id from public.customers where name like p_name || '%' limit 1
$$;

-- -------------------------------------------------------------- Byggnationer (12 st)
do $builds$
declare r jsonb; b record;
begin
  for b in select * from (values
    ('Amarok extraljus + ramp', 'Amarok','Generation 2', 2024, 'Bilhallen Dalarna', 'TST001', array['DBI-EL-1001:1','DBI-FA-6002:1','DBI-KA-7002:1','DBI-LR-2002:1','DBI-FA-6001:1','DBI-FM-1301:1'], 3.5, 'completed', 230, '2026-02-10'),
    ('Amarok entreprenad', 'Amarok','Generation 2', 2025, 'Dalarnas Bygg', 'TST002', array['DBI-VL-3002:1','DBI-FA-6006:1','DBI-AB-4002:2','DBI-AB-4004:2','DBI-SS-9001:1','DBI-KA-7001:1','DBI-FM-1301:1'], 7, 'completed', 450, '2026-03-04'),
    ('Amarok extraljus basic', 'Amarok','Generation 2', 2024, 'Dala Bil', 'TST003', array['DBI-EL-1001:1','DBI-FA-6002:1','DBI-KA-7002:1','DBI-FM-1301:1'], 1.5, 'completed', 95, '2026-04-15'),
    ('Amarok skogspaket', 'Amarok','Generation 2', 2023, 'Skogsentreprenad', 'TST004', array['DBI-EL-1004:1','DBI-FA-6002:1','DBI-KA-7002:1','DBI-LR-2003:1','DBI-FA-6001:1','DBI-AB-4001:2','DBI-SS-9002:2','DBI-FM-1301:1'], 5, 'completed', 320, '2026-05-20'),
    ('Amarok Gen 1 extraljus', 'Amarok','Generation 1', 2019, 'Erik Testsson', 'TST005', array['DBI-EL-1002:1','DBI-KA-7001:1','DBI-FA-6005:1','DBI-FM-1301:1'], 2, 'completed', 140, '2026-01-22'),
    ('Ranger belysning komplett', 'Ranger','Generation 4', 2024, 'Norra Auto', 'TST006', array['DBI-EL-1001:1','DBI-FA-6003:1','DBI-KA-7003:1','DBI-LR-2001:1','DBI-AB-4002:2','DBI-SS-9003:1','DBI-FM-1301:1'], 4, 'completed', 260, '2026-06-11'),
    ('Ranger extraljus', 'Ranger','Generation 4', 2025, 'Siljan Transportbilar', 'TST007', array['DBI-EL-1004:1','DBI-FA-6003:1','DBI-KA-7003:1','DBI-FM-1301:1'], 1.5, 'completed', 90, '2026-08-27'),
    ('Sprinter servicebil', 'Sprinter','W907', 2024, 'Elinstallationer i Mora', 'TST008', array['DBI-BI-5001:1','DBI-BI-5003:1','DBI-BI-5005:1','DBI-AB-4005:2','DBI-BA-1101:1','DBI-BA-1103:1','DBI-IN-1201:1','DBI-VL-3005:1','DBI-FM-1302:1'], 14, 'completed', 900, '2026-09-18'),
    ('Transporter servicebil', 'Transporter','T6.1', 2022, 'Falu Nyttofordon', 'TST009', array['DBI-BI-5003:1','DBI-BI-5008:1','DBI-AB-4005:2','DBI-VL-3001:2','DBI-SS-9002:2','DBI-FM-1301:1'], 6, 'completed', 380, '2026-10-02'),
    ('Hilux ramp och extraljus', 'Hilux','Generation 8', 2021, 'Karin Exempel', 'TST010', array['DBI-LR-2002:1','DBI-FA-6004:1','DBI-EL-1003:2','DBI-KA-7001:1','DBI-FM-1301:1'], 3, 'in_progress', null, null),
    ('Crafter hantverkarbil', 'Crafter','Generation 2', 2025, 'Dalarnas Bygg', 'TST011', array['DBI-BI-5002:1','DBI-BI-5004:1','DBI-BI-5006:1','DBI-VL-3003:1','DBI-AB-4003:2','DBI-FM-1302:1'], 16, 'in_progress', null, null),
    ('Master varningsljus', 'Master','Generation 4', 2025, 'Falu Nyttofordon', 'TST012', array['DBI-VL-3003:1','DBI-FA-6006:1','DBI-VL-3005:1','DBI-OV-1401:1','DBI-SS-9001:1'], 6, 'planned', null, null)
  ) t(title, model, gen, yr, cust, reg, arts, hours, status, actual, done)
  loop
    r := private.create_build_core(pg_temp.vid(b.model, b.gen) || jsonb_build_object(
      'title', b.title, 'customer_id', pg_temp.cid(b.cust), 'model_year', b.yr, 'registration_number', b.reg,
      'is_test_data', true, 'items', pg_temp.items(b.arts, b.hours),
      'start_date', case when b.done is not null then (b.done::date - 2)::text end,
      'install_notes', case when b.status = 'completed' then 'Montage utfört enligt plan. (testdata)' end), true);
    if b.status in ('in_progress','completed') then
      update public.builds set status = 'in_progress', start_date = coalesce(start_date, current_date - 1)
       where id = (r->>'build_id')::uuid;
    end if;
    if b.status = 'completed' then
      perform private.copy_planned_to_installed((r->>'build_id')::uuid);
      update public.builds set status = 'completed', actual_minutes = b.actual, end_date = b.done::date,
             completed_at = b.done::timestamptz + interval '15 hours'
       where id = (r->>'build_id')::uuid;
    end if;
  end loop;
end $builds$;

-- Avvikelse: i en byggnation monterades även ett extra blixtljus (faktiskt monterat ≠ planerat)
insert into public.build_items (build_id, kind, position, item_type, article_id, article_number, name, unit, quantity, unit_price_ore, install_minutes, notes)
select b.id, 'installed', 99, 'article', a.id, a.article_number, a.name, a.unit, 1, a.sale_price_ore, 40, 'Tillägg på plats enligt kundens önskemål'
from public.builds b, public.articles a
where b.registration_number = 'TST002' and a.article_number = 'DBI-VL-3001';

-- -------------------------------------------------------------- Standardofferter (5 st)
do $sq$
declare r jsonb; v_v2 uuid; s record;
begin
  for s in select * from (values
    ('Volkswagen Amarok – Extraljuspaket Basic','Amarok','Generation 2', array['DBI-EL-1001:1','DBI-FA-6002:1','DBI-KA-7002:1','DBI-FM-1301:1'], 1.5, 549000, 'Ett par 9" LED-extraljus i grillen med plug & play-kabelstam. Aktiveras med helljuset.'),
    ('Volkswagen Amarok – Extraljuspaket Premium','Amarok','Generation 2', array['DBI-EL-1004:1','DBI-FA-6002:1','DBI-KA-7002:1','DBI-LR-2002:1','DBI-FA-6001:1','DBI-SS-9002:1','DBI-FM-1301:1'], 4, 1249000, 'Ovala högpresterande extraljus i grill och 32" LED-ramp på tak med separat brytare.'),
    ('Volkswagen Amarok – Entreprenadpaket','Amarok','Generation 2', array['DBI-VL-3002:1','DBI-FA-6006:1','DBI-AB-4002:2','DBI-AB-4004:2','DBI-SS-9001:1','DBI-KA-7001:1','DBI-FM-1301:1'], 7, 1890000, 'Varningsljusramp, backljus, flakbelysning och brytarpanel – redo för entreprenad.'),
    ('Ford Ranger – Komplett belysningspaket','Ranger','Generation 4', array['DBI-EL-1001:1','DBI-FA-6003:1','DBI-KA-7003:1','DBI-LR-2001:1','DBI-AB-4002:2','DBI-SS-9003:1','DBI-FM-1301:1'], 4, 1190000, 'Extraljus, LED-ramp och backljus med CAN-bus-integration.'),
    ('Volkswagen Transporter – Servicebilspaket','Transporter','T6.1', array['DBI-BI-5003:1','DBI-BI-5008:1','DBI-AB-4005:2','DBI-VL-3001:2','DBI-SS-9002:2','DBI-FM-1301:1'], 6, 1590000, 'Golv, surrningsskenor, lastrumsbelysning och blixtljus för servicebil.')
  ) t(name, model, gen, arts, hours, price, descr)
  loop
    insert into public.standard_quotes (name, brand_id, model_id, generation_id, is_test_data)
    select s.name, (pg_temp.vid(s.model, s.gen)->>'brand_id')::uuid, (pg_temp.vid(s.model, s.gen)->>'model_id')::uuid,
           (pg_temp.vid(s.model, s.gen)->>'generation_id')::uuid, true
    returning jsonb_build_object('id', id) into r;
    insert into public.standard_quote_versions (standard_quote_id, version_no, title, description, fixed_price_ore, terms, validity_days)
    values ((r->>'id')::uuid, 1, s.name, s.descr, s.price, 'Paketpris inklusive montering. Gäller angiven fordonsmodell och generation.', 60)
    returning id into v_v2;
    perform private.insert_sq_items(v_v2, pg_temp.items(s.arts, s.hours), true);
    perform private.recalc_sq_version(v_v2);
    update public.standard_quote_versions set status = 'published', published_at = now() - interval '30 days',
      vehicle_snapshot = private.vehicle_snapshot((pg_temp.vid(s.model, s.gen)->>'brand_id')::uuid,
        (pg_temp.vid(s.model, s.gen)->>'model_id')::uuid, (pg_temp.vid(s.model, s.gen)->>'generation_id')::uuid, null),
      company_snapshot = private.company_snapshot()
    where id = v_v2;
  end loop;

  -- Premium: version 2 med nytt pris, version 1 arkiveras (demonstrerar versionshantering)
  select id into v_v2 from public.standard_quotes where name like '%Premium';
  insert into public.standard_quote_versions (standard_quote_id, version_no, title, description, fixed_price_ore, terms, validity_days)
  select standard_quote_id, 2, title, description || ' Nu med brytarpanel.', 1349000, terms, validity_days
  from public.standard_quote_versions where standard_quote_id = v_v2 and version_no = 1
  returning id into v_v2;
  perform private.insert_sq_items(v_v2, pg_temp.items(array['DBI-EL-1004:1','DBI-FA-6002:1','DBI-KA-7002:1','DBI-LR-2002:1','DBI-FA-6001:1','DBI-SS-9001:1','DBI-FM-1301:1'], 4.5), true);
  perform private.recalc_sq_version(v_v2);
  update public.standard_quote_versions set status = 'archived', archived_at = now() - interval '5 days'
   where standard_quote_id = (select standard_quote_id from public.standard_quote_versions where id = v_v2) and version_no = 1;
  update public.standard_quote_versions set status = 'published', published_at = now() - interval '5 days',
    vehicle_snapshot = (select vehicle_snapshot from public.standard_quote_versions v1
                        where v1.standard_quote_id = standard_quote_versions.standard_quote_id and v1.version_no = 1),
    company_snapshot = private.company_snapshot()
  where id = v_v2;
end $sq$;

-- Delning av Amarok Basic med tre återförsäljare
insert into public.quote_share_links (token, standard_quote_version_id, customer_id, created_at)
select private.new_token(), v.id, c.id, now() - interval '10 days'
from public.standard_quote_versions v join public.standard_quotes s on s.id = v.standard_quote_id
cross join public.customers c
where s.name like '%Basic' and v.status = 'published' and c.customer_type = 'dealer' and c.is_test_data
  and c.name not like 'Falu%' and c.name not like 'Siljan%';
insert into public.quote_recipients (standard_quote_version_id, customer_id, share_link_id, channel, is_test_data, sent_at)
select l.standard_quote_version_id, l.customer_id, l.id, 'link', true, l.created_at
from public.quote_share_links l where l.standard_quote_version_id is not null;

-- -------------------------------------------------------------- Offerter (12 st)
do $quotes$
declare r jsonb; q record;
begin
  for q in select * from (values
    ('Extraljus + ramp', 'Amarok','Generation 2', 2025, 'Bilhallen Dalarna', array['DBI-EL-1001:1','DBI-FA-6002:1','DBI-KA-7002:1','DBI-LR-2002:1','DBI-FA-6001:1','DBI-FM-1301:1'], 3.5, 'sent', 'itemized', 'percent', 8),
    ('Entreprenadbil', 'Amarok','Generation 2', 2025, 'Dalarnas Bygg', array['DBI-VL-3002:1','DBI-FA-6006:1','DBI-AB-4002:2','DBI-AB-4004:2','DBI-SS-9001:1','DBI-KA-7001:1','DBI-FM-1301:1'], 7, 'accepted', 'package', 'none', 0),
    ('Belysning Ranger', 'Ranger','Generation 4', 2025, 'Norra Auto', array['DBI-EL-1001:1','DBI-FA-6003:1','DBI-KA-7003:1','DBI-LR-2001:1','DBI-FM-1301:1'], 3, 'sent', 'itemized', 'percent', 5),
    ('Servicebil Sprinter', 'Sprinter','W907', 2025, 'Elinstallationer i Mora', array['DBI-BI-5001:1','DBI-BI-5003:1','DBI-AB-4005:2','DBI-BA-1102:1','DBI-BA-1103:1','DBI-IN-1202:1','DBI-FM-1302:1'], 14, 'draft', 'itemized', 'none', 0),
    ('Extraljus privat', 'Hilux','Generation 8', 2021, 'Karin Exempel', array['DBI-LR-2002:1','DBI-FA-6004:1','DBI-EL-1003:2','DBI-KA-7001:1'], 3, 'accepted', 'itemized', 'none', 0),
    ('Varningsljus Master', 'Master','Generation 4', 2025, 'Falu Nyttofordon', array['DBI-VL-3003:1','DBI-FA-6006:1','DBI-VL-3005:1','DBI-OV-1401:1','DBI-SS-9001:1'], 6, 'sent', 'package', 'none', 0),
    ('Transit Custom hantverkare', 'Transit Custom','Generation 2', 2025, 'Siljan Transportbilar', array['DBI-BI-5003:1','DBI-BI-5005:1','DBI-AB-4005:2','DBI-VL-3001:2'], 7, 'draft', 'itemized', 'percent', 6),
    ('Crafter golv och hyllor', 'Crafter','Generation 2', 2025, 'Dalarnas Bygg', array['DBI-BI-5002:1','DBI-BI-5004:1','DBI-BI-5006:1'], 13, 'rejected', 'itemized', 'none', 0),
    ('Skogsbelysning', 'Amarok','Generation 1', 2020, 'Skogsentreprenad', array['DBI-EL-1004:1','DBI-KA-7001:1','DBI-AB-4001:2','DBI-FA-6005:1'], 3, 'expired', 'itemized', 'none', 0),
    ('Transporter servicebil', 'Transporter','T6.1', 2023, 'Dala Bil', array['DBI-BI-5003:1','DBI-BI-5008:1','DBI-AB-4005:2','DBI-VL-3001:2','DBI-SS-9002:2'], 6, 'draft', 'package', 'none', 0),
    ('Fritidsbatteri och inverter', 'Crafter','Generation 2', 2024, 'Erik Testsson', array['DBI-BA-1102:1','DBI-BA-1103:1','DBI-IN-1201:1','DBI-EK-8003:1'], 5, 'sent', 'itemized', 'none', 0),
    ('Ranger extraljus', 'Ranger','Generation 4', 2025, 'Siljan Transportbilar', array['DBI-EL-1004:1','DBI-FA-6003:1','DBI-KA-7003:1'], 1.5, 'accepted', 'itemized', 'percent', 6)
  ) t(title, model, gen, yr, cust, arts, hours, status, display, dtype, dval)
  loop
    r := private.save_quote_core(pg_temp.vid(q.model, q.gen) || jsonb_build_object(
      'title', q.title, 'customer_id', pg_temp.cid(q.cust),
      'contact_id', (select id from public.customer_contacts where customer_id = pg_temp.cid(q.cust) order by is_primary desc limit 1),
      'model_year', q.yr, 'price_display', q.display, 'discount_type', q.dtype, 'discount_value', q.dval,
      'customer_message', 'Hej! Här kommer offert enligt vårt samtal. Hör av dig vid frågor.',
      'internal_notes', 'Testdata', 'is_test_data', true,
      'items', pg_temp.items(q.arts, q.hours)), true);
    if q.status = 'expired' then
      perform private.lock_current_version((r->>'quote_id')::uuid);
      update public.quotes set status = 'expired', sent_at = now() - interval '60 days', valid_until = current_date - 30
       where id = (r->>'quote_id')::uuid;
    elsif q.status <> 'draft' then
      perform private.lock_current_version((r->>'quote_id')::uuid);
      update public.quotes set status = q.status, sent_at = now() - interval '7 days',
        accepted_at = case when q.status = 'accepted' then now() - interval '2 days' end
       where id = (r->>'quote_id')::uuid;
    end if;
  end loop;
end $quotes$;

-- Märk logg från seed som testdata-relaterad (ingen aktör)
update public.activity_logs set details = details || '{"test_data": true}'::jsonb where actor_id is null;
