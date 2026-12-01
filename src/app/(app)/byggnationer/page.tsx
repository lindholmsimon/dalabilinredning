import Link from "next/link";
import { Plus, Wrench } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge, BUILD_STATUS } from "@/components/app/status";
import { formatDate, formatMinutes, formatSEK } from "@/lib/format";
import { SearchInput, Pager } from "../artiklar/list-client";
import { BuildTabs } from "./tabs";

export const metadata = { title: "Byggnationer" };
const PAGE = 30;

export default async function BuildsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const access = await requireAccess();
  const sp = await searchParams;
  const supabase = await createClient();
  const page = Math.max(1, Number(sp.sida ?? 1));
  let q = supabase.from("builds")
    .select("id, build_number, title, status, model_year, registration_number, start_date, end_date, estimated_minutes, actual_minutes, sale_price_ore, vehicle_snapshot, customers(name), mechanic:profiles!builds_mechanic_id_fkey(full_name)", { count: "exact" })
    .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  const st = sp.status ?? "aktiva";
  if (st === "aktiva") q = q.in("status", ["planned", "in_progress"]);
  else if (st !== "alla") q = q.eq("status", st);
  if (sp.mina) q = q.eq("mechanic_id", access.user_id);
  const term = sp.q?.trim().replace(/[%_,()]/g, "");
  if (term) q = q.or(`build_number.ilike.%${term}%,title.ilike.%${term}%,registration_number.ilike.%${term}%,vin.ilike.%${term}%`);
  const { data, count } = await q;
  type Row = { id: string; build_number: string; title: string | null; status: string; model_year: number | null; registration_number: string | null; start_date: string | null; end_date: string | null; estimated_minutes: number; actual_minutes: number | null; sale_price_ore: number; vehicle_snapshot: { brand?: string; model?: string; generation?: string }; customers: { name: string } | null; mechanic: { full_name: string } | null };
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <PageHeader title="Byggnationer" description={`${count ?? 0} byggnationer`} actions={can(access, "builds.manage") && <Button asChild><Link href="/byggnationer/ny"><Plus /> Ny byggnation</Link></Button>} />
      <div className="flex flex-wrap items-center gap-2">
        <BuildTabs current={st} mine={!!sp.mina} showMine={can(access, "builds.assigned")} />
        <div className="ml-auto"><SearchInput placeholder="Sök nummer, regnr, rubrik…" /></div>
      </div>
      {!rows.length ? <div className="mt-4"><EmptyState icon={Wrench} title="Inga byggnationer" /></div> : (
        <div className="mt-4 overflow-hidden rounded-xl border bg-card">
          <Table>
            <THead><TR><TH>Byggnation</TH><TH>Fordon</TH><TH className="hidden md:table-cell">Kund</TH><TH>Status</TH><TH className="hidden lg:table-cell">Montör</TH><TH className="hidden md:table-cell">Datum</TH><TH className="hidden text-right lg:table-cell">Tid</TH><TH className="hidden text-right xl:table-cell">Pris</TH></TR></THead>
            <TBody>
              {rows.map((b) => (
                <TR key={b.id}>
                  <TD><Link href={`/byggnationer/${b.id}`} className="font-medium hover:text-primary">{b.title ?? b.build_number}</Link><div className="text-xs text-muted-foreground">{b.build_number}</div></TD>
                  <TD>{[b.vehicle_snapshot.brand, b.vehicle_snapshot.model].filter(Boolean).join(" ") || "–"}<div className="text-xs text-muted-foreground">{[b.vehicle_snapshot.generation, b.model_year, b.registration_number].filter(Boolean).join(" · ")}</div></TD>
                  <TD className="hidden md:table-cell">{b.customers?.name ?? "–"}</TD>
                  <TD><StatusBadge map={BUILD_STATUS} status={b.status} /></TD>
                  <TD className="hidden lg:table-cell text-muted-foreground">{b.mechanic?.full_name ?? "Ej tilldelad"}</TD>
                  <TD className="hidden md:table-cell text-muted-foreground">{formatDate(b.start_date)}{b.end_date ? ` – ${formatDate(b.end_date)}` : ""}</TD>
                  <TD className="hidden text-right lg:table-cell whitespace-nowrap">{formatMinutes(b.actual_minutes ?? b.estimated_minutes)}{!b.actual_minutes && <span className="text-xs text-muted-foreground"> (ber.)</span>}</TD>
                  <TD className="hidden text-right xl:table-cell tabular">{formatSEK(b.sale_price_ore, { decimals: false })}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      )}
      <Pager page={page} total={count ?? 0} pageSize={PAGE} />
    </>
  );
}
