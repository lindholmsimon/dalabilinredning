import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, History, Users } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { StatusBadge, SQ_STATUS } from "@/components/app/status";
import { QuoteDocumentView } from "@/components/document/quote-document-view";
import { calcQuoteTotals } from "@/lib/pricing";
import { formatSEK, formatPercent, formatDateTime, formatMinutes } from "@/lib/format";
import type { QuoteDocument } from "@/lib/document";
import { SqActions, ShareAndCopy, RecipientsTable } from "./client";

export default async function SqPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ version?: string }> }) {
  const access = await requireAccess("standard_quotes.view");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: sq } = await supabase.from("standard_quotes").select("*, vehicle_brands(name), vehicle_models(name), vehicle_generations(name)").eq("id", id).single();
  if (!sq) notFound();
  const { data: versions } = await supabase.from("standard_quote_versions").select("id, version_no, status, fixed_price_ore, items_total_ore, labor_minutes, published_at, archived_at, created_at, quote_recipients(count)").eq("standard_quote_id", id).order("version_no", { ascending: false });
  const vs = (versions ?? []) as unknown as { id: string; version_no: number; status: string; fixed_price_ore: number; items_total_ore: number; labor_minutes: number; published_at: string | null; archived_at: string | null; created_at: string; quote_recipients: { count: number }[] }[];
  const def = vs.find((v) => v.status === "published") ?? vs[0];
  const version = vs.find((v) => v.id === sp.version) ?? def;
  if (!version) notFound();

  const [{ data: doc }, { data: recipients }, { data: customers }, costsRes] = await Promise.all([
    supabase.rpc("get_standard_quote_document", { p_version_id: version.id }),
    supabase.from("quote_recipients").select("id, sent_at, channel, note, derived_quote_id, customers(id, name, customer_type), customer_contacts(name), quote_share_links(id, token, revoked_at, expires_at, view_count, last_viewed_at), profiles(full_name), quotes(quote_number, status)").eq("standard_quote_version_id", version.id).order("sent_at", { ascending: false }),
    supabase.from("customers").select("id, name, customer_type, city, customer_contacts(id, name, is_primary)").eq("archived", false).order("customer_type", { ascending: true }).order("name"),
    access.can_view_costs ? supabase.from("standard_quote_items").select("item_type, quantity, unit_price_ore, vat_rate, install_minutes, standard_quote_item_costs(unit_cost_ore)").eq("version_id", version.id) : Promise.resolve({ data: null }),
  ]);
  const internal = costsRes.data ? calcQuoteTotals({
    items: (costsRes.data as unknown as { item_type: "article"; quantity: number; unit_price_ore: number; vat_rate: number; standard_quote_item_costs: { unit_cost_ore: number } | null }[]).map((i) => ({ ...i, quantity: Number(i.quantity), vat_rate: Number(i.vat_rate), unit_cost_ore: i.standard_quote_item_costs?.unit_cost_ore ?? 0 })),
    package_price_ore: version.fixed_price_ore,
  }) : null;
  const hasDraft = vs.some((v) => v.status === "draft");
  const vehicle = [(sq.vehicle_brands as { name: string } | null)?.name, (sq.vehicle_models as { name: string } | null)?.name, (sq.vehicle_generations as { name: string } | null)?.name].filter(Boolean).join(" · ");

  return (
    <>
      <PageHeader back={{ href: "/standardofferter", label: "Standardofferter" }} title={sq.name}
        badge={<StatusBadge map={SQ_STATUS} status={version.status} />}
        description={`${vehicle || "Alla fordon"} · Visar version ${version.version_no}`}
        actions={<SqActions sqId={id} version={{ id: version.id, status: version.status, version_no: version.version_no }} hasDraft={hasDraft} archived={sq.archived}
          canEdit={can(access, "standard_quotes.edit")} canPublish={can(access, "standard_quotes.publish")} />} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          {version.status === "published" && (can(access, "quotes.manage") || can(access, "standard_quotes.edit")) && (
            <ShareAndCopy sqId={id} versionId={version.id} siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? ""} canCopy={can(access, "quotes.manage")}
              customers={(customers ?? []).map((c) => ({ id: c.id, name: c.name, customer_type: c.customer_type, city: c.city, contacts: (c.customer_contacts as { id: string; name: string; is_primary: boolean }[]) }))} />
          )}
          <div className="rounded-2xl bg-slate-100 p-2 sm:p-4 dark:bg-slate-900/50">{doc ? <QuoteDocumentView doc={doc as unknown as QuoteDocument} /> : null}</div>
        </div>
        <div className="space-y-4">
          {internal && (
            <Card className="border-amber-500/30">
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Lock className="size-3.5" /> Intern lönsamhetskalkyl v{version.version_no}</CardTitle></CardHeader>
              <CardContent className="space-y-1.5 text-sm">
                <R l="Fast pris exkl. moms" v={formatSEK(version.fixed_price_ore)} />
                <R l="Summa artikelpriser" v={formatSEK(version.items_total_ore)} />
                <R l="Intern inköpskostnad" v={formatSEK(internal.cost_ore)} />
                <R l="Täckningsbidrag" v={formatSEK(internal.contribution_ore)} strong />
                <R l="Marginal" v={formatPercent(internal.margin_percent)} />
                <R l="Beräknad monteringstid" v={formatMinutes(version.labor_minutes)} />
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><History className="size-4" /> Versioner</CardTitle><CardDescription>Publicerade versioner är låsta. Delade länkar visar alltid den version som delades.</CardDescription></CardHeader>
            <CardContent className="space-y-1">
              {vs.map((v) => (
                <Link key={v.id} href={`/standardofferter/${id}?version=${v.id}`} className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted ${v.id === version.id ? "bg-muted" : ""}`}>
                  <span className="flex items-center gap-2">v{v.version_no} <StatusBadge map={SQ_STATUS} status={v.status} /></span>
                  <span className="text-right text-xs text-muted-foreground"><span className="block tabular text-foreground">{formatSEK(v.fixed_price_ore, { decimals: false })}</span>{v.quote_recipients[0]?.count ?? 0} mottagare · {formatDateTime(v.published_at ?? v.created_at)}</span>
                </Link>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Users className="size-4" /> Mottagare av v{version.version_no}</CardTitle></CardHeader>
            <CardContent className="p-0">
              {recipients?.length ? <RecipientsTable sqId={id} siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? ""} canRevoke={can(access, "quotes.manage") || can(access, "standard_quotes.edit")} rows={recipients as never} />
                : <div className="p-5"><EmptyState title="Inte delad ännu" description={version.status === "published" ? "Välj mottagare ovan." : "Publicera versionen för att kunna dela den."} /></div>}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
function R({ l, v, strong }: { l: string; v: string; strong?: boolean }) {
  return <div className="flex justify-between"><span className={strong ? "font-medium" : "text-muted-foreground"}>{l}</span><span className={`tabular ${strong ? "font-medium" : ""}`}>{v}</span></div>;
}
