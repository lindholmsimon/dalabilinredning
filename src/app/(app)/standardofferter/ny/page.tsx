import { requireAccess } from "@/lib/access";
import { loadBuilderData } from "@/lib/builder-data";
import { PageHeader } from "@/components/app/page-header";
import { StandardQuoteEditor } from "@/components/quote-builder/standard-quote-editor";

export const metadata = { title: "Ny standardoffert" };

export default async function NewSqPage() {
  const access = await requireAccess("standard_quotes.edit");
  const { brands, categories, settings } = await loadBuilderData();
  return (
    <>
      <PageHeader back={{ href: "/standardofferter", label: "Standardofferter" }} title="Ny standardoffert" />
      <StandardQuoteEditor brands={brands} categories={categories} settings={settings} canViewCosts={access.can_view_costs}
        initial={{ standard_quote_id: null, version_id: null, version_no: 1, name: "", brand_id: null, model_id: null, generation_id: null, title: "", description: "", fixed_price_ore: null, vat_rate: 25, show_item_prices: false, terms: "Paketpris inklusive montering.", validity_days: 30, images: [], lines: [] }} />
    </>
  );
}
