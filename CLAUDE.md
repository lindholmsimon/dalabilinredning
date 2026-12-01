# CLAUDE.md – Dalabilinredning

Intern SaaS för offerter, standardofferter, fordonskunskap och byggnationer. **All användartext på svenska.**

## Läs först
- `REQUIREMENTS.md` – krav och acceptanskriterier
- `ARCHITECTURE.md` – lager och nyckelbeslut
- `DATABASE.md` – tabeller, RPC, säkerhetsmodell
- `IMPLEMENTATION_PLAN.md` – status (uppdatera när något blir klart)

## Kommandon
```bash
npm run dev          # utvecklingsserver
npm run build        # produktionsbygge (måste passera)
npm run lint
npm test             # vitest (pricing m.m.)
supabase/tests/run_local.sh   # DB-acceptanstester mot lokal Postgres (PGHOST/PGPORT)
```

## Regler
- Belopp alltid i **ören** (heltal). Formatera med `formatSEK()` från `src/lib/format.ts`. Använd aldrig flyttal för pengar i lagring.
- Prisregler finns på två ställen som måste hållas identiska: `src/lib/pricing.ts` och SQL `private.recalc_quote_version`/`private.line_total`.
- Inköpspriser, marginaler och interna anteckningar får **aldrig** nå kunddokument. Kunddata byggs endast av `private.quote_document`/`private.standard_document`.
- Behörighet kontrolleras i databasen (RLS/RPC). UI får dölja knappar men ska inte vara enda skyddet.
- Skickade offertversioner och publicerade standardofferter är låsta – skapa ny version i stället.
- Radera inte entiteter med historik – arkivera.
- Schemaändringar: ny fil i `supabase/migrations/` (tidsstämpel), testa med `run_local.sh`, applicera sedan på Supabase.
- Testdata märks `is_test_data = true`. Hitta aldrig på verifierad kompatibilitet.
- Version: höj `version` i `package.json` vid varje release (visas i sidomenyn tillsammans med commit från Vercel).
- UI: shadcn/ui-mönster i `src/components/ui`, Lucide-ikoner, `sv-SE`-format.
