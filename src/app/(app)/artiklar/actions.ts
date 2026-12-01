"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/actions";

const opt = z.string().trim().optional().nullable().transform((v) => (v ? v : null));
const uuidOpt = z.string().uuid().optional().nullable().or(z.literal("")).transform((v) => (v ? v : null));

const articleSchema = z.object({
  id: z.string().uuid().optional(),
  article_number: z.string().trim().min(1, "Artikelnummer krävs").max(64),
  supplier_article_number: opt,
  name: z.string().trim().min(1, "Artikelnamn krävs").max(200),
  category_id: uuidOpt,
  subcategory_id: uuidOpt,
  supplier_id: uuidOpt,
  sale_price_ore: z.number().int().min(0, "Försäljningspris kan inte vara negativt"),
  purchase_price_ore: z.number().int().min(0).nullable().optional(),
  vat_rate: z.number().min(0).max(100),
  unit: z.string().trim().min(1).max(20),
  est_install_minutes: z.number().int().min(0),
  image_url: opt,
  description: opt,
  internal_notes: opt,
  product_url: opt,
  is_universal: z.boolean(),
  is_labor: z.boolean().optional().default(false),
  archived: z.boolean(),
});
export type ArticleInput = z.input<typeof articleSchema>;

export async function saveArticle(input: ArticleInput): Promise<ActionResult<{ id: string }>> {
  const parsed = articleSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { id, purchase_price_ore, ...row } = parsed.data;
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  let articleId = id;
  if (id) {
    const { error } = await supabase.from("articles").update(row).eq("id", id);
    if (error) return fail(error);
    if (purchase_price_ore !== null && purchase_price_ore !== undefined) {
      const { data: existing } = await supabase.from("article_costs").select("purchase_price_ore").eq("article_id", id).maybeSingle();
      if (existing) {
        if (existing.purchase_price_ore !== purchase_price_ore) {
          const { error: e2 } = await supabase.from("article_costs").update({ purchase_price_ore, updated_by: u.user?.id }).eq("article_id", id);
          if (e2) return fail(e2);
        }
      } else {
        const { error: e3 } = await supabase.from("article_costs").insert({ article_id: id, purchase_price_ore, updated_by: u.user?.id });
        if (e3 && e3.code !== "23505") return fail(e3);
      }
    }
  } else {
    const { data, error } = await supabase.from("articles").insert({ ...row, created_by: u.user?.id }).select("id").single();
    if (error) return fail(error);
    articleId = data.id;
    const { error: e2 } = await supabase.from("article_costs").insert({ article_id: data.id, purchase_price_ore: purchase_price_ore ?? 0, updated_by: u.user?.id });
    if (e2) return fail(e2);
  }
  revalidatePath("/artiklar");
  return { ok: true, data: { id: articleId! }, message: id ? "Artikeln sparad" : "Artikeln skapad" };
}

export async function duplicateArticle(id: string): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();
  const { data: a, error } = await supabase.from("articles").select("*").eq("id", id).single();
  if (error || !a) return fail(error ?? "Artikeln finns inte");
  const { data: cost } = await supabase.from("article_costs").select("purchase_price_ore").eq("article_id", id).maybeSingle();
  let num = `${a.article_number}-KOPIA`;
  for (let i = 2; i < 50; i++) {
    const { count } = await supabase.from("articles").select("id", { count: "exact", head: true }).ilike("article_number", num);
    if (!count) break;
    num = `${a.article_number}-KOPIA${i}`;
  }
  const { id: _old, created_at: _c, updated_at: _u, created_by: _cb, is_test_data: _t, ...rest } = a;
  void _old; void _c; void _u; void _cb; void _t;
  const res = await saveArticle({ ...rest, article_number: num, name: `${a.name} (kopia)`, purchase_price_ore: cost?.purchase_price_ore ?? null, archived: false, vat_rate: Number(rest.vat_rate) });
  if (!res.ok) return res;
  const { data: compat } = await supabase.from("article_vehicle_compatibility").select("brand_id, model_id, generation_id, status, note").eq("article_id", id);
  if (compat?.length) await supabase.from("article_vehicle_compatibility").insert(compat.map((c) => ({ ...c, article_id: res.data!.id })));
  return { ok: true, data: res.data, message: "Artikeln duplicerad" };
}

export async function setArticleArchived(id: string, archived: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("articles").update({ archived }).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/artiklar");
  return { ok: true, message: archived ? "Artikeln arkiverad" : "Artikeln återställd" };
}

export async function deleteArticle(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("articles").delete().eq("id", id);
  if (error) return fail(error);
  revalidatePath("/artiklar");
  return { ok: true, message: "Artikeln borttagen" };
}

