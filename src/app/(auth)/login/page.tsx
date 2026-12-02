import { LoginForm } from "./login-form";

export const metadata = { title: "Logga in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; inaktiv?: string; demofel?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo.png" alt="Dala Bilinredning AB" className="mx-auto mb-10 h-20 w-auto dark:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-white.png" alt="Dala Bilinredning AB" className="mx-auto mb-10 hidden h-20 w-auto dark:block" />
        <div className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-semibold tracking-tight">Logga in</h1>
          {sp.inaktiv && (
            <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
              Ditt konto är inte aktiverat ännu. Be en administratör att tilldela dig en roll.
            </div>
          )}
          {sp.demofel && (
            <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-800 dark:text-red-200">
              Kunde inte logga in som demokontot ({sp.demofel === "admin" ? "Admin" : sp.demofel === "seller" ? "Säljare" : "Montör"}). Kontrollera att lösenordet i DEMO_-variabeln i Vercel stämmer med kontots lösenord.
            </div>
          )}
          <LoginForm next={sp.next ?? "/"} />
        </div>
      </div>
    </main>
  );
}
