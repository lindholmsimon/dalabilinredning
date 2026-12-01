import Link from "next/link";
import { FilePlus2, PackagePlus, Wrench, BoxIcon, FileText, CheckCircle2, Coins, Hammer, Boxes, PackageCheck, Activity, Car } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatCard, EmptyState } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge, BUILD_STATUS } from "@/components/app/status";
import { formatSEK, formatDateTime, formatDate } from "@/lib/format";

export const metadata = { title: "Dashboard" };

interface Stats {
  active_quotes: number; sent_quotes: number; accepted_quotes: number; active_quote_value_ore: number; accepted_value_ore: number;
  builds_planned: number; builds_in_progress: number; builds_completed: number; articles: number; standard_quotes_published: number;
  top_models: { id: string; brand: string; model: string; count: number }[];
  top_articles: { id: string; name: string; article_number: string; count: number }[];
}

export default async function DashboardPage() {
  const access = await requireAccess();
  const supabase = await createClient();
  const [{ data: statsRaw }, { data: activity }, { data: builds }] = await Promise.all([
    supabase.rpc("dashboard_stats"),
    supabase.from("activity_logs").select("id, summary, created_at, action, profiles(full_name)").order("created_at", { ascending: false }).limit(10),
    supabase.from("builds").select("id, build_number, title, status, updated_at, registration_number, vehicle_snapshot").order("updated_at", { ascending: false }).limit(6),
  ]);
  const s = statsRaw as unknown as Stats;
  const firstName = (access.full_name || "").split(" ")[0];
  const maxModel = Math.max(1, ...(s?.top_models ?? []).map((m) => m.count));
  const maxArt = Math.max(1, ...(s?.top_articles ?? []).map((m) => m.count));

  return (
    <>
      <PageHeader
        title={`Hej${firstName ? " " + firstName : ""}!`}
        description="Översikt över offerter, byggnationer och register."
        actions={
          <>
            {can(access, "quotes.manage") && <Button asChild><Link href="/offerter/ny"><FilePlus2 /> Ny offert</Link></Button>}
            {can(access, "standard_quotes.edit") && <Button asChild variant="outline"><Link href="/standardofferter/ny"><PackagePlus /> Standardoffert</Link></Button>}
            {can(access, "builds.manage") && <Button asChild variant="outline"><Link href="/byggnationer/ny"><Wrench /> Byggnation</Link></Button>}
            {can(access, "articles.manage") && <Button asChild variant="outline"><Link href="/artiklar/ny"><BoxIcon /> Artikel</Link></Button>}
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        {can(access, "quotes.view") && <>
          <StatCard label="Aktiva offerter" value={s.active_quotes} hint={`${s.sent_quotes} skickade`} icon={FileText} href="/offerter?status=aktiva" />
          <StatCard label="Accepterade" value={s.accepted_quotes} hint={formatSEK(s.accepted_value_ore, { decimals: false })} icon={CheckCircle2} href="/offerter?status=accepted" />
          <StatCard label="Offertvärde (aktiva)" value={formatSEK(s.active_quote_value_ore, { decimals: false })} hint="exkl. moms" icon={Coins} href="/offerter?status=aktiva" />
        </>}
        <StatCard label="Pågående byggnationer" value={s.builds_in_progress} hint={`${s.builds_planned} planerade`} icon={Hammer} href="/byggnationer?status=in_progress" />
        <StatCard label="Slutförda byggnationer" value={s.builds_completed} icon={CheckCircle2} href="/byggnationer?status=completed" />
        <StatCard label="Artiklar" value={s.articles} icon={Boxes} href="/artiklar" />
        {can(access, "standard_quotes.view") && <StatCard label="Aktiva standardofferter" value={s.standard_quotes_published} icon={PackageCheck} href="/standardofferter" />}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Senaste byggnationer</CardTitle><Link className="text-sm text-primary hover:underline" href="/byggnationer">Visa alla</Link></CardHeader>
          <CardContent className="p-0">
            {builds?.length ? (
              <ul className="divide-y">
                {builds.map((b) => {
                  const v = b.vehicle_snapshot as { brand?: string; model?: string; generation?: string };
                  return (
                    <li key={b.id}>
                      <Link href={`/byggnationer/${b.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/40">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{b.title ?? b.build_number}</div>
                          <div className="truncate text-xs text-muted-foreground">{b.build_number} · {[v.brand, v.model, v.generation].filter(Boolean).join(" ")} {b.registration_number ? `· ${b.registration_number}` : ""}</div>
                        </div>
                        <StatusBadge map={BUILD_STATUS} status={b.status} />
                        <span className="hidden w-24 text-right text-xs text-muted-foreground sm:block">{formatDate(b.updated_at)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <div className="p-5"><EmptyState icon={Wrench} title="Inga byggnationer ännu" /></div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Activity className="size-4" /> Senaste aktivitet</CardTitle></CardHeader>
          <CardContent>
            <ol className="relative space-y-3 border-l pl-4">
              {(activity ?? []).map((a) => (
                <li key={a.id} className="text-sm">
                  <span className="absolute -left-[5px] mt-1.5 size-2 rounded-full bg-primary/60" />
                  <div className="leading-snug">{a.summary}</div>
                  <div className="text-xs text-muted-foreground">{formatDateTime(a.created_at)}{(a.profiles as { full_name: string } | null)?.full_name ? ` · ${(a.profiles as { full_name: string }).full_name}` : ""}</div>
                </li>
              ))}
              {!activity?.length && <li className="text-sm text-muted-foreground">Ingen aktivitet ännu.</li>}
            </ol>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Car className="size-4" /> Vanligaste fordonsmodellerna</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {(s.top_models ?? []).map((m) => (
              <Link key={m.id} href={`/fordon/${m.id}`} className="block text-sm hover:text-primary">
                <div className="flex justify-between"><span>{m.brand} {m.model}</span><span className="tabular text-muted-foreground">{m.count}</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-primary" style={{ width: `${(m.count / maxModel) * 100}%` }} /></div>
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="flex items-center gap-2"><Boxes className="size-4" /> Mest använda artiklarna</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {(s.top_articles ?? []).map((a) => (
              <Link key={a.id} href={`/artiklar/${a.id}`} className="block text-sm hover:text-primary">
                <div className="flex justify-between gap-2"><span className="truncate">{a.name}</span><span className="tabular text-muted-foreground">{a.count}</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-amber-500" style={{ width: `${(a.count / maxArt) * 100}%` }} /></div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