const compatSchema = z.array(z.object({
  brand_id: z.string().uuid(),
  model_id: z.string().uuid().nullable(),
  generation_id: z.string().uuid().nullable(),
  status: z.enum(["confirmed", "incompatible", "unknown"]),
  note: z.string().nullable().optional(),
}));

export async function saveCompatibility(articleId: string, rows: z.input<typeof compatSchema>): Promise<ActionResult> {
  const parsed = compatSchema.safeParse(rows);
  if (!parsed.success) return fail("Ogiltig kompatibilitet");
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  const { data: existing } = await supabase.from("article_vehicle_compatibility").select("id, brand_id, model_id, generation_id, status, verified_at, verified_by").eq("article_id", articleId);
  const key = (r: { brand_id: string; model_id: string | null; generation_id: string | null }) => `${r.brand_id}|${r.model_id ?? ""}|${r.generation_id ?? ""}`;
  const prev = new Map((existing ?? []).map((e) => [key(e), e]));
  const { error: delErr } = await supabase.from("article_vehicle_compatibility").delete().eq("article_id", articleId);
  if (delErr) return fail(delErr);
  const seen = new Set<string>();
  const toInsert = parsed.data.filter((r) => { const k = key(r); if (seen.has(k)) return false; seen.add(k); return true; }).map((r) => {
    const old = prev.get(key(r));
    const verified = r.status !== "unknown";
    const sameStatus = old && old.status === r.status;
    return {
      article_id: articleId, ...r, note: r.note || null,
      verified_by: verified ? (sameStatus ? old!.verified_by : u.user?.id) : null,
      verified_at: verified ? (sameStatus ? old!.verified_at : new Date().toISOString()) : null,
    };
  });
  if (toInsert.length) {
    const { error } = await supabase.from("article_vehicle_compatibility").insert(toInsert);
    if (error) return fail(error);
  }
  revalidatePath(`/artiklar/${articleId}`);
  return { ok: true, message: "Kompatibilitet sparad" };
}

export async function addArticleDocument(articleId: string, doc: { name: string; storage_path?: string | null; url?: string | null; doc_type: "instruction" | "datasheet" | "wiring" | "other" }): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("article_documents").insert({ article_id: articleId, ...doc });
  if (error) return fail(error);
  revalidatePath(`/artiklar/${articleId}`);
  return { ok: true, message: "Dokument tillagt" };
}

export async function removeArticleDocument(id: string, articleId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: doc } = await supabase.from("article_documents").select("storage_path").eq("id", id).single();
  const { error } = await supabase.from("article_documents").delete().eq("id", id);
  if (error) return fail(error);
  if (doc?.storage_path) await supabase.storage.from("internal").remove([doc.storage_path]);
  revalidatePath(`/artiklar/${articleId}`);
  return { ok: true, message: "Dokument borttaget" };
}

export async function getDocumentUrl(path: string): Promise<ActionResult<{ url: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("internal").createSignedUrl(path, 300);
  if (error || !data) return fail("Kunde inte öppna dokumentet");
  return { ok: true, data: { url: data.signedUrl } };
}

// ---------------------------------------------------------------- Import
export interface ImportRow {
  article_number: string; name: string; supplier_article_number?: string | null; category?: string | null; subcategory?: string | null;
  supplier?: string | null; purchase_price_ore?: number | null; sale_price_ore: number; vat_rate?: number | null; unit?: string | null;
  est_install_minutes?: number | null; description?: string | null; product_url?: string | null; is_universal?: boolean | null;
}

