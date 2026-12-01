-- =====================================================================
-- Dalabilinredning – kärnschema
-- Belopp lagras som heltal i ören (bigint). Antal som numeric(12,2).
-- Tider i minuter (integer). Momssats i procent numeric(5,2).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- Hjälp: updated_at
-- ---------------------------------------------------------------------
create or replace function public.tg_set_updated_at()
returns trigger language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Roller, behörigheter, profiler
-- ---------------------------------------------------------------------
create table public.roles (
  id          smallint primary key,
  key         text not null unique,
  name        text not null,
  description text
);

create table public.permissions (
  key         text primary key,
  description text not null
);

create table public.role_permissions (
  role_id        smallint not null references public.roles(id) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role_id, permission_key)
);

create table public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  email           text,
  full_name       text not null default '',
  phone           text,
  role_id         smallint references public.roles(id),
  -- null = rollens standard, true/false = individuell override
  can_view_costs  boolean,
  active          boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------
-- Företagsinställningar (en rad)
-- ---------------------------------------------------------------------
create table public.company_settings (
  id                        smallint primary key default 1 check (id = 1),
  company_name              text not null default 'Dalabilinredning',
  org_number                text,
  vat_number                text,
  address                   text,
  postal_code               text,
  city                      text,
  phone                     text,
  email                     text,
  website                   text,
  bankgiro                  text,
  logo_url                  text,
  primary_color             text not null default '#0f766e',
  accent_color              text not null default '#f59e0b',
  quote_intro               text,
  payment_terms             text not null default 'Betalning 30 dagar netto.',
  delivery_terms            text not null default 'Leverans enligt överenskommelse.',
  other_terms               text,
  quote_footer              text,
  quote_validity_days       integer not null default 30 check (quote_validity_days between 1 and 365),
  default_vat_rate          numeric(5,2) not null default 25,
  labor_rate_ore            bigint not null default 85000 check (labor_rate_ore >= 0),   -- försäljning/timme
  labor_cost_ore            bigint not null default 45000 check (labor_cost_ore >= 0),   -- intern kostnad/timme
  show_product_images       boolean not null default true,
  show_vehicle_image        boolean not null default true,
  updated_at                timestamptz not null default now(),
  updated_by                uuid references public.profiles(id)
);
create trigger company_settings_updated before update on public.company_settings
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------
-- Dokumentnumrering (offert, byggnation)
-- ---------------------------------------------------------------------
create table public.document_counters (
  kind  text not null,
  year  integer not null,
  last  integer not null default 0,
  primary key (kind, year)
);

