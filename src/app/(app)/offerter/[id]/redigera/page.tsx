import { notFound, redirect } from "next/navigation";
import { requireAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { loadBuilderData } from "@/lib/builder-data";
import { PageHeader } from "@/components/app/page-header";
import { QuoteBuilder } from "@/components/quote-builder/quote-builder";
import { oreToInput } from "@/lib/format";
import type { Line } from "@/components/quote-builder/types";

export const metadata = { title: "Redigera offert" };

export default async function EditQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const access = await requireAccess("quotes.manage");
  const { id } = await params;
  const supabase = await createClient();
  const { data: q } = await supabase.from("quotes").select("*").eq("id", id).single();
  if (!q) notFound();
  if (q.status === "accepted" || q.status === "archived") redirect(`/offerter/${id}`);
  const [{ data: v }, { data: items }, data] = await Promise.all([
    supabase.from("quote_versions").select("*").eq("id", q.current_version_id!).single(),
    supabase.from("quote_items").select("*, quote_item_costs(unit_cost_ore)").eq("version_id", q.current_version_id!).order("position"),
    loadBuilderData(),
  ]);
  if (!v) notFound();
  const lines: Line[] = (items ?? []).map((i) => {
    const cost = (i.quote_item_costs as unknown as { unit_cost_ore: number } | null)?.unit_cost_ore;
    const qty = Number(i.quantity);
    return {
      key: i.id, item_type: i.item_type as Line["item_type"], article_id: i.article_id, article_number: i.article_number, name: i.name, description: i.description,
      image_url: i.image_url, unit: i.unit, quantity: qty, unit_price_ore: i.unit_price_ore, discount_percent: Number(i.discount_percent), vat_rate: Number(i.vat_rate),
      unit_minutes: qty ? Math.round(i.install_minutes / qty) : 0, unit_cost_ore: access.can_view_costs ? cost ?? null : null, source_item_id: i.id,
    };
  });
  return (
    <>
      <PageHeader back={{ href: `/offerter/${id}`, label: q.quote_number }} title={`Redigera ${q.quote_number}`} />
      <QuoteBuilder {...data} canViewCosts={access.can_view_costs}
        initial={{
          quoteNumber: q.quote_number, versionNo: v.version_no, locked: v.locked, status: q.status, lines,
          header: { quote_id: q.id, title: q.title ?? "", customer_id: q.customer_id, contact_id: q.contact_id, brand_id: q.brand_id, model_id: q.model_id, generation_id: q.generation_id, variant_id: q.variant_id, model_year: q.model_year ? String(q.model_year) : "", registration_number: q.registration_number ?? "", vin: q.vin ?? "" },
          meta: { price_display: v.price_display as "itemized", discount_type: v.discount_type as "none", discount_value: Number(v.discount_value) ? String(v.discount_value).replace(".", ",") : "", package_price: v.package_price_ore !== null ? oreToInput(v.package_price_ore) : "", valid_until: v.locked ? new Date(Date.now() + data.settings.quote_validity_days * 86400000).toISOString().slice(0, 10) : v.valid_until ?? "", customer_message: v.customer_message ?? "", internal_notes: v.internal_notes ?? "", payment_terms: v.payment_terms ?? "", delivery_terms: v.delivery_terms ?? "", other_terms: v.other_terms ?? "" },
        }} />
    </>
  );
}
