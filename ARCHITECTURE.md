# ARCHITECTURE – Dalabilinredning

## Översikt
```
Webbläsare (Next.js App Router, React Server Components + klientkomponenter)
   │  Server Actions / Route Handlers  (src/app/**/actions.ts, src/app/api/**)
   │  – använder användarens Supabase-session (cookies) → all åtkomst går genom RLS
   ▼
Supabase
   ├─ Auth (e-post/lösenord, sessions via @supabase/ssr)
   ├─ PostgreSQL
   │    ├─ public-schema: tabeller + RPC-funktioner (affärslogik, transaktioner)
   │    ├─ private-schema: hjälpfunktioner (behörighet, ögonblicksbilder) – ej exponerat i API
   │    └─ RLS på alla tabeller, triggers för låsning och aktivitetslogg
   └─ Storage: `media` (publik: produkt-/fordonsbilder, logotyp), `internal` (privat: byggbilder, dokument)
```

## Lager
| Lager | Plats | Ansvar |
|---|---|---|
| UI-komponenter | `src/components/ui` | shadcn/ui-mönster (Radix + Tailwind + cva). Inga affärsregler. |
| Domänkomponenter | `src/components/*` | Statusbadges, fordonsväljare, offertdokument, offertverktyg. |
| Sidor | `src/app/(app)/**` | Serverkomponenter som hämtar data via Supabase-servern. |
| Mutationer | `src/app/(app)/**/actions.ts` | Server Actions. Validerar indata (zod), anropar RPC/tabeller. |
| Affärslogik (klient) | `src/lib/pricing.ts` | Prisberäkning i ören – identisk med SQL `private.recalc_quote_version`. Används för live-summering. |
| Affärslogik (server/DB) | `supabase/migrations/*_business_functions.sql` | Auktoritativ: sparande, låsning, versioner, delning, byggnationer. |
| Säkerhet | RLS + `private.has_perm()` + `SECURITY DEFINER`-RPC med explicita kontroller | Gränssnittet döljer knappar, men databasen är sista försvarslinjen. |

## Nyckelbeslut
1. **Belopp i ören (bigint)** överallt. Beräkningar i TS använder heltal och samma avrundning som Postgres `round()` (half away from zero).
2. **Inköpspriser i separata tabeller** (`article_costs`, `*_item_costs`) så att RLS kan dölja dem för användare utan `costs.view`. Kolumnrättigheter fungerar inte per användare i Postgres.
3. **Ögonblicksbilder**: offert-/standardoffert-/byggnationsrader kopierar namn, artikelnummer, beskrivning, pris och kostnad. Versioner har `customer_snapshot`, `vehicle_snapshot`, `company_snapshot`.
4. **Låsning i databasen**: triggers förhindrar ändring av skickade offertversioner och publicerade standardofferter – även för privilegierade anrop. Ändringar ⇒ ny version.
5. **Delning**: `quote_share_links.token` = 256 bitar slump (base64url). Endast `get_shared_document(token)` är körbar för `anon` och returnerar ett kunddokument utan interna fält. Länken pekar på en specifik version. Återkallning sätter `revoked_at`.
   Token lagras i klartext (endast läsbar för interna användare via RLS) så att "Kopiera länk" fungerar i efterhand.
6. **Samma dokument för PDF och webb**: både `/dela/[token]` och PDF-routes bygger på JSON från `private.quote_document()` / `private.standard_document()`.
7. **Registrering**: nya auth-användare blir inaktiva utan roll tills en administratör aktiverar dem (första användaren blir admin).
8. **Arkivering i stället för radering**: artiklar med historik kan inte raderas (trigger), fordon har `on delete restrict`, byggnationer kan aldrig raderas.

## Integrationer (förberett, ej implementerat)
- `external_ref`-kolumner på `articles` och `customers` för Fortnox/leverantörs-id.
- `integration_connections`-tabell (provider, enabled, config) – hemligheter lagras aldrig här utan i servermiljö.
- Fordonsuppslag via regnr: `registration_number` normaliseras redan; en framtida `lookupVehicle(reg)`-adapter i `src/lib/integrations/` kan förifylla fordonsval.
- Tidrapportering: `builds.actual_minutes` + `build_items.install_minutes` är grunden.
- AI-offertförslag: `vehicle_article_stats` och `vehicle_article_combinations` är färdiga datakällor.

## Mappar
```
src/app/(auth)/login         Inloggning
src/app/(app)/...            Skyddade sidor (sidomeny)
src/app/dela/[token]         Publik offertvy (ingen inloggning)
src/app/api/...              PDF-generering
src/lib/supabase             Klienter (server, browser, middleware)
supabase/migrations          SQL-migrationer (källa till sanning för schema)
supabase/seed.sql            Testdata (is_test_data = true)
supabase/tests               Lokal testkörning + acceptanstester
```
