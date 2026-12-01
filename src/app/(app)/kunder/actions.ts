"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/actions";

const s = z.string().trim().optional().nullable().transform((v) => (v ? v : null));
const customerSchema = z.object({
  id: z.string().uuid().optional(),
  customer_type: z.enum(["private", "company", "dealer"]),
  name: z.string().trim().min(1, "Namn krävs"),
  org_number: s, email: s.refine((v) => !v || /.+@.+\..+/.test(v), "Ogiltig e-postadress"), phone: s, address: s, postal_code: s, city: s,
  default_discount_percent: z.number().min(0).max(100),
  internal_notes: s,
  archived: z.boolean().optional(),
});
export type CustomerInput = z.input<typeof customerSchema>;

export async function saveCustomer(input: CustomerInput): Promise<ActionResult<{ id: string }>> {
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { id, ...row } = parsed.data;
  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("customers").update(row).eq("id", id).select("id").single()
    : await supabase.from("customers").insert(row).select("id").single();
  if (error) return fail(error);
  revalidatePath("/kunder"); revalidatePath(`/kunder/${data.id}`);
  return { ok: true, data: { id: data.id }, message: id ? "Kunden sparad" : "Kunden skapad" };
}

const contactSchema = z.object({ id: z.string().uuid().optional(), customer_id: z.string().uuid(), name: z.string().trim().min(1, "Namn krävs"), title: s, email: s, phone: s, is_primary: z.boolean() });
export async function saveContact(input: z.input<typeof contactSchema>): Promise<ActionResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { id, ...row } = parsed.data;
  const supabase = await createClient();
  if (row.is_primary) await supabase.from("customer_contacts").update({ is_primary: false }).eq("customer_id", row.customer_id);
  const { error } = id ? await supabase.from("customer_contacts").update(row).eq("id", id) : await supabase.from("customer_contacts").insert(row);
  if (error) return fail(error);
  revalidatePath(`/kunder/${row.customer_id}`);
  return { ok: true, message: "Kontaktperson sparad" };
}
export async function deleteContact(id: string, customerId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("customer_contacts").delete().eq("id", id);
  if (error) return fail(error);
  revalidatePath(`/kunder/${customerId}`);
  return { ok: true, message: "Kontaktperson borttagen" };
}

export async function saveCustomerPrice(customerId: string, articleId: string, priceOre: number | null, note: string | null): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = priceOre === null
    ? await supabase.from("customer_article_prices").delete().eq("customer_id", customerId).eq("article_id", articleId)
    : await supabase.from("customer_article_prices").upsert({ customer_id: customerId, article_id: articleId, price_ore: priceOre, note, updated_at: new Date().toISOString() });
  if (error) return fail(error);
  revalidatePath(`/kunder/${customerId}`);
  return { ok: true, message: priceOre === null ? "Kundpris borttaget" : "Kundpris sparat" };
}

const supplierSchema = z.object({ id: z.string().uuid().optional(), name: z.string().trim().min(1, "Namn krävs"), contact_person: s, email: s, phone: s, website: s, customer_number: s, address: s, internal_notes: s, archived: z.boolean().optional() });
export type SupplierInput = z.input<typeof supplierSchema>;
export async function saveSupplier(input: SupplierInput): Promise<ActionResult<{ id: string }>> {
  const parsed = supplierSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { id, ...row } = parsed.data;
  const supabase = await createClient();
  const { data, error } = id ? await supabase.from("suppliers").update(row).eq("id", id).select("id").single() : await supabase.from("suppliers").insert(row).select("id").single();
  if (error) return fail(error);
  revalidatePath("/leverantorer"); revalidatePath(`/leverantorer/${data.id}`);
  return { ok: true, data: { id: data.id }, message: id ? "Leverantören sparad" : "Leverantören skapad" };
}
