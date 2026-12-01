import Link from "next/link";
import { notFound } from "next/navigation";
import { FilePlus2, Mail, Phone, MapPin, StickyNote } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge, QUOTE_STATUS, BUILD_STATUS, CUSTOMER_TYPE, SQ_STATUS } from "@/components/app/status";
import { formatDate, formatSEK, formatNumber } from "@/lib/format";
import { EditCustomerButton, ContactsPanel, CustomerPricesPanel } from "../client";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const access = await requireAccess("customers.view");
  const { id } = await params;
  const supabase = await createClient();
  const { data: c } = await supabase.from("customers").select("*").eq("id", id).single();
  if (!c) notFound();
  const [{ data: contacts }, { data: quotes }, { data: builds }, { data: shared }, { data: prices }, { data: categories }] = await Promise.all([
    supabase.from("customer_contacts").select("id, name, title, email, phone, is_primary").eq("customer_id", id).order("is_primary", { ascending: false }).order("name"),
    can(access, "quotes.view") ? supabase.from("quotes").select("id, quote_number, title, status, created_at, quote_versions!quotes_current_version_fk(net_ore, version_no)").eq("customer_id", id).order("created_at", { ascending: false }) : Promise.resolve({ data: [] as never[] }),
    supabase.from("builds").select("id, build_number, title, status, vehicle_snapshot, created_at").eq("customer_id", id).order("created_at", { ascending: false }),
    can(access, "standard_quotes.view") ? supabase.from("quote_recipients").select("id, sent_at, channel, standard_quote_versions(id, version_no, status, title, fixed_price_ore, standard_quote_id), quote_share_links(revoked_at, view_count)").eq("customer_id", id).order("sent_at", { ascending: false }) : Promise.resolve({ data: [] as never[] }),
    supabase.from("customer_article_prices").select("article_id, price_ore, note, articles(name, article_number, sale_price_ore)").eq("customer_id", id),
    supabase.from("article_categories").select("id, name, parent_id").eq("archived", false).order("sort_order"),
  ]);
  type Q = { id: string; quote_number: string; title: string | null; status: string; created_at: string; quote_versions: { net_ore: number; version_no: number } | null };
  const qs = (quotes ?? []) as unknown as Q[];
  const active = qs.filter((q) => q.status === "draft" || q.status === "sent");
  const accepted = qs.filter((q) => q.status === "accepted");
  const QList = ({ list }: { list: Q[] }) => list.length ? (
    <ul className="divide-y rounded-lg border">{list.map((q) => (
      <li key={q.id}><Link href={`/offerter/${q.id}`} className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted/40">
        <span className="min-w-0 flex-1"><span className="font-medium">{q.quote_number}</span> <span className="text-muted-foreground">{q.title}</span><span className="block text-xs text-muted-foreground">{formatDate(q.created_at)}</span></span>
        <span className="tabular">{formatSEK(q.quote_versions?.net_ore, { decimals: false })}</span><StatusBadge map={QUOTE_STATUS} status={q.status} />
      </Link></li>))}</ul>
  ) : <p className="text-sm text-muted-foreground">Inga offerter.</p>;
  const canEdit = can(access, "customers.manage");

  return (
    <>
      <PageHeader back={{ href: "/kunder", label: "Kunder" }} title={c.name} badge={<><Badge variant={c.customer_type === "dealer" ? "blue" : "secondary"}>{CUSTOMER_TYPE[c.customer_type]}</Badge>{c.archived && <Badge variant="outline">Arkiverad</Badge>}</>}
        description={c.org_number ? `Org.nr ${c.org_number}` : undefined}
        actions={<>
          {canEdit && <EditCustomerButton initial={{ ...c, default_discount_percent: Number(c.default_discount_percent), customer_type: c.customer_type as "dealer" }} />}
          {can(access, "quotes.manage") && <Button asChild><Link href={`/offerter/ny?kund=${id}`}><FilePlus2 /> Ny offert</Link></Button>}
        </>} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[["Aktiva offerter", active.length], ["Accepterade", accepted.length], ["Byggnationer", builds?.length ?? 0], ["Delade paket", shared?.length ?? 0]].map(([l, v]) => (
              <div key={l as string} className="rounded-xl border bg-card p-4"><div className="text-sm text-muted-foreground">{l}</div><div className="text-2xl font-semibold tabular">{v}</div></div>
            ))}
          </div>
          {can(access, "quotes.view") && (
            <Card><CardContent className="pt-5">
              <Tabs defaultValue="active">
                <TabsList><TabsTrigger value="active">Aktiva ({active.length})</TabsTrigger><TabsTrigger value="accepted">Accepterade ({accepted.length})</TabsTrigger><TabsTrigger value="all">Alla offerter ({qs.length})</TabsTrigger></TabsList>
                <TabsContent value="active"><QList list={active} /></TabsContent>
                <TabsContent value="accepted"><QList list={accepted} /></TabsContent>
                <TabsContent value="all"><QList list={qs} /></TabsContent>
              </Tabs>
            </CardContent></Card>
          )}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Byggnationer</CardTitle></CardHeader>
            <CardContent>
              {builds?.length ? <ul className="divide-y rounded-lg border">{builds.map((b) => { const v = b.vehicle_snapshot as { brand?: string; model?: string }; return (
                <li key={b.id}><Link href={`/byggnationer/${b.id}`} className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted/40"><span className="min-w-0 flex-1"><span className="font-medium">{b.title ?? b.build_number}</span><span className="block text-xs text-muted-foreground">{b.build_number} · {[v.brand, v.model].filter(Boolean).join(" ")} · {formatDate(b.created_at)}</span></span><StatusBadge map={BUILD_STATUS} status={b.status} /></Link></li>); })}</ul>
                : <p className="text-sm text-muted-foreground">Inga byggnationer.</p>}
            </CardContent>
          </Card>
          {can(access, "standard_quotes.view") && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Delade standardofferter</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {((shared ?? []) as unknown as { id: string; sent_at: string; channel: string; standard_quote_versions: { id: string; version_no: number; status: string; title: string; fixed_price_ore: number; standard_quote_id: string }; quote_share_links: { revoked_at: string | null; view_count: number } | null }[]).map((r) => (
                  <Link key={r.id} href={`/standardofferter/${r.standard_quote_versions.standard_quote_id}?version=${r.standard_quote_versions.id}`} className="flex items-center gap-2 rounded-lg border p-2.5 text-sm hover:border-primary/40">
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.standard_quote_versions.title}</span><span className="text-xs text-muted-foreground">v{r.standard_quote_versions.version_no} · {formatDate(r.sent_at)} · {r.channel === "copy" ? "Kundkopia" : `${r.quote_share_links?.view_count ?? 0} visningar`}{r.quote_share_links?.revoked_at ? " · återkallad" : ""}</span></span>
                    <span className="tabular">{formatSEK(r.standard_quote_versions.fixed_price_ore, { decimals: false })}</span>
                    <StatusBadge map={SQ_STATUS} status={r.standard_quote_versions.status} />
                  </Link>
                ))}
                {!shared?.length && <p className="text-sm text-muted-foreground">Inga delade standardofferter.</p>}
              </CardContent>
            </Card>
          )}
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Kontaktuppgifter</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {c.email && <a href={`mailto:${c.email}`} className="flex items-center gap-2 hover:text-primary"><Mail className="size-4 text-muted-foreground" />{c.email}</a>}
              {c.phone && <a href={`tel:${c.phone}`} className="flex items-center gap-2 hover:text-primary"><Phone className="size-4 text-muted-foreground" />{c.phone}</a>}
              {(c.address || c.city) && <div className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 text-muted-foreground" /><span>{c.address}<br />{c.postal_code} {c.city}</span></div>}
              {Number(c.default_discount_percent) > 0 && <div>Standardrabatt: <strong>{formatNumber(c.default_discount_percent)} %</strong></div>}
              {c.internal_notes && <div className="flex items-start gap-2 rounded-md bg-amber-500/10 p-2"><StickyNote className="mt-0.5 size-4 text-amber-600" /><span className="whitespace-pre-line">{c.internal_notes}</span></div>}
            </CardContent>
          </Card>
          <ContactsPanel customerId={id} contacts={contacts ?? []} canEdit={canEdit} />
          <CustomerPricesPanel customerId={id} canEdit={canEdit} categories={categories ?? []} rows={(prices ?? []) as never} />
        </div>
      </div>
    </>
  );
}