-- ---------------------------------------------------------------------
-- Fordon
-- ---------------------------------------------------------------------
create table public.vehicle_brands (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  logo_url     text,
  sort_order   integer not null default 0,
  archived     boolean not null default false,
  is_test_data boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index vehicle_brands_name_uq on public.vehicle_brands (lower(name));
create trigger vehicle_brands_updated before update on public.vehicle_brands
  for each row execute function public.tg_set_updated_at();

create table public.vehicle_models (
  id           uuid primary key default gen_random_uuid(),
  brand_id     uuid not null references public.vehicle_brands(id) on delete restrict,
  name         text not null,
  vehicle_type text,                 -- Pickup, Skåpbil, ...
  image_url    text,
  description  text,
  archived     boolean not null default false,
  is_test_data boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index vehicle_models_name_uq on public.vehicle_models (brand_id, lower(name));
create index vehicle_models_brand_idx on public.vehicle_models (brand_id);
create trigger vehicle_models_updated before update on public.vehicle_models
  for each row execute function public.tg_set_updated_at();

create table public.vehicle_generations (
  id           uuid primary key default gen_random_uuid(),
  model_id     uuid not null references public.vehicle_models(id) on delete restrict,
  name         text not null,        -- "Generation 2"
  year_from    integer check (year_from between 1950 and 2100),
  year_to      integer check (year_to between 1950 and 2100),
  image_url    text,
  notes        text,
  archived     boolean not null default false,
  is_test_data boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (year_to is null or year_from is null or year_to >= year_from)
);
create index vehicle_generations_model_idx on public.vehicle_generations (model_id);
create trigger vehicle_generations_updated before update on public.vehicle_generations
  for each row execute function public.tg_set_updated_at();

create table public.vehicle_variants (
  id            uuid primary key default gen_random_uuid(),
  generation_id uuid not null references public.vehicle_generations(id) on delete restrict,
  name          text not null,       -- "Dubbelhytt 3.0 V6"
  body_type     text,                -- Karosstyp: Dubbelhytt, Enkelhytt, Skåp L2H2 ...
  archived      boolean not null default false,
  is_test_data  boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index vehicle_variants_generation_idx on public.vehicle_variants (generation_id);
create trigger vehicle_variants_updated before update on public.vehicle_variants
  for each row execute function public.tg_set_updated_at();

-- Kunskapsbank per modell/generation
create table public.vehicle_knowledge_entries (
  id            uuid primary key default gen_random_uuid(),
  model_id      uuid not null references public.vehicle_models(id) on delete cascade,
  generation_id uuid references public.vehicle_generations(id) on delete set null,
  kind          text not null check (kind in ('note','instruction','issue')),
  title         text not null,
  body          text,
  solution      text,                -- för kind = 'issue'
  attachment_path text,              -- privat storage
  is_test_data  boolean not null default false,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index vehicle_knowledge_model_idx on public.vehicle_knowledge_entries (model_id, kind);
create trigger vehicle_knowledge_updated before update on public.vehicle_knowledge_entries
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------
-- Leverantörer
-- ---------------------------------------------------------------------
create table public.suppliers (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  contact_person  text,
  email           text,
  phone           text,
  website         text,
  customer_number text,
  address         text,
  internal_notes  text,
  archived        boolean not null default false,
  is_test_data    boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index suppliers_name_uq on public.suppliers (lower(name));
create trigger suppliers_updated before update on public.suppliers
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------
-- Artiklar
-- ---------------------------------------------------------------------
create table public.article_categories (
  id           uuid primary key default gen_random_uuid(),
  parent_id    uuid references public.article_categories(id) on delete restrict,
  name         text not null,
  icon         text,
  sort_order   integer not null default 0,
  archived     boolean not null default false,
  created_at   timestamptz not null default now()
);
create unique index article_categories_name_uq
  on public.article_categories (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));

create table public.articles (
  id                      uuid primary key default gen_random_uuid(),
  article_number          text not null,
  supplier_article_number text,
  name                    text not null,
  category_id             uuid references public.article_categories(id) on delete set null,
  subcategory_id          uuid references public.article_categories(id) on delete set null,
  supplier_id             uuid references public.suppliers(id) on delete set null,
  sale_price_ore          bigint not null default 0 check (sale_price_ore >= 0),
  vat_rate                numeric(5,2) not null default 25 check (vat_rate between 0 and 100),
  unit                    text not null default 'st',
  est_install_minutes     integer not null default 0 check (est_install_minutes >= 0),
  image_url               text,
  description             text,
  internal_notes          text,
  product_url             text,
  is_universal            boolean not null default false,
  is_labor                boolean not null default false,   -- monteringsartikel (tim)
  archived                boolean not null default false,
  is_test_data            boolean not null default false,
  external_ref            text,          -- framtida leverantörs-/Fortnox-id
  created_by              uuid references public.profiles(id) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create unique index articles_number_uq on public.articles (lower(article_number));
create index articles_category_idx on public.articles (category_id);
create index articles_supplier_idx on public.articles (supplier_id);
create index articles_search_idx on public.articles
  using gin ((coalesce(name,'') || ' ' || coalesce(article_number,'') || ' ' || coalesce(supplier_article_number,'')) extensions.gin_trgm_ops);
create trigger articles_updated before update on public.articles
  for each row execute function public.tg_set_updated_at();

-- Interna inköpspriser – separat tabell så att RLS kan skydda dem.
create table public.article_costs (
  article_id          uuid primary key references public.articles(id) on delete cascade,
  purchase_price_ore  bigint not null default 0 check (purchase_price_ore >= 0),
  updated_at          timestamptz not null default now(),
  updated_by          uuid references public.profiles(id) on delete set null
);
create trigger article_costs_updated before update on public.article_costs
  for each row execute function public.tg_set_updated_at();

create table public.article_documents (
  id           uuid primary key default gen_random_uuid(),
  article_id   uuid not null references public.articles(id) on delete cascade,
  name         text not null,
  storage_path text,
  url          text,
  doc_type     text not null default 'instruction' check (doc_type in ('instruction','datasheet','wiring','other')),
  created_at   timestamptz not null default now()
);
create index article_documents_article_idx on public.article_documents (article_id);

create table public.article_vehicle_compatibility (
  id            uuid primary key default gen_random_uuid(),
  article_id    uuid not null references public.articles(id) on delete cascade,
  brand_id      uuid not null references public.vehicle_brands(id) on delete restrict,
  model_id      uuid references public.vehicle_models(id) on delete restrict,
  generation_id uuid references public.vehicle_generations(id) on delete restrict,
  status        text not null default 'unknown' check (status in ('confirmed','incompatible','unknown')),
  note          text,
  verified_by   uuid references public.profiles(id) on delete set null,
  verified_at   timestamptz,
  is_test_data  boolean not null default false,
  created_at    timestamptz not null default now()
);
create unique index avc_uq on public.article_vehicle_compatibility (
  article_id, brand_id,
  coalesce(model_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(generation_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index avc_model_idx on public.article_vehicle_compatibility (model_id, generation_id);

-- ---------------------------------------------------------------------
-- Kunder
-- ---------------------------------------------------------------------
create table public.customers (
  id                       uuid primary key default gen_random_uuid(),
  customer_type            text not null default 'company' check (customer_type in ('private','company','dealer')),
  name                     text not null,
  org_number               text,
  email                    text,
  phone                    text,
  address                  text,
  postal_code              text,
  city                     text,
  default_discount_percent numeric(5,2) not null default 0 check (default_discount_percent between 0 and 100),
  internal_notes           text,
  archived                 boolean not null default false,
  is_test_data             boolean not null default false,
  external_ref             text,           -- framtida Fortnox kundnr
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
create index customers_name_idx on public.customers using gin (name extensions.gin_trgm_ops);
create index customers_type_idx on public.customers (customer_type);
create trigger customers_updated before update on public.customers
  for each row execute function public.tg_set_updated_at();

create table public.customer_contacts (
  id          uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  name        text not null,
  title       text,
  email       text,
  phone       text,
  is_primary  boolean not null default false,
  created_at  timestamptz not null default now()
);
create index customer_contacts_customer_idx on public.customer_contacts (customer_id);

create table public.customer_article_prices (
  customer_id uuid not null references public.customers(id) on delete cascade,
  article_id  uuid not null references public.articles(id) on delete cascade,
  price_ore   bigint not null check (price_ore >= 0),
  note        text,
  updated_at  timestamptz not null default now(),
  primary key (customer_id, article_id)
);

-- ---------------------------------------------------------------------
-- Offerter
-- ---------------------------------------------------------------------
create table public.quotes (
  id                 uuid primary key default gen_random_uuid(),
  quote_number       text not null unique,
  title              text,
  customer_id        uuid references public.customers(id) on delete restrict,
  contact_id         uuid references public.customer_contacts(id) on delete set null,
  brand_id           uuid references public.vehicle_brands(id) on delete restrict,
  model_id           uuid references public.vehicle_models(id) on delete restrict,
  generation_id      uuid references public.vehicle_generations(id) on delete restrict,
  variant_id         uuid references public.vehicle_variants(id) on delete restrict,
  model_year         integer check (model_year between 1950 and 2100),
  registration_number text,
  vin                text,
  status             text not null default 'draft'
                     check (status in ('draft','sent','accepted','rejected','expired','archived')),
  current_version_id uuid,
  valid_until        date,
  sent_at            timestamptz,
  accepted_at        timestamptz,
  source_type        text not null default 'manual' check (source_type in ('manual','build','standard_quote','quote')),
  source_build_id    uuid,
  source_standard_quote_version_id uuid,
  source_quote_id    uuid references public.quotes(id) on delete set null,
  owner_id           uuid references public.profiles(id) on delete set null,
  is_test_data       boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index quotes_status_idx on public.quotes (status);
create index quotes_customer_idx on public.quotes (customer_id);
create index quotes_model_idx on public.quotes (model_id, generation_id);
create index quotes_created_idx on public.quotes (created_at desc);
create trigger quotes_updated before update on public.quotes
  for each row execute function public.tg_set_updated_at();

create table public.quote_versions (
  id                    uuid primary key default gen_random_uuid(),
  quote_id              uuid not null references public.quotes(id) on delete cascade,
  version_no            integer not null,
  locked                boolean not null default false,
  locked_at             timestamptz,
  price_display         text not null default 'itemized' check (price_display in ('itemized','package')),
  discount_type         text not null default 'none' check (discount_type in ('none','percent','amount')),
  discount_value        numeric(14,2) not null default 0 check (discount_value >= 0),
  package_price_ore     bigint check (package_price_ore >= 0),   -- fast paketpris ex moms (valfritt)
  customer_message      text,
  internal_notes        text,
  payment_terms         text,
  delivery_terms        text,
  other_terms           text,
  valid_until           date,
  -- Ögonblicksbilder (kundsynliga)
  customer_snapshot     jsonb not null default '{}'::jsonb,
  vehicle_snapshot      jsonb not null default '{}'::jsonb,
  company_snapshot      jsonb not null default '{}'::jsonb,
  -- Beräknade totalsummor (försäljning)
  material_total_ore    bigint not null default 0,
  labor_total_ore       bigint not null default 0,
  subtotal_ore          bigint not null default 0,
  discount_ore          bigint not null default 0,
  net_ore               bigint not null default 0,
  vat_ore               bigint not null default 0,
  total_ore             bigint not null default 0,
  labor_minutes         integer not null default 0,
  created_by            uuid references public.profiles(id) on delete set null,
  created_at            timestamptz not null default now(),
  unique (quote_id, version_no)
);
create index quote_versions_quote_idx on public.quote_versions (quote_id);
alter table public.quotes add constraint quotes_current_version_fk
  foreign key (current_version_id) references public.quote_versions(id) on delete set null deferrable initially deferred;

create table public.quote_items (
  id               uuid primary key default gen_random_uuid(),
  version_id       uuid not null references public.quote_versions(id) on delete cascade,
  position         integer not null default 0,
  item_type        text not null check (item_type in ('article','labor','custom','text')),
  article_id       uuid references public.articles(id) on delete set null,
  -- ögonblicksbild
  article_number   text,
  name             text not null,
  description      text,
  image_url        text,
  unit             text not null default 'st',
  quantity         numeric(12,2) not null default 1 check (quantity >= 0),
  unit_price_ore   bigint not null default 0 check (unit_price_ore >= 0),
  discount_percent numeric(5,2) not null default 0 check (discount_percent between 0 and 100),
  vat_rate         numeric(5,2) not null default 25,
  line_total_ore   bigint not null default 0,
  install_minutes  integer not null default 0,   -- beräknad monteringstid (totalt för raden)
  created_at       timestamptz not null default now()
);
create index quote_items_version_idx on public.quote_items (version_id, position);
create index quote_items_article_idx on public.quote_items (article_id);

create table public.quote_item_costs (
  quote_item_id  uuid primary key references public.quote_items(id) on delete cascade,
  unit_cost_ore  bigint not null default 0 check (unit_cost_ore >= 0)
);

-- ---------------------------------------------------------------------
-- Standardofferter
-- ---------------------------------------------------------------------
create table public.standard_quotes (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  brand_id      uuid references public.vehicle_brands(id) on delete restrict,
  model_id      uuid references public.vehicle_models(id) on delete restrict,
  generation_id uuid references public.vehicle_generations(id) on delete restrict,
  archived      boolean not null default false,
  is_test_data  boolean not null default false,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index standard_quotes_model_idx on public.standard_quotes (model_id, generation_id);
create trigger standard_quotes_updated before update on public.standard_quotes
  for each row execute function public.tg_set_updated_at();

create table public.standard_quote_versions (
  id                 uuid primary key default gen_random_uuid(),
  standard_quote_id  uuid not null references public.standard_quotes(id) on delete cascade,
  version_no         integer not null,
  status             text not null default 'draft' check (status in ('draft','published','archived')),
  title              text not null,
  description        text,
  fixed_price_ore    bigint not null default 0 check (fixed_price_ore >= 0),  -- ex moms
  vat_rate           numeric(5,2) not null default 25,
  show_item_prices   boolean not null default false,
  terms              text,
  validity_days      integer not null default 30 check (validity_days between 1 and 365),
  valid_until        date,
  images             text[] not null default '{}',
  vehicle_snapshot   jsonb not null default '{}'::jsonb,
  company_snapshot   jsonb not null default '{}'::jsonb,
  items_total_ore    bigint not null default 0,  -- summa artikelrader (referens)
  labor_minutes      integer not null default 0,
  published_at       timestamptz,
  published_by       uuid references public.profiles(id) on delete set null,
  archived_at        timestamptz,
  created_by         uuid references public.profiles(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (standard_quote_id, version_no)
);
create index sqv_sq_idx on public.standard_quote_versions (standard_quote_id);
create index sqv_status_idx on public.standard_quote_versions (status);
create trigger sqv_updated before update on public.standard_quote_versions
  for each row execute function public.tg_set_updated_at();

create table public.standard_quote_items (
  id               uuid primary key default gen_random_uuid(),
  version_id       uuid not null references public.standard_quote_versions(id) on delete cascade,
  position         integer not null default 0,
  item_type        text not null check (item_type in ('article','labor','custom','text')),
  article_id       uuid references public.articles(id) on delete set null,
  article_number   text,
  name             text not null,
  description      text,
  image_url        text,
  unit             text not null default 'st',
  quantity         numeric(12,2) not null default 1 check (quantity >= 0),
  unit_price_ore   bigint not null default 0 check (unit_price_ore >= 0),
  vat_rate         numeric(5,2) not null default 25,
  line_total_ore   bigint not null default 0,
  install_minutes  integer not null default 0,
  created_at       timestamptz not null default now()
);
create index sqi_version_idx on public.standard_quote_items (version_id, position);
create index sqi_article_idx on public.standard_quote_items (article_id);

create table public.standard_quote_item_costs (
  standard_quote_item_id uuid primary key references public.standard_quote_items(id) on delete cascade,
  unit_cost_ore          bigint not null default 0 check (unit_cost_ore >= 0)
);

-- ---------------------------------------------------------------------
-- Delningslänkar & mottagare
-- ---------------------------------------------------------------------
create table public.quote_share_links (
  id                         uuid primary key default gen_random_uuid(),
  token                      text not null unique check (length(token) >= 40),  -- 256 bitar slump, base64url
  quote_version_id           uuid references public.quote_versions(id) on delete cascade,
  standard_quote_version_id  uuid references public.standard_quote_versions(id) on delete cascade,
  customer_id                uuid references public.customers(id) on delete set null,
  expires_at                 timestamptz,
  revoked_at                 timestamptz,
  revoked_by                 uuid references public.profiles(id) on delete set null,
  view_count                 integer not null default 0,
  last_viewed_at             timestamptz,
  created_by                 uuid references public.profiles(id) on delete set null,
  created_at                 timestamptz not null default now(),
  check ((quote_version_id is null) <> (standard_quote_version_id is null))
);
create index qsl_qv_idx on public.quote_share_links (quote_version_id);
create index qsl_sqv_idx on public.quote_share_links (standard_quote_version_id);

create table public.quote_recipients (
  id                         uuid primary key default gen_random_uuid(),
  standard_quote_version_id  uuid not null references public.standard_quote_versions(id) on delete cascade,
  customer_id                uuid not null references public.customers(id) on delete restrict,
  contact_id                 uuid references public.customer_contacts(id) on delete set null,
  share_link_id              uuid references public.quote_share_links(id) on delete set null,
  derived_quote_id           uuid references public.quotes(id) on delete set null,
  channel                    text not null default 'link' check (channel in ('link','pdf','email','copy')),
  note                       text,
  is_test_data               boolean not null default false,
  sent_by                    uuid references public.profiles(id) on delete set null,
  sent_at                    timestamptz not null default now()
);
create index qr_sqv_idx on public.quote_recipients (standard_quote_version_id);
create index qr_customer_idx on public.quote_recipients (customer_id);

-- ---------------------------------------------------------------------
-- Byggnationer
-- ---------------------------------------------------------------------
create table public.builds (
  id                  uuid primary key default gen_random_uuid(),
  build_number        text not null unique,
  title               text,
  customer_id         uuid references public.customers(id) on delete restrict,
  brand_id            uuid references public.vehicle_brands(id) on delete restrict,
  model_id            uuid references public.vehicle_models(id) on delete restrict,
  generation_id       uuid references public.vehicle_generations(id) on delete restrict,
  variant_id          uuid references public.vehicle_variants(id) on delete restrict,
  model_year          integer check (model_year between 1950 and 2100),
  registration_number text,
  vin                 text,
  status              text not null default 'planned' check (status in ('planned','in_progress','completed','archived')),
  mechanic_id         uuid references public.profiles(id) on delete set null,
  start_date          date,
  end_date            date,
  estimated_minutes   integer not null default 0 check (estimated_minutes >= 0),
  actual_minutes      integer check (actual_minutes >= 0),
  sale_price_ore      bigint not null default 0 check (sale_price_ore >= 0),
  install_notes       text,
  customer_snapshot   jsonb not null default '{}'::jsonb,
  vehicle_snapshot    jsonb not null default '{}'::jsonb,
  source_type         text not null default 'manual' check (source_type in ('manual','build','quote','standard_quote')),
  source_build_id     uuid references public.builds(id) on delete set null,
  source_quote_id     uuid references public.quotes(id) on delete set null,
  source_quote_version_id uuid references public.quote_versions(id) on delete set null,
  source_standard_quote_version_id uuid references public.standard_quote_versions(id) on delete set null,
  completed_at        timestamptz,
  is_test_data        boolean not null default false,
  created_by          uuid references public.profiles(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index builds_status_idx on public.builds (status);
create index builds_model_idx on public.builds (model_id, generation_id);
create index builds_customer_idx on public.builds (customer_id);
create index builds_mechanic_idx on public.builds (mechanic_id);
create trigger builds_updated before update on public.builds
  for each row execute function public.tg_set_updated_at();

alter table public.quotes add constraint quotes_source_build_fk
  foreign key (source_build_id) references public.builds(id) on delete set null;
alter table public.quotes add constraint quotes_source_sqv_fk
  foreign key (source_standard_quote_version_id) references public.standard_quote_versions(id) on delete set null;

create table public.build_items (
  id               uuid primary key default gen_random_uuid(),
  build_id         uuid not null references public.builds(id) on delete cascade,
  kind             text not null check (kind in ('planned','installed')),
  position         integer not null default 0,
  item_type        text not null default 'article' check (item_type in ('article','labor','custom')),
  article_id       uuid references public.articles(id) on delete set null,
  article_number   text,
  name             text not null,
  description      text,
  unit             text not null default 'st',
  quantity         numeric(12,2) not null default 1 check (quantity >= 0),
  unit_price_ore   bigint not null default 0 check (unit_price_ore >= 0),
  vat_rate         numeric(5,2) not null default 25,
  install_minutes  integer not null default 0,
  notes            text,
  created_by       uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now()
);
create index build_items_build_idx on public.build_items (build_id, kind, position);
create index build_items_article_idx on public.build_items (article_id);

create table public.build_item_costs (
  build_item_id uuid primary key references public.build_items(id) on delete cascade,
  unit_cost_ore bigint not null default 0 check (unit_cost_ore >= 0)
);

create table public.build_images (
  id           uuid primary key default gen_random_uuid(),
  build_id     uuid not null references public.builds(id) on delete cascade,
  storage_path text not null,
  category     text not null default 'during' check (category in ('before','during','after','wiring')),
  caption      text,
  uploaded_by  uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index build_images_build_idx on public.build_images (build_id);

create table public.build_documents (
  id           uuid primary key default gen_random_uuid(),
  build_id     uuid not null references public.builds(id) on delete cascade,
  name         text not null,
  storage_path text not null,
  doc_type     text not null default 'other' check (doc_type in ('wiring','instruction','protocol','other')),
  uploaded_by  uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index build_documents_build_idx on public.build_documents (build_id);

-- ---------------------------------------------------------------------
-- Aktivitetslogg
-- ---------------------------------------------------------------------
create table public.activity_logs (
  id           bigint generated always as identity primary key,
  actor_id     uuid references public.profiles(id) on delete set null,
  action       text not null,         -- t.ex. 'quote.sent', 'article.price_changed'
  entity_type  text not null,
  entity_id    uuid,
  summary      text not null,
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_entity_idx on public.activity_logs (entity_type, entity_id);

-- ---------------------------------------------------------------------
-- Integrationsförberedelse (framtida, används ej i v1)
-- ---------------------------------------------------------------------
create table public.integration_connections (
  id          uuid primary key default gen_random_uuid(),
  provider    text not null check (provider in ('fortnox','vehicle_lookup','supplier_feed','outlook','ai','inventory','time_tracking')),
  enabled     boolean not null default false,
  config      jsonb not null default '{}'::jsonb,   -- aldrig hemligheter här
  created_at  timestamptz not null default now()
);
