import Link from "next/link";
import { Plus, PackageCheck, Users } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, SQ_STATUS } from "@/components/app/status";
import { formatSEK, formatDate } from "@/lib/format";
import { SearchInput } from "../artiklar/list-client";

export const metadata = { title: "Standardofferter" };

export default async function StandardQuotesPage({ searchParams }: { searchParams: Promise<{ q?: string; visa?: string }> }) {
  const access = await requireAccess("standard_quotes.view");
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("standard_quotes").select("id, name, archived, updated_at, vehicle_brands(name), vehicle_models(name, vehicle_type), vehicle_generations(name, year_from, year_to), standard_quote_versions(id, version_no, status, fixed_price_ore, published_at, quote_recipients(count))").order("name");
  if (sp.visa !== "arkiverade") q = q.eq("archived", false); else q = q.eq("archived", true);
  if (sp.q) q = q.ilike("name", `%${sp.q.replace(/[%_]/g, "")}%`);
  const { data } = await q;
  type V = { id: string; version_no: number; status: string; fixed_price_ore: number; published_at: string | null; quote_recipients: { count: number }[] };
  type Row = { id: string; name: string; archived: boolean; vehicle_brands: { name: string } | null; vehicle_models: { name: string; vehicle_type: string | null } | null; vehicle_generations: { name: string; year_from: number | null; year_to: number | null } | null; standard_quote_versions: V[] };
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <PageHeader title="Standardofferter" description="Låsta, versionshanterade offertpaket som kan delas med obegränsat antal återförsäljare."
        actions={can(access, "standard_quotes.edit") && <Button asChild><Link href="/standardofferter/ny"><Plus /> Ny standardoffert</Link></Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput placeholder="Sök standardoffert…" />
        <Link href={sp.visa === "arkiverade" ? "/standardofferter" : "/standardofferter?visa=arkiverade"} className="text-sm text-primary hover:underline">{sp.visa === "arkiverade" ? "Visa aktiva" : "Visa arkiverade"}</Link>
      </div>
      {!rows.length ? <EmptyState icon={PackageCheck} title="Inga standardofferter" /> : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((r) => {
            const versions = [...r.standard_quote_versions].sort((a, b) => b.version_no - a.version_no);
            const pub = versions.find((v) => v.status === "published");
            const draft = versions.find((v) => v.status === "draft");
            const recipients = versions.reduce((s, v) => s + (v.quote_recipients[0]?.count ?? 0), 0);
            return (
              <Link key={r.id} href={`/standardofferter/${r.id}`} className="group flex flex-col rounded-xl border bg-card p-5 shadow-xs transition hover:border-primary/40 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold leading-snug group-hover:text-primary">{r.name}</div>
                    <div className="mt-0.5 text-sm text-muted-foreground">{[r.vehicle_brands?.name, r.vehicle_models?.name, r.vehicle_generations?.name].filter(Boolean).join(" · ") || "Alla fordon"}</div>
                  </div>
                  <StatusBadge map={SQ_STATUS} status={pub ? "published" : draft ? "draft" : "archived"} />
                </div>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <div>
                    <div className="text-2xl font-semibold tabular">{pub ? formatSEK(pub.fixed_price_ore, { decimals: false }) : "–"}</div>
                    <div className="text-xs text-muted-foreground">exkl. moms{pub ? ` · v${pub.version_no} publicerad ${formatDate(pub.published_at)}` : ""}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {draft && <Badge variant="gray">Utkast v{draft.version_no}</Badge>}
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><Users className="size-3.5" /> {recipients} mottagare</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
