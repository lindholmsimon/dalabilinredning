"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(_prev: { error?: string } | undefined, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/");
  if (!email || !password) return { error: "Ange e-post och lösenord." };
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
  const { demoAccount, currentDemoRole, DEMO_ROLES } = await import("@/lib/demo");
  if (!DEMO_ROLES.includes(role)) return { error: "Okänd roll" };
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  // Endast den som redan är inloggad med ett demokonto får växla
  if (!currentDemoRole(u.user?.email)) return { error: "Demoläget är inte tillgängligt för ditt konto" };
  const target = demoAccount(role)!;
  await supabase.auth.signOut();
  const { error } = await supabase.auth.signInWithPassword(target);
  if (error) redirect("/login");
  redirect("/");
}
