import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, History, Wrench, Link2, StickyNote } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, QUOTE_STATUS, BUILD_STATUS } from "@/components/app/status";
import { QuoteDocumentView } from "@/components/document/quote-document-view";
import { formatDateTime, formatSEK, formatPercent, formatDate } from "@/lib/format";
import { calcQuoteTotals } from "@/lib/pricing";
import type { QuoteDocument } from "@/lib/document";
import { QuoteActions, ShareLinks } from "./client";

export default async function QuotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ version?: string }> }) {
  const access = await requireAccess("quotes.view");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: q } = await supabase.from("quotes").select("*, customers(id, name), profiles(full_name)").eq("id", id).single();
  if (!q) notFound();
  const { data: versions } = await supabase.from("quote_versions").select("id, version_no, locked, locked_at, created_at, net_ore, total_ore, internal_notes, discount_type, discount_value, package_price_ore, profiles(full_name)").eq("quote_id", id).order("version_no", { ascending: false });
  const versionId = sp.version && versions?.some((v) => v.id === sp.version) ? sp.version : q.current_version_id!;
  const version = versions?.find((v) => v.id === versionId);
  const [{ data: doc }, { data: links }, { data: builds }, itemsRes] = await Promise.all([
    supabase.rpc("get_quote_document", { p_version_id: versionId }),
    supabase.from("quote_share_links").select("id, token, created_at, expires_at, revoked_at, view_count, last_viewed_at, quote_version_id").in("quote_version_id", (versions ?? []).map((v) => v.id)).order("created_at", { ascending: false }),
    supabase.from("builds").select("id, build_number, status").eq("source_quote_id", id),
    access.can_view_costs ? supabase.from("quote_items").select("item_type, quantity, unit_price_ore, discount_percent, vat_rate, install_minutes, quote_item_costs(unit_cost_ore)").eq("version_id", versionId) : Promise.resolve({ data: null }),
  ]);
  const internal = itemsRes.data && version ? calcQuoteTotals({
    items: (itemsRes.data as unknown as { item_type: "article"; quantity: number; unit_price_ore: number; discount_percent: number; vat_rate: number; install_minutes: number; quote_item_costs: { unit_cost_ore: number } | null }[]).map((i) => ({ ...i, quantity: Number(i.quantity), discount_percent: Number(i.discount_percent), vat_rate: Number(i.vat_rate), unit_cost_ore: i.quote_item_costs?.unit_cost_ore ?? 0 })),
    discount_type: version.discount_type as "none", discount_value: Number(version.discount_value), package_price_ore: version.package_price_ore,
  }) : null;
  const current = versions?.find((v) => v.id === q.current_version_id);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";

  return (
    <>
      <PageHeader back={{ href: "/offerter", label: "Offerter" }}
        title={<>{q.quote_number}{q.title && <span className="ml-2 font-normal text-muted-foreground">{q.title}</span>}</>}
        badge={<StatusBadge map={QUOTE_STATUS} status={q.status} />}
        description={<>{(q.customers as { name: string } | null)?.name ?? "Ingen kund"} · Skapad {formatDate(q.created_at)} av {(q.profiles as { full_name: string } | null)?.full_name ?? "–"}</>}
        actions={<QuoteActions id={q.id} status={q.status} versionId={versionId} locked={!!current?.locked} canManage={can(access, "quotes.manage")} canBuild={can(access, "builds.manage")} hasBuild={!!builds?.length} />}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          {version && version.id !== q.current_version_id && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm"><History className="size-4" /> Du tittar på version {version.version_no} (historisk). <Link className="text-primary underline" href={`/offerter/${id}`}>Visa aktuell version</Link></div>
          )}
          <div className="rounded-2xl bg-slate-100 p-2 sm:p-4 dark:bg-slate-900/50">
            {doc ? <QuoteDocumentView doc={doc as unknown as QuoteDocument} /> : <p className="p-6 text-sm text-muted-foreground">Dokumentet kunde inte laddas.</p>}
          </div>
        </div>
        <div className="space-y-4">
          {internal && (
            <Card className="border-amber-500/30">
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Lock className="size-3.5" /> Intern kalkyl (v{version?.version_no})</CardTitle></CardHeader>
              <CardContent className="space-y-1.5 text-sm">
                <Row l="Försäljning exkl. moms" v={formatSEK(internal.net_ore)} />
                <Row l="Materialkostnad" v={formatSEK(internal.material_cost_ore)} />
                <Row l="Monteringskostnad" v={formatSEK(internal.labor_cost_ore)} />
                <Row l="Täckningsbidrag" v={formatSEK(internal.contribution_ore)} strong />
                <Row l="Marginal" v={formatPercent(internal.margin_percent)} />
                <Row l="Påslag" v={formatPercent(internal.markup_percent)} />
              </CardContent>
            </Card>
          )}
          {version?.internal_notes && (
            <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><StickyNote className="size-4" /> Interna anteckningar</CardTitle></CardHeader>
              <CardContent className="whitespace-pre-line text-sm text-muted-foreground">{version.internal_notes}</CardContent></Card>
          )}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><History className="size-4" /> Versioner</CardTitle></CardHeader>
            <CardContent className="space-y-1">
              {versions?.map((v) => (
                <Link key={v.id} href={v.id === q.current_version_id ? `/offerter/${id}` : `/offerter/${id}?version=${v.id}`}
                  className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted ${v.id === versionId ? "bg-muted" : ""}`}>
                  <span className="flex items-center gap-1.5">v{v.version_no} {v.locked ? <Badge variant="blue" className="px-1.5"><Lock /> Låst</Badge> : <Badge variant="gray" className="px-1.5">Utkast</Badge>}</span>
                  <span className="text-right text-xs text-muted-foreground"><span className="block tabular text-foreground">{formatSEK(v.net_ore, { decimals: false })}</span>{formatDateTime(v.locked_at ?? v.created_at)}</span>
                </Link>
              ))}
            </CardContent>
          </Card>
          <ShareLinks quoteId={id} canManage={can(access, "quotes.manage")} siteUrl={siteUrl}
            links={(links ?? []).map((l) => ({ ...l, version_no: versions?.find((v) => v.id === l.quote_version_id)?.version_no ?? 0 }))} />
          {!!builds?.length && (
            <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Wrench className="size-4" /> Byggnationer</CardTitle></CardHeader>
              <CardContent className="space-y-1">{builds.map((b) => <Link key={b.id} href={`/byggnationer/${b.id}`} className="flex items-center justify-between text-sm hover:text-primary">{b.build_number}<StatusBadge map={BUILD_STATUS} status={b.status} /></Link>)}</CardContent></Card>
          )}
          {q.source_type !== "manual" && (
            <Card><CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground"><Link2 className="size-4" />
              Skapad från {q.source_type === "build" ? <Link className="text-primary" href={`/byggnationer/${q.source_build_id}`}>byggnation</Link> : q.source_type === "standard_quote" ? "standardoffert" : <Link className="text-primary" href={`/offerter/${q.source_quote_id}`}>annan offert</Link>}
            </CardContent></Card>
          )}
        </div>
      </div>
    </>
  );
}

function Row({ l, v, strong }: { l: string; v: string; strong?: boolean }) {
  return <div className="flex justify-between"><span className={strong ? "font-medium" : "text-muted-foreground"}>{l}</span><span className={`tabular ${strong ? "font-medium" : ""}`}>{v}</span></div>;
}
