# DATABASE – Dalabilinredning

Supabase-projekt: `dalabilinredning` (ref `aotblbxelhulhbkjnbhz`, eu-north-1).
Migrationer i `supabase/migrations` är källan till sanning. Testdata i `supabase/seed.sql`.

## Konventioner
- Belopp: `*_ore bigint` (1 kr = 100 öre). Antal: `numeric(12,2)`. Tid: minuter (`integer`). Moms: `numeric(5,2)` procent.
- `is_test_data boolean` på rot-entiteter → raderas av `public.delete_test_data()`.
- `archived boolean` i stället för radering. `created_at/updated_at` med trigger.
- Alla tabeller har RLS. `anon` har inga tabellrättigheter.

## Tabeller
| Område | Tabell | Kommentar |
|---|---|---|
| Behörighet | `roles` (admin, seller, mechanic), `permissions`, `role_permissions`, `profiles` | `profiles.can_view_costs` = individuell override för kostnadsbehörighet |
| Inställningar | `company_settings` (1 rad), `document_counters`, `integration_connections` | Villkor, färger, timpris, intern timkostnad |
| Fordon | `vehicle_brands` → `vehicle_models` → `vehicle_generations` → `vehicle_variants` | Årsmodell lagras på offert/byggnation, intervall på generation. Karosstyp = `vehicle_variants.body_type` |
| Kunskapsbank | `vehicle_knowledge_entries` | kind: note / instruction / issue (+ solution) |
| Artiklar | `article_categories` (parent_id = underkategori), `articles`, `article_costs`, `article_documents`, `article_vehicle_compatibility` | Kompatibilitet: confirmed / incompatible / unknown. Historik ≠ kompatibilitet |
| Kunder | `customers` (private/company/dealer), `customer_contacts`, `customer_article_prices` | |
| Leverantörer | `suppliers` | Kopplade artiklar via `articles.supplier_id` |
| Offerter | `quotes` → `quote_versions` → `quote_items` (+ `quote_item_costs`) | `quotes.current_version_id`. Låst version = oföränderlig |
| Standardofferter | `standard_quotes` → `standard_quote_versions` → `standard_quote_items` (+ `standard_quote_item_costs`) | status draft/published/archived |
| Delning | `quote_share_links`, `quote_recipients` | Länk → exakt en version. Mottagarhistorik per version |
| Byggnationer | `builds` → `build_items` (kind planned/installed, + `build_item_costs`), `build_images`, `build_documents` | |
| Logg | `activity_logs` | `sensitive = true` för kostnadsändringar (syns endast med kostnadsbehörighet) |

## Vyer
- `vehicle_installed_items` (security_invoker) – faktiskt monterade rader i färdiga/arkiverade byggnationer = modellhistorik.

## RPC-funktioner (public, anropas via supabase.rpc)
| Funktion | Behörighet | Beskrivning |
|---|---|---|
| `my_access()` | inloggad | Roll, behörigheter, kostnadsbehörighet |
| `save_quote(p)` | quotes.manage | Skapa/spara utkast. Skickad version ⇒ ny version automatiskt |
| `send_quote(id)` | quotes.manage | Låser version (ögonblicksbild), status Skickad |
| `set_quote_status(id, status)` | quotes.manage | accepted/rejected/expired/archived/restore |
| `new_quote_version(id)`, `duplicate_quote(id)` | quotes.manage | |
| `create_quote_from_build(build, 'historical'|'current', customer?)` | quotes.manage | |
| `create_quote_from_standard(version, customer, contact?)` | quotes.manage | Kundkopia med fast paketpris (15-sekundersflödet) |
| `create_quote_share_link(quote, expires?)` | quotes.manage | Returnerar token |
| `save_standard_quote(p)` | standard_quotes.edit | Endast utkast |
| `publish_standard_quote_version(id, archive_previous)` | standard_quotes.publish | Låser |
| `new_standard_quote_version(sq, from?, refresh_prices)` / `duplicate_standard_quote` / `archive_standard_quote_version` | edit / publish | |
| `share_standard_quote(version, customer_ids[], expires?, note?)` | quotes.manage eller standard_quotes.edit | En unik länk + mottagarrad per kund |
| `revoke_share_link(id)` | – " – | |
| `get_shared_document(token)` | **anon** | Enda publika ingången. Endast kundsynliga fält |
| `get_quote_document(version)` / `get_standard_quote_document(version, customer?)` | view | Samma JSON som publik vy (PDF/förhandsgranskning) |
| `create_build(p)`, `update_build(id,p)`, `create_build_from_quote/build/standard` | builds.manage | |
| `save_build_items(build, kind, items)` | builds.manage, montör för `installed` på tilldelad | |
| `set_build_status(build, status)` | builds.manage / tilldelad montör | Färdig ⇒ planerade kopieras till monterade om inga avvikelser registrerats |
| `vehicle_article_stats(model, gen?, year?)`, `vehicle_article_combinations(model, gen?)`, `dashboard_stats()` | invoker (RLS) | |
| `delete_test_data()` | testdata.manage | |

## Säkerhetsmodell
- `private.has_perm(key)`, `private.can_view_costs()`, `private.is_active()` – SECURITY DEFINER, används i policies.
- Supabase-advisorn varnar för att SECURITY DEFINER-RPC:er är körbara: detta är avsiktligt – varje funktion börjar med `private.require_perm(...)`.
- Triggers (`tg_*_immutable`, `tg_build_guard`, `guard_profile_update`) körs som invoker så att `current_user` speglar anroparen.

## Lokala tester
```bash
# kräver lokal Postgres (PGHOST/PGPORT)
supabase/tests/run_local.sh
```
Skriptet skapar en minimal Supabase-shim (auth.uid(), roller, storage), kör alla migrationer, seed och `test_acceptance.sql`.

## Senare migrationer
- `…05_settings_cost_privacy` – intern timkostnad endast via `get_labor_cost()` för kostnadsbehöriga.
- `…06_media_read_policy` – läspolicy på `media` så att filer kan skrivas över.
- `…07_draft_uses_live_company` – utkast visar aktuella företagsuppgifter/logotyp; låsta versioner behåller ögonblicksbilden.
