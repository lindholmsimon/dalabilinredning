"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/actions";

const yearSchema = z.preprocess((v) => (v === "" || v === null || v === undefined ? null : Number(v)), z.number().int().min(1950).max(2100).nullable());

const brandSchema = z.object({ id: z.string().uuid().optional(), name: z.string().trim().min(1, "Namn krävs") });
const modelSchema = z.object({ id: z.string().uuid().optional(), brand_id: z.string().uuid(), name: z.string().trim().min(1, "Namn krävs"), vehicle_type: z.string().trim().optional(), description: z.string().optional(), image_url: z.string().optional() });
const genSchema = z.object({ id: z.string().uuid().optional(), model_id: z.string().uuid(), name: z.string().trim().min(1, "Namn krävs"), year_from: yearSchema, year_to: yearSchema, notes: z.string().optional() });
const variantSchema = z.object({ id: z.string().uuid().optional(), generation_id: z.string().uuid(), name: z.string().trim().min(1, "Namn krävs"), body_type: z.string().trim().optional() });

type Kind = "brand" | "model" | "generation" | "variant";
const TABLE = { brand: "vehicle_brands", model: "vehicle_models", generation: "vehicle_generations", variant: "vehicle_variants" } as const;

export async function saveVehicleNode(kind: Kind, input: Record<string, unknown>): Promise<ActionResult<{ id: string }>> {
  const schema = { brand: brandSchema, model: modelSchema, generation: genSchema, variant: variantSchema }[kind];
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { id, ...rest } = parsed.data as { id?: string } & Record<string, unknown>;
  for (const k of Object.keys(rest)) if (rest[k] === "") rest[k] = null;
  const supabase = await createClient();
  const table = TABLE[kind];
  const q = id ? supabase.from(table).update(rest as never).eq("id", id).select("id").single()
               : supabase.from(table).insert(rest as never).select("id").single();
  const { data, error } = await q;
  if (error) return fail(error);
  revalidatePath("/fordon", "layout");
  return { ok: true, data: { id: (data as { id: string }).id }, message: id ? "Sparat" : "Tillagt" };
}

export async function setVehicleArchived(kind: Kind, id: string, archived: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from(TABLE[kind]).update({ archived } as never).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/fordon", "layout");
  return { ok: true, message: archived ? "Arkiverad" : "Återställd" };
}

const knowledgeSchema = z.object({
  id: z.string().uuid().optional(),
  model_id: z.string().uuid(),
  generation_id: z.string().uuid().nullable().optional(),
  kind: z.enum(["note", "instruction", "issue"]),
  title: z.string().trim().min(1, "Rubrik krävs"),
  body: z.string().optional(),
  solution: z.string().optional(),
});

export async function saveKnowledge(input: z.input<typeof knowledgeSchema>): Promise<ActionResult> {
  const parsed = knowledgeSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  const { id, ...rest } = parsed.data;
  const row = { ...rest, generation_id: rest.generation_id || null, body: rest.body || null, solution: rest.solution || null };
  const { error } = id
    ? await supabase.from("vehicle_knowledge_entries").update(row).eq("id", id)
    : await supabase.from("vehicle_knowledge_entries").insert({ ...row, created_by: u.user?.id });
  if (error) return fail(error);
  revalidatePath(`/fordon/${rest.model_id}`);
  return { ok: true, message: "Sparat i kunskapsbanken" };
}

export async function deleteKnowledge(id: string, modelId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("vehicle_knowledge_entries").delete().eq("id", id);
  if (error) return fail(error);
  revalidatePath(`/fordon/${modelId}`);
  return { ok: true, message: "Borttagen" };
}