export async function importArticles(rows: ImportRow[]): Promise<ActionResult<{ created: number; updated: number; errors: string[] }>> {
  if (!Array.isArray(rows) || rows.length === 0) return fail("Inga rader att importera");
  if (rows.length > 5000) return fail("Max 5 000 rader per import");
  const supabase = await createClient();
  const [{ data: cats }, { data: sups }, { data: existing }] = await Promise.all([
    supabase.from("article_categories").select("id, name, parent_id"),
    supabase.from("suppliers").select("id, name"),
    supabase.from("articles").select("id, article_number"),
  ]);
  const catTop = new Map((cats ?? []).filter((c) => !c.parent_id).map((c) => [c.name.toLowerCase(), c.id]));
  const catSub = new Map((cats ?? []).filter((c) => c.parent_id).map((c) => [`${c.parent_id}|${c.name.toLowerCase()}`, c.id]));
  const supMap = new Map((sups ?? []).map((s) => [s.name.toLowerCase(), s.id]));
  const exMap = new Map((existing ?? []).map((a) => [a.article_number.toLowerCase(), a.id]));
  let created = 0, updated = 0;
  const errors: string[] = [];
  for (const [i, r] of rows.entries()) {
    const category_id = r.category ? catTop.get(r.category.toLowerCase()) ?? null : null;
    const subcategory_id = category_id && r.subcategory ? catSub.get(`${category_id}|${r.subcategory.toLowerCase()}`) ?? null : null;
    const supplier_id = r.supplier ? supMap.get(r.supplier.toLowerCase()) ?? null : null;
    const id = exMap.get(r.article_number.toLowerCase());
    const res = await saveArticle({
      id, article_number: r.article_number, name: r.name, supplier_article_number: r.supplier_article_number ?? null,
      category_id, subcategory_id, supplier_id, sale_price_ore: r.sale_price_ore, purchase_price_ore: r.purchase_price_ore ?? null,
      vat_rate: r.vat_rate ?? 25, unit: r.unit || "st", est_install_minutes: r.est_install_minutes ?? 0,
      description: r.description ?? null, product_url: r.product_url ?? null, is_universal: r.is_universal ?? false, archived: false,
    });
    if (res.ok) { if (id) updated++; else created++; }
    else errors.push(`Rad ${i + 2} (${r.article_number}): ${res.error}`);
  }
  revalidatePath("/artiklar");
  return { ok: true, data: { created, updated, errors }, message: `Import klar: ${created} nya, ${updated} uppdaterade${errors.length ? `, ${errors.length} fel` : ""}` };
}

// ---------------------------------------------------------------- Hämta produktinfo från länk
export interface ProductLookup { name: string | null; description: string | null; image_url: string | null; sku: string | null; brand: string | null; price_text: string | null; source_url: string }

export async function fetchProductInfo(rawUrl: string): Promise<ActionResult<ProductLookup>> {
  const { getAccess, can } = await import("@/lib/access");
  const access = await getAccess();
  if (!can(access, "articles.manage")) return fail("Behörighet saknas");
  const { safeFetch } = await import("@/lib/safe-fetch");
  const { parseProductHtml } = await import("@/lib/product-scrape");
  let url: URL;
  try { url = new URL(rawUrl.trim()); } catch { return fail("Ogiltig länk"); }

  let page;
  try {
    page = await safeFetch(url.toString(), { accept: "text/html,application/xhtml+xml", maxBytes: 3_000_000 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/ENOTFOUND|EAI_AGAIN/.test(msg)) return fail("Hittade inte webbplatsen – kontrollera länken");
    return fail(msg.includes("timeout") || msg.includes("aborted") ? "Sidan svarade inte i tid" : msg && !msg.includes("fetch failed") ? msg : "Kunde inte hämta sidan. Vissa butiker blockerar automatisk hämtning – fyll i uppgifterna manuellt.");
  }
  const looksHtml = /html/i.test(page.contentType) || (/^text\/plain/i.test(page.contentType) && /<(!doctype html|html|head)\b/i.test(page.body.subarray(0, 4096).toString("latin1")));
  if (!looksHtml) return fail("Länken pekar inte på en webbsida");
  const charset = page.contentType.match(/charset=([\w-]+)/i)?.[1] ?? page.body.subarray(0, 2048).toString("latin1").match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] ?? "utf-8";
  let html: string;
  try { html = new TextDecoder(charset).decode(page.body); } catch { html = page.body.toString("utf8"); }
  const p = parseProductHtml(html, page.url);
  if (!p.name && !p.description && !p.image) return fail("Hittade ingen produktinformation på sidan");

  // Bilden sparas i egen lagring så att den finns kvar och fungerar i PDF
  let image_url: string | null = null;
  if (p.image) {
    try {
      const img = await safeFetch(p.image, { accept: "image/*", maxBytes: 10_000_000 });
      if (/^image\//i.test(img.contentType) && !/svg/i.test(img.contentType)) {
        const sharp = (await import("sharp")).default;
        const out = await sharp(img.body).rotate().resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 85 }).toBuffer();
        const supabase = await createClient();
        const path = `articles/importerade/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage.from("media").upload(path, out, { contentType: "image/jpeg" });
        if (!error) image_url = supabase.storage.from("media").getPublicUrl(path).data.publicUrl;
      }
    } catch { /* bilden är valfri – fortsätt utan */ }
  }
  const price_text = p.price ? `${p.price.toLocaleString("sv-SE", { maximumFractionDigits: 2 })} ${p.currency ?? ""}`.trim() : null;
  return { ok: true, data: { name: p.name, description: p.description, image_url, sku: p.sku, brand: p.brand, price_text, source_url: page.url } };
}
