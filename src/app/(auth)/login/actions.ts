"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(_prev: { error?: string } | undefined, formData: FormData) {
  const raw = String(formData.get("email") ?? "").trim().toLowerCase();
  // Användarnamn utan @ (t.ex. "demo") kompletteras till demokontots domän
  const email = raw && !raw.includes("@") ? `${raw}@demo.dalabilinredning.se` : raw;
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/");
  if (!email || !password) return { error: "Ange e-post (eller användarnamn) och lösenord." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Fel e-post eller lösenord." };
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function switchDemoRole(role: "admin" | "seller" | "mechanic"): Promise<{ error?: string }> {
  const { demoAccount, currentDemoRole, missingDemoVars, DEMO_ROLES } = await import("@/lib/demo");
  if (!DEMO_ROLES.includes(role)) return { error: "Okänd roll" };
  const missing = missingDemoVars();
  if (missing.length) return { error: `Demoläget är inte aktiverat på servern – saknar eller fel format på ${missing.join(", ")}` };
  const supabase = await createClient();
  // Hämta inloggad e-post: först från sessionen (JWT), annars från Auth-servern
  const { data: claims } = await supabase.auth.getClaims();
  let email = (claims?.claims?.email as string | undefined) ?? null;
  if (!email) { const { data: u } = await supabase.auth.getUser(); email = u.user?.email ?? null; }
  if (!email) return { error: "Sessionen har gått ut – logga in igen" };
  // Endast den som redan är inloggad med ett demokonto får växla
  if (!currentDemoRole(email)) {
    console.error("[demo] växling nekad för", email, "– demokonton:", DEMO_ROLES.map((r) => demoAccount(r)?.email));
    return { error: `Demoläget är inte tillgängligt för ${email}. Kontrollera att e-postadresserna i DEMO_-variablerna stämmer.` };
  }
  const target = demoAccount(role)!;
  await supabase.auth.signOut();
  const { error } = await supabase.auth.signInWithPassword(target);
  if (error) {
    console.error("[demo] inloggning misslyckades för", target.email, error.message);
    redirect(`/login?demofel=${encodeURIComponent(role)}`);
  }
  redirect("/");
}
