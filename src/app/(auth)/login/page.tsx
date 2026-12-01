import { LoginForm } from "./login-form";

export const metadata = { title: "Logga in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; inaktiv?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-sidebar lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(45,212,191,0.25),transparent_60%)]" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-teal-700 text-lg font-bold">D</div>
            <span className="text-lg font-semibold">Dalabilinredning</span>
          </div>
          <div className="max-w-md">
            <h2 className="text-3xl font-semibold leading-tight">Offerter på under en minut. Kunskap som stannar i verkstaden.</h2>
            <p className="mt-4 text-sidebar-foreground/80">Standardofferter, fordonshistorik och byggnationer – samlat på ett ställe.</p>
          </div>
          <p className="text-xs text-sidebar-muted">© Dalabilinredning</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold tracking-tight">Logga in</h1>
          <p className="mt-1 text-sm text-muted-foreground">Använd ditt arbetskonto.</p>
          {sp.inaktiv && (
            <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
              Ditt konto är inte aktiverat ännu. Be en administratör att tilldela dig en roll.
            </div>
          )}
          <LoginForm next={sp.next ?? "/"} />
        </div>
      </div>
    </div>
  );
}
