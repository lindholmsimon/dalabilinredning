# IMPLEMENTATION PLAN

Status uppdateras löpande. ✅ klart · 🟡 pågår/delvis · ⬜ ej påbörjat

| Steg | Innehåll | Status | Verifiering |
|---|---|---|---|
| 1 | Grundstruktur, design, navigering (Next.js, Tailwind, shadcn-mönster, sidomeny, ljust/mörkt, ⌘K, PWA) | ✅ | Bygger, manuell kontroll i webbläsare |
| 2 | Databas, auth, behörigheter (migrationer 1–4, RLS, roller, aktivitetslogg) | ✅ | `supabase/tests/test_acceptance.sql` + API-test per roll |
| 3 | Fordonsdatabas (hierarki, admin-CRUD, modellsida/kunskapsbank) | ✅ | E2E |
| 4 | Artikelregister (CRUD, kategorier, kompatibilitet, TB/marginal, sök/filter, duplicera, import/export CSV+Excel) | ✅ | E2E + enhetstester pricing |
| 5 | Offertverktyg (3 kolumner, fordonskontext, tillfälliga artiklar, summering) | ✅ | E2E: offert < 60 s |
| 6 | Standardofferter (versioner, publicering, låsning, delning, mottagare) | ✅ | DB-tester + E2E |
| 7 | Byggnationer (skapa på 4 sätt, planerat/monterat, bilder, status, historik) | ✅ | DB-tester + E2E |
| 8 | Kunder & leverantörer | ✅ | E2E |
| 9 | PDF + delningslänkar | ✅ | E2E: anonym vy utan interna data |
| 10 | Dashboard | ✅ | E2E |
| 11 | Säkerhet, testning, optimering | ✅ | Supabase-advisors granskade, 7 vitest, DB-acceptanstester, 21 E2E-kontroller |

## Kända begränsningar / nästa steg
- Inbjudan av nya användare från appen kräver `SUPABASE_SERVICE_ROLE_KEY` i servermiljön. Utan den: användaren registrerar sig och en admin aktiverar kontot.
- E-postutskick av offerter (Outlook) är förberett men ej byggt – delning sker via länk/PDF.
- Integrationer enligt ARCHITECTURE.md är ej implementerade (avsiktligt).

## Testresultat (2026-12-01)
- `npm test` – 7/7 (prisberäkning identisk med SQL, svenska format)
- `supabase/tests/run_local.sh` – alla DB-acceptanstester godkända (RLS per roll, låsning, delning, ögonblicksbilder, testdataradering)
- `npm run e2e` – 21/21 mot produktionsbygge + Supabase: offert med egen artikel på ~5 s, standardoffert delad med 2 återförsäljare på < 1 s, publik länk utan interna fält (även mobil), PDF, montörsbehörighet
