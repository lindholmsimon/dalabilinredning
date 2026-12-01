import { requireAccess } from "@/lib/access";
import { loadBuilderData } from "@/lib/builder-data";
import { PageHeader } from "@/components/app/page-header";
import { QuoteBuilder } from "@/components/quote-builder/quote-builder";

export const metadata = { title: "Skapa offert" };

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ model?: string; generation?: string; kund?: string }> }) {
  const access = await requireAccess("quotes.manage");
  const sp = await searchParams;
  const data = await loadBuilderData();
  const brand = sp.model ? data.brands.find((b) => b.vehicle_models.some((m) => m.id === sp.model)) : undefined;
  return (
    <>
      <PageHeader back={{ href: "/offerter", label: "Offerter" }} title="Skapa offert" description="Kund → fordon → artiklar → spara. Kortkommando Ctrl+S sparar." />
      <QuoteBuilder {...data} canViewCosts={access.can_view_costs}
        preset={{ brand_id: brand?.id ?? null, model_id: brand ? sp.model! : null, generation_id: brand ? sp.generation ?? null : null, customer_id: sp.kund ?? null }} />
    </>
  );
}
