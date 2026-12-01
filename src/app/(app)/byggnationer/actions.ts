"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/actions";

const uuidN = z.string().uuid().nullable().optional();
const itemSchema = z.object({
  item_type: z.enum(["article", "labor", "custom"]),
  article_id: uuidN, article_number: z.string().nullable().optional(),
  name: z.string().trim().min(1, "Varje rad måste ha en benämning"), description: z.string().nullable().optional(),
  unit: z.string().optional(), quantity: z.number().min(0), unit_price_ore: z.number().int().min(0),
  vat_rate: z.number().optional(), install_minutes: z.number().int().min(0).optional(),
  unit_cost_ore: z.number().int().min(0).nullable().optional(), notes: z.string().nullable().optional(), source_item_id: uuidN,
});
const buildSchema = z.object({
  title: z.string().nullable().optional(), customer_id: uuidN, brand_id: uuidN, model_id: uuidN, generation_id: uuidN, variant_id: uuidN,
  model_year: z.number().int().min(1950).max(2100).nullable().optional(), registration_number: z.string().nullable().optional(), vin: z.string().nullable().optional(),
  mechanic_id: uuidN, start_date: z.string().nullable().optional(), end_date: z.string().nullable().optional(),
  estimated_minutes: z.number().int().min(0).nullable().optional(), sale_price_ore: z.number().int().min(0).nullable().optional(),
  install_notes: z.string().nullable().optional(), items: z.array(itemSchema).optional(),
});
export type BuildPayload = z.input<typeof buildSchema>;
export type BuildItemPayload = z.input<typeof itemSchema>;

export async function createBuild(input: BuildPayload): Promise<ActionResult<{ build_id: string }>> {
  const parsed = buildSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_build", { p: parsed.data as never });
  if (error) return fail(error);
  revalidatePath("/byggnationer");
  return { ok: true, data: data as { build_id: string }, message: "Byggnation skapad" };
}

export async function updateBuild(id: string, input: BuildPayload): Promise<ActionResult> {
  const parsed = buildSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_build", { p_build_id: id, p: parsed.data as never });
  if (error) return fail(error);
  revalidatePath(`/byggnationer/${id}`);
  return { ok: true, message: "Byggnationen sparad" };
}

export async function updateBuildWork(id: string, input: { actual_minutes: number | null; install_notes: string | null; start_date: string | null; end_date: string | null }): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("builds").update(input).eq("id", id);
  if (error) return fail(error);
  revalidatePath(`/byggnationer/${id}`);
  return { ok: true, message: "Arbetsuppgifter sparade" };
}

export async function createBuildFrom(kind: "build" | "standard", sourceId: string, customerId: string | null): Promise<ActionResult<{ build_id: string }>> {
  const supabase = await createClient();
  const { data, error } = kind === "build"
    ? await supabase.rpc("create_build_from_build", { p_build_id: sourceId, p_customer_id: customerId ?? undefined })
    : await supabase.rpc("create_build_from_standard", { p_version_id: sourceId, p_customer_id: customerId ?? undefined });
  if (error) return fail(error);
  revalidatePath("/byggnationer");
  return { ok: true, data: data as { build_id: string }, message: "Byggnation skapad" };
}

export async function saveBuildItems(id: string, kind: "planned" | "installed", items: BuildItemPayload[]): Promise<ActionResult> {
  const parsed = z.array(itemSchema).safeParse(items);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_build_items", { p_build_id: id, p_kind: kind, p_items: parsed.data as never });
  if (error) return fail(error);
  revalidatePath(`/byggnationer/${id}`);
  return { ok: true, message: kind === "planned" ? "Planerade artiklar sparade" : "Monterade artiklar sparade" };
}

export async function setBuildStatus(id: string, status: "planned" | "in_progress" | "completed" | "archived"): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_build_status", { p_build_id: id, p_status: status });
  if (error) return fail(error);
  revalidatePath(`/byggnationer/${id}`); revalidatePath("/byggnationer");
  const msg = { planned: "Status: planerad", in_progress: "Byggnationen är startad", completed: "Byggnationen är färdig – monterade artiklar finns nu i fordonshistoriken", archived: "Byggnationen arkiverad" }[status];
  return { ok: true, message: msg };
}

export async function addBuildImage(buildId: string, path: string, category: "before" | "during" | "after" | "wiring", caption: string | null): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  const { error } = await supabase.from("build_images").insert({ build_id: buildId, storage_path: path, category, caption, uploaded_by: u.user?.id });
  if (error) { await supabase.storage.from("internal").remove([path]); return fail(error); }
  revalidatePath(`/byggnationer/${buildId}`);
  return { ok: true };
}

export async function updateImageCaption(id: string, buildId: string, caption: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("build_images").update({ caption: caption || null }).eq("id", id);
  if (error) return fail(error);
  revalidatePath(`/byggnationer/${buildId}`);
  return { ok: true, message: "Bildtext sparad" };
}

export async function deleteBuildFile(table: "build_images" | "build_documents", id: string, buildId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: row } = await supabase.from(table).select("storage_path").eq("id", id).single();
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) return fail(error);
  if (row?.storage_path) await supabase.storage.from("internal").remove([row.storage_path]);
  revalidatePath(`/byggnationer/${buildId}`);
  return { ok: true, message: "Borttagen" };
}

export async function addBuildDocument(buildId: string, path: string, name: string, docType: "wiring" | "instruction" | "protocol" | "other"): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  const { error } = await supabase.from("build_documents").insert({ build_id: buildId, storage_path: path, name, doc_type: docType, uploaded_by: u.user?.id });
  if (error) { await supabase.storage.from("internal").remove([path]); return fail(error); }
  revalidatePath(`/byggnationer/${buildId}`);
  return { ok: true, message: "Dokument tillagt" };
}

export async function signedUrl(path: string): Promise<ActionResult<{ url: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("internal").createSignedUrl(path, 300);
  if (error || !data) return fail("Kunde inte öppna filen");
  return { ok: true, data: { url: data.signedUrl } };
}
