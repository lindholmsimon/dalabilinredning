import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, BUILD_STATUS } from "@/components/app/status";
import { formatSEK, formatPercent } from "@/lib/format";
import type { BuildLine } from "@/components/app/build-items-editor";
import { loadBuilderData } from "@/lib/builder-data";
import { BuildHeaderActions, BuildInfo, ItemsTabs, MediaPanel } from "./client";

export default async function BuildPage({ params }: { params: Promise<{ id: string }> }) {
  const access = await requireAccess();
  const { id } = await params;
  const supabase = await createClient();
  const { data: b } = await supabase.from("builds").select("*, customers(id, name), mechanic:profiles!builds_mechanic_id_fkey(id, full_name), quotes!builds_source_quote_id_fkey(quote_number)").eq("id", id).maybeSingle();
  if (!b) notFound();
  const manage = can(access, "builds.manage");
  const canWork = manage || (b.mechanic_id === access.user_id && can(access, "builds.assigned"));
  const [{ data: items }, { data: images }, { data: docs }, data, { data: mechanics }] = await Promise.all([
    supabase.from("build_items").select("*, build_item_costs(unit_cost_ore)").eq("build_id", id).order("position"),
    supabase.from("build_images").select("id, storage_path, category, caption, created_at, uploaded_by").eq("build_id", id).order("created_at"),
    supabase.from("build_documents").select("id, name, storage_path, doc_type, created_at, uploaded_by").eq("build_id", id).order("created_at"),
    loadBuilderData(),
    supabase.from("profiles").select("id, full_name").eq("active", true).order("full_name"),
  ]);
  const signed = images?.length ? (await supabase.storage.from("internal").createSignedUrls(images.map((i) => i.storage_path), 3600)).data ?? [] : [];
  const toLine = (i: NonNullable<typeof items>[number]): BuildLine => {
    const qty = Number(i.quantity);
    return { key: i.id, item_type: i.item_type as BuildLine["item_type"], article_id: i.article_id, article_number: i.article_number, name: i.name, description: i.description, unit: i.unit, quantity: qty, unit_price_ore: i.unit_price_ore, vat_rate: Number(i.vat_rate), unit_minutes: qty ? Math.round(i.install_minutes / qty) : 0, unit_cost_ore: access.can_view_costs ? (i.build_item_costs as unknown as { unit_cost_ore: number } | null)?.unit_cost_ore ?? null : null, notes: i.notes, source_item_id: i.id };
  };
  const planned = (items ?? []).filter((i) => i.kind === "planned").map(toLine);
  const installed = (items ?? []).filter((i) => i.kind === "installed").map(toLine);
  const basis = installed.length ? installed : planned;
  const cost = basis.reduce((s, l) => s + Math.round(l.quantity * (l.unit_cost_ore ?? 0)), 0);
  const tb = b.sale_price_ore - cost;
  const v = b.vehicle_snapshot as { brand?: string; model?: string; generation?: string; variant?: string };

  return (
    <>
      <PageHeader back={{ href: "/byggnationer", label: "Byggnationer" }} title={b.title ?? b.build_number} badge={<StatusBadge map={BUILD_STATUS} status={b.status} />}
        description={<>{b.build_number} · {[v.brand, v.model, v.generation, v.variant].filter(Boolean).join(" ") || "Inget fordon"}{b.registration_number ? ` · ${b.registration_number}` : ""}
          {b.source_type === "quote" && b.source_quote_id && <> · från <Link className="text-primary" href={`/offerter/${b.source_quote_id}`}>{(b.quotes as { quote_number: string } | null)?.quote_number}</Link></>}
          {b.source_type === "build" && b.source_build_id && <> · från <Link className="text-primary" href={`/byggnationer/${b.source_build_id}`}>tidigare byggnation</Link></>}</>}
        actions={<BuildHeaderActions id={id} buildNumber={b.build_number} status={b.status} canWork={canWork} manage={manage} canQuote={can(access, "quotes.manage")} />} />
      {b.status === "archived" && <div className="mb-4 flex items-center gap-2 rounded-lg border bg-muted p-3 text-sm"><Lock className="size-4" /> Byggnationen är arkiverad och kan inte ändras.</div>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          <ItemsTabs id={id} planned={planned} installed={installed} categories={data.categories} settings={data.settings} canViewCosts={access.can_view_costs}
            canEditPlanned={manage && b.status !== "archived"} canEditInstalled={canWork && b.status !== "archived"} status={b.status} />
          <MediaPanel id={id} canWork={canWork && b.status !== "archived"} manage={manage} userId={access.user_id}
            images={(images ?? []).map((img, i) => ({ ...img, url: signed[i]?.signedUrl ?? null }))} docs={docs ?? []} />
        </div>
        <div className="space-y-4">
          <BuildInfo id={id} manage={manage && b.status !== "archived"} canWork={canWork && b.status !== "archived"} brands={data.brands} customers={data.customers} mechanics={(mechanics ?? []).map((m) => ({ id: m.id, name: m.full_name }))}
            build={{ title: b.title, customer_id: b.customer_id, customer_name: (b.customers as { name: string } | null)?.name ?? null, brand_id: b.brand_id, model_id: b.model_id, generation_id: b.generation_id, variant_id: b.variant_id, model_year: b.model_year, registration_number: b.registration_number, vin: b.vin, mechanic_id: b.mechanic_id, mechanic_name: (b.mechanic as { full_name: string } | null)?.full_name ?? null, start_date: b.start_date, end_date: b.end_date, estimated_minutes: b.estimated_minutes, actual_minutes: b.actual_minutes, sale_price_ore: b.sale_price_ore, install_notes: b.install_notes }}
            showPrice={manage || access.can_view_costs} />
          {access.can_view_costs && (
            <Card className="border-amber-500/30">
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Lock className="size-3.5" /> Lönsamhet ({installed.length ? "monterat" : "planerat"})</CardTitle></CardHeader>
              <CardContent className="space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Försäljningspris</span><span className="tabular">{formatSEK(b.sale_price_ore)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Inköpskostnad</span><span className="tabular">{formatSEK(cost)}</span></div>
                <div className="flex justify-between font-medium"><span>Täckningsbidrag</span><span className="tabular">{formatSEK(tb)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Marginal</span><span className="tabular">{formatPercent(b.sale_price_ore ? (tb / b.sale_price_ore) * 100 : null)}</span></div>
              </CardContent>
            </Card>
          )}
          {b.model_id && <Link href={`/fordon/${b.model_id}${b.generation_id ? `?gen=${b.generation_id}` : ""}`} className="block rounded-xl border bg-card p-4 text-sm hover:border-primary/40">Öppna kunskapsbanken för {v.brand} {v.model} →</Link>}
        </div>
      </div>
    </>
  );
}
