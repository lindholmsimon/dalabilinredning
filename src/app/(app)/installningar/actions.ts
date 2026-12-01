"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient as createAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getAccess, can } from "@/lib/access";
import { fail, type ActionResult } from "@/lib/actions";

const s = z.string().trim().optional().nullable().transform((v) => (v ? v : null));
const settingsSchema = z.object({
  company_name: z.string().trim().min(1), org_number: s, vat_number: s, address: s, postal_code: s, city: s, phone: s, email: s, website: s, bankgiro: s, logo_url: s,
  primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Ogiltig färg"), accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Ogiltig färg"),
  quote_intro: s, payment_terms: z.string().trim().min(1), delivery_terms: z.string().trim().min(1), other_terms: s, quote_footer: s,
  quote_validity_days: z.number().int().min(1).max(365), default_vat_rate: z.number().min(0).max(100),
  labor_rate_ore: z.number().int().min(0), labor_cost_ore: z.number().int().min(0).nullable().optional(),
  show_product_images: z.boolean(), show_vehicle_image: z.boolean(),
});
export type SettingsInput = z.input<typeof settingsSchema>;

export async function saveSettings(input: SettingsInput): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { labor_cost_ore, ...row } = parsed.data;
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  const { error } = await supabase.from("company_settings").update({ ...row, ...(labor_cost_ore !== null && labor_cost_ore !== undefined ? { labor_cost_ore } : {}), updated_by: u.user?.id }).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Inställningarna sparade" };
}

export async function saveProfile(input: { full_name: string; phone: string | null }): Promise<ActionResult> {
  if (!input.full_name.trim()) return fail("Namn krävs");
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  const { error } = await supabase.from("profiles").update({ full_name: input.full_name.trim(), phone: input.phone || null }).eq("id", u.user!.id);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Profilen sparad" };
}

export async function changePassword(password: string): Promise<ActionResult> {
  if (password.length < 10) return fail("Lösenordet måste vara minst 10 tecken");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return fail(error.message);
  return { ok: true, message: "Lösenordet är bytt" };
}

export async function updateUserAccess(userId: string, patch: { role_id?: number | null; active?: boolean; can_view_costs?: boolean | null }): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(patch).eq("id", userId);
  if (error) return fail(error);
  revalidatePath("/installningar");
  return { ok: true, message: "Behörighet uppdaterad" };
}

export async function inviteUser(email: string, fullName: string, role: "admin" | "seller" | "mechanic"): Promise<ActionResult> {
  const access = await getAccess();
  if (!can(access, "users.manage")) return fail("Behörighet saknas");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return fail("Inbjudan kräver SUPABASE_SERVICE_ROLE_KEY i servermiljön. Skapa användaren i Supabase (Authentication → Add user) och aktivera den sedan här.");
  if (!/.+@.+\..+/.test(email)) return fail("Ogiltig e-postadress");
  const admin = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false } });
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name: fullName }, redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/login` });
  if (error) return fail(error.message);
  const roleId = { admin: 1, seller: 2, mechanic: 3 }[role];
  await admin.from("profiles").update({ role_id: roleId, active: true, full_name: fullName }).eq("id", data.user.id);
  revalidatePath("/installningar");
  return { ok: true, message: `Inbjudan skickad till ${email}` };
}

export async function saveCategory(input: { id?: string; name: string; parent_id: string | null; sort_order?: number }): Promise<ActionResult> {
  if (!input.name.trim()) return fail("Namn krävs");
  const supabase = await createClient();
  const row = { name: input.name.trim(), parent_id: input.parent_id, sort_order: input.sort_order ?? 100 };
  const { error } = input.id ? await supabase.from("article_categories").update(row).eq("id", input.id) : await supabase.from("article_categories").insert(row);
  if (error) return fail(error);
  revalidatePath("/installningar"); revalidatePath("/artiklar");
  return { ok: true, message: "Kategorin sparad" };
}

export async function setCategoryArchived(id: string, archived: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("article_categories").update({ archived }).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/installningar");
  return { ok: true, message: archived ? "Kategorin arkiverad" : "Kategorin återställd" };
}

export async function deleteTestData(): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_test_data");
  if (error) return fail(error);
  revalidatePath("/", "layout");
  const r = data as Record<string, number>;
  return { ok: true, message: `Testdata raderad: ${r.quotes ?? 0} offerter, ${r.builds ?? 0} byggnationer, ${r.articles ?? 0} artiklar, ${r.customers ?? 0} kunder` };
}
