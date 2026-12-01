import { notFound, redirect } from "next/navigation";
import { requireAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { loadBuilderData } from "@/lib/builder-data";
import { PageHeader } from "@/components/app/page-header";
import { StandardQuoteEditor } from "@/components/quote-builder/standard-quote-editor";
import type { Line } from "@/components/quote-builder/types";

export const metadata = { title: "Redigera standardoffert" };

export default async function EditSqPage({ params }: { params: Promise<{ id: string }> }) {
  const access = await requireAccess("standard_quotes.edit");
  const { id } = await params;
  const supabase = await createClient();
  const { data: sq } = await supabase.from("standard_quotes").select("*").eq("id", id).single();
  if (!sq) notFound();
  const { data: v } = await supabase.from("standard_quote_versions").select("*").eq("standard_quote_id", id).eq("status", "draft").order("version_no", { ascending: false }).limit(1).maybeSingle();
  if (!v) redirect(`/standardofferter/${id}`);
  const [{ data: items }, data] = await Promise.all([
    supabase.from("standard_quote_items").select("*, standard_quote_item_costs(unit_cost_ore)").eq("version_id", v.id).order("position"),
    loadBuilderData(),
  ]);
  const lines: Line[] = (items ?? []).map((i) => {
    const qty = Number(i.quantity);
    return { key: i.id, item_type: i.item_type as Line["item_type"], article_id: i.article_id, article_number: i.article_number, name: i.name, description: i.description, image_url: i.image_url, unit: i.unit, quantity: qty, unit_price_ore: i.unit_price_ore, discount_percent: 0, vat_rate: Number(i.vat_rate), unit_minutes: qty ? Math.round(i.install_minutes / qty) : 0, unit_cost_ore: access.can_view_costs ? (i.standard_quote_item_costs as unknown as { unit_cost_ore: number } | null)?.unit_cost_ore ?? null : null, source_item_id: i.id };
  });
  return (
    <>
      <PageHeader back={{ href: `/standardofferter/${id}`, label: sq.name }} title={`Redigera utkast v${v.version_no}`} />
      <StandardQuoteEditor brands={data.brands} categories={data.categories} settings={data.settings} canViewCosts={access.can_view_costs}
        initial={{ standard_quote_id: sq.id, version_id: v.id, version_no: v.version_no, name: sq.name, brand_id: sq.brand_id, model_id: sq.model_id, generation_id: sq.generation_id, title: v.title, description: v.description ?? "", fixed_price_ore: v.fixed_price_ore, vat_rate: Number(v.vat_rate), show_item_prices: v.show_item_prices, terms: v.terms ?? "", validity_days: v.validity_days, images: v.images ?? [], lines }} />
    </>
  );
}
