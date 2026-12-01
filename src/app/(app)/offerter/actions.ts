"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/actions";

const itemSchema = z.object({
  item_type: z.enum(["article", "labor", "custom", "text"]),
  article_id: z.string().uuid().nullable().optional(),
  article_number: z.string().nullable().optional(),
  name: z.string().trim().min(1, "Varje rad måste ha en benämning"),
  description: z.string().nullable().optional(),
  image_url: z.string().nullable().optional(),
  unit: z.string().optional(),
  quantity: z.number().min(0),
  unit_price_ore: z.number().int().min(0),
  discount_percent: z.number().min(0).max(100).optional(),
  vat_rate: z.number().min(0).max(100).optional(),
  install_minutes: z.number().int().min(0).optional(),
  unit_cost_ore: z.number().int().min(0).nullable().optional(),
  source_item_id: z.string().uuid().nullable().optional(),
  save_to_register: z.boolean().optional(),
  register_article_number: z.string().optional(),
  category_id: z.string().uuid().nullable().optional(),
});

const quoteSchema = z.object({
  quote_id: z.string().uuid().nullable().optional(),
  title: z.string().nullable().optional(),
  customer_id: z.string().uuid().nullable().optional(),
  contact_id: z.string().uuid().nullable().optional(),
  brand_id: z.string().uuid().nullable().optional(),
  model_id: z.string().uuid().nullable().optional(),
  generation_id: z.string().uuid().nullable().optional(),
  variant_id: z.string().uuid().nullable().optional(),
  model_year: z.number().int().min(1950).max(2100).nullable().optional(),
  registration_number: z.string().nullable().optional(),
  vin: z.string().nullable().optional(),
  price_display: z.enum(["itemized", "package"]),
  discount_type: z.enum(["none", "percent", "amount"]),
  discount_value: z.number().min(0),
  package_price_ore: z.number().int().min(0).nullable().optional(),
  customer_message: z.string().nullable().optional(),
  internal_notes: z.string().nullable().optional(),
  payment_terms: z.string().nullable().optional(),
  delivery_terms: z.string().nullable().optional(),
  other_terms: z.string().nullable().optional(),
  valid_until: z.string().nullable().optional(),
  items: z.array(itemSchema).min(1, "Lägg till minst en rad"),
});
export type QuotePayload = z.input<typeof quoteSchema>;

export async function saveQuote(input: QuotePayload, opts?: { send?: boolean }): Promise<ActionResult<{ quote_id: string; version_id: string; quote_number: string }>> {
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createClient();
  const p = parsed.data;

  // Tillfälliga artiklar som ska sparas i artikelregistret
  const items = [];
  for (const it of p.items) {
    if (it.item_type === "custom" && it.save_to_register) {
      const number = (it.register_article_number || "").trim() || `EGEN-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
      const { data: u } = await supabase.auth.getUser();
      const { data: art, error } = await supabase.from("articles").insert({
        article_number: number, name: it.name, description: it.description ?? null, sale_price_ore: it.unit_price_ore,
        vat_rate: it.vat_rate ?? 25, unit: it.unit || "st", est_install_minutes: it.quantity > 0 ? Math.round((it.install_minutes ?? 0) / it.quantity) : 0,
        category_id: it.category_id ?? null, is_universal: true, created_by: u.user?.id,
      }).select("id").single();
      if (error) return fail(error.code === "23505" ? `Artikelnumret ${number} finns redan` : error);
      await supabase.from("article_costs").insert({ article_id: art.id, purchase_price_ore: it.unit_cost_ore ?? 0, updated_by: u.user?.id });
      items.push({ ...it, item_type: "article" as const, article_id: art.id, article_number: number, save_to_register: undefined });
    } else items.push(it);
  }

  const { data, error } = await supabase.rpc("save_quote", { p: { ...p, items } as never });
  if (error) return fail(error);
  const res = data as { quote_id: string; version_id: string; quote_number: string };
  if (opts?.send) {
    const { error: e2 } = await supabase.rpc("send_quote", { p_quote_id: res.quote_id });
    if (e2) return fail(e2);
  }
  revalidatePath("/offerter");
  revalidatePath(`/offerter/${res.quote_id}`);
  return { ok: true, data: res, message: opts?.send ? `Offert ${res.quote_number} låst och markerad som skickad` : `Offert ${res.quote_number} sparad` };
}

export async function sendQuote(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_quote", { p_quote_id: id });
  if (error) return fail(error);
  revalidatePath(`/offerter/${id}`); revalidatePath("/offerter");
  return { ok: true, message: "Offerten är låst och markerad som skickad" };
}

export async function setQuoteStatus(id: string, status: "accepted" | "rejected" | "expired" | "archived" | "restore"): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_quote_status", { p_quote_id: id, p_status: status });
  if (error) return fail(error);
  revalidatePath(`/offerter/${id}`); revalidatePath("/offerter");
  const msg = { accepted: "Offerten markerad som accepterad", rejected: "Offerten markerad som nekad", expired: "Offerten markerad som utgången", archived: "Offerten arkiverad", restore: "Offerten återställd" }[status];
  return { ok: true, message: msg };
}

export async function newQuoteVersion(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("new_quote_version", { p_quote_id: id });
  if (error) return fail(error);
  revalidatePath(`/offerter/${id}`);
  return { ok: true, message: "Ny version skapad" };
}

export async function duplicateQuote(id: string): Promise<ActionResult<{ quote_id: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duplicate_quote", { p_quote_id: id });
  if (error) return fail(error);
  revalidatePath("/offerter");
  return { ok: true, data: data as { quote_id: string }, message: "Offerten duplicerad" };
}

export async function createQuoteFromBuild(buildId: string, mode: "historical" | "current"): Promise<ActionResult<{ quote_id: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_quote_from_build", { p_build_id: buildId, p_price_mode: mode });
  if (error) return fail(error);
  revalidatePath("/offerter");
  return { ok: true, data: data as { quote_id: string }, message: "Offert skapad från byggnation" };
}

export async function createShareLink(id: string, expiresInDays?: number | null): Promise<ActionResult<{ token: string }>> {
  const supabase = await createClient();
  const expires = expiresInDays ? new Date(Date.now() + expiresInDays * 86400000).toISOString() : undefined;
  const { data, error } = await supabase.rpc("create_quote_share_link", { p_quote_id: id, p_expires_at: expires });
  if (error) return fail(error);
  revalidatePath(`/offerter/${id}`);
  return { ok: true, data: data as { token: string }, message: "Delningslänk skapad" };
}

export async function revokeShareLink(linkId: string, path: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_share_link", { p_link_id: linkId });
  if (error) return fail(error);
  revalidatePath(path);
  return { ok: true, message: "Länken är återkallad" };
}

export async function createBuildFromQuote(id: string): Promise<ActionResult<{ build_id: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_build_from_quote", { p_quote_id: id });
  if (error) return fail(error);
  revalidatePath("/byggnationer");
  return { ok: true, data: data as { build_id: string }, message: "Byggnation skapad" };
}
