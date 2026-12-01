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
  vat_rate: z.number().min(0).max(100).optional(),
  install_minutes: z.number().int().min(0).optional(),
  unit_cost_ore: z.number().int().min(0).nullable().optional(),
  source_item_id: z.string().uuid().nullable().optional(),
});
const sqSchema = z.object({
  standard_quote_id: z.string().uuid().nullable().optional(),
  version_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1, "Namn krävs"),
  brand_id: z.string().uuid().nullable().optional(),
  model_id: z.string().uuid().nullable().optional(),
  generation_id: z.string().uuid().nullable().optional(),
  title: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  fixed_price_ore: z.number().int().min(0),
  vat_rate: z.number().min(0).max(100),
  show_item_prices: z.boolean(),
  terms: z.string().nullable().optional(),
  validity_days: z.number().int().min(1).max(365),
  images: z.array(z.string()).optional(),
  items: z.array(itemSchema).min(1, "Lägg till minst en artikel"),
});
export type StandardQuotePayload = z.input<typeof sqSchema>;

export async function saveStandardQuote(input: StandardQuotePayload): Promise<ActionResult<{ standard_quote_id: string; version_id: string }>> {
  const parsed = sqSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_standard_quote", { p: parsed.data as never });
  if (error) return fail(error);
  revalidatePath("/standardofferter");
  const d = data as { standard_quote_id: string; version_id: string };
  revalidatePath(`/standardofferter/${d.standard_quote_id}`);
  return { ok: true, data: d, message: "Utkastet sparat" };
}

export async function publishVersion(versionId: string, sqId: string, archivePrevious: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("publish_standard_quote_version", { p_version_id: versionId, p_archive_previous: archivePrevious });
  if (error) return fail(error);
  revalidatePath(`/standardofferter/${sqId}`); revalidatePath("/standardofferter");
  return { ok: true, message: "Versionen är publicerad och låst" };
}

export async function archiveVersion(versionId: string, sqId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("archive_standard_quote_version", { p_version_id: versionId });
  if (error) return fail(error);
  revalidatePath(`/standardofferter/${sqId}`); revalidatePath("/standardofferter");
  return { ok: true, message: "Versionen arkiverad. Redan delade länkar fortsätter att fungera." };
}

export async function newVersion(sqId: string, fromVersionId: string | null, refreshPrices: boolean): Promise<ActionResult<{ version_id: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("new_standard_quote_version", { p_standard_quote_id: sqId, p_from_version_id: fromVersionId ?? undefined, p_refresh_prices: refreshPrices });
  if (error) return fail(error);
  revalidatePath(`/standardofferter/${sqId}`);
  return { ok: true, data: { version_id: data as string }, message: "Nytt utkast skapat" };
}

export async function duplicateStandardQuote(sqId: string): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duplicate_standard_quote", { p_standard_quote_id: sqId });
  if (error) return fail(error);
  revalidatePath("/standardofferter");
  return { ok: true, data: { id: data as string }, message: "Standardofferten duplicerad" };
}

export async function setStandardQuoteArchived(sqId: string, archived: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("standard_quotes").update({ archived }).eq("id", sqId);
  if (error) return fail(error);
  revalidatePath("/standardofferter"); revalidatePath(`/standardofferter/${sqId}`);
  return { ok: true, message: archived ? "Standardofferten arkiverad" : "Standardofferten återställd" };
}

export async function shareStandardQuote(versionId: string, sqId: string, customerIds: string[], expiresInDays: number | null, note: string | null): Promise<ActionResult<{ customer_id: string; customer_name: string; token: string }[]>> {
  if (!customerIds.length) return fail("Välj minst en mottagare");
  const supabase = await createClient();
  const expires = expiresInDays ? new Date(Date.now() + expiresInDays * 86400000).toISOString() : undefined;
  const { data, error } = await supabase.rpc("share_standard_quote", { p_version_id: versionId, p_customer_ids: customerIds, p_expires_at: expires, p_note: note ?? undefined });
  if (error) return fail(error);
  revalidatePath(`/standardofferter/${sqId}`);
  return { ok: true, data: data as { customer_id: string; customer_name: string; token: string }[], message: `Delad med ${customerIds.length} mottagare` };
}

export async function createCustomerCopy(versionId: string, customerId: string, contactId: string | null): Promise<ActionResult<{ quote_id: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_quote_from_standard", { p_version_id: versionId, p_customer_id: customerId, p_contact_id: contactId ?? undefined });
  if (error) return fail(error);
  revalidatePath("/offerter");
  return { ok: true, data: data as { quote_id: string }, message: "Kundspecifik offert skapad" };
}
