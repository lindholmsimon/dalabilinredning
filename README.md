# Dalabilinredning – offert- och fordonsplattform

Intern webbapplikation för offerter, låsta standardofferter, fordonsdatabas/kunskapsbank, artikelregister och byggnationer.
Next.js (App Router) · TypeScript · Tailwind · shadcn/ui-mönster · Supabase (Postgres, Auth, Storage, RLS) · PWA.

Se `CLAUDE.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `DATABASE.md` och `IMPLEMENTATION_PLAN.md`.

## Kom igång
```bash
cp .env.example .env.local   # fyll i Supabase-URL och publishable key
npm install
npm run dev
```

## Databas
Migrationer i `supabase/migrations/`, testdata i `supabase/seed.sql` (märkt `is_test_data`, raderas under Inställningar → Testdata).

## Tester
```bash
npm test                     # enhetstester
npm run test:db              # DB-acceptanstester (lokal Postgres, PGHOST/PGPORT)
npm run e2e                  # E2E mot startad app (E2E_ADMIN, E2E_MECHANIC = "epost:lösenord")
```

## Demoläge
Sätt `DEMO_ADMIN`, `DEMO_SELLER` och `DEMO_MECHANIC` (format `epost:lösenord`, som hemliga variabler) så visas
"Demo – visa som" i sidomenyn för den som är inloggad med ett demokonto. Ta bort variablerna före skarp drift.
