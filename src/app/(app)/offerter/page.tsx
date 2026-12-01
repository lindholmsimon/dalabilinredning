import Link from "next/link";
import { Plus, FileText } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge, QUOTE_STATUS } from "@/components/app/status";
import { formatDate, formatSEK } from "@/lib/format";
import { SearchInput, Pager } from "../artiklar/list-client";
import { StatusTabs, QuoteRowActions } from "./list-client";

export const metadata = { title: "Offerter" };
const PAGE = 30;

export default async function QuotesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const access = await requireAccess("quotes.view");
  const sp = await searchParams;
  const supabase = await createClient();
  const page = Math.max(1, Number(sp.sida ?? 1));
  let q = supabase.from("quotes")
    .select("id, quote_number, title, status, created_at, valid_until, registration_number, is_test_data, customers(name), vehicle_models(name, vehicle_brands(name)), vehicle_generations(name), quote_versions!quotes_current_version_fk(version_no, net_ore, total_ore, locked), profiles(full_name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  const st = sp.status ?? "aktiva";
  if (st === "aktiva") q = q.in("status", ["draft", "sent"]);
  else if (st !== "alla") q = q.eq("status", st);
  if (st !== "archived" && st !== "alla") q = q.neq("status", "archived");
  const term = sp.q?.trim().replace(/[%_,()]/g, "");
  if (term) {
    const { data: custs } = await supabase.from("customers").select("id").ilike("name", `%${term}%`).limit(50);
    const ids = (custs ?? []).map((c) => c.id);
    q = q.or([`quote_number.ilike.%${term}%`, `title.ilike.%${term}%`, `registration_number.ilike.%${term}%`, ...(ids.length ? [`customer_id.in.(${ids.join(",")})`] : [])].join(","));
  }
  const { data, count } = await q;
  type Row = { id: string; quote_number: string; title: string | null; status: string; created_at: string; valid_until: string | null; registration_number: string | null; customers: { name: string } | null; vehicle_models: { name: string; vehicle_brands: { name: string } } | null; vehicle_generations: { name: string } | null; quote_versions: { version_no: number; net_ore: number; total_ore: number; locked: boolean } | null; profiles: { full_name: string } | null };
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <PageHeader title="Offerter" description={`${count ?? 0} offerter`} actions={can(access, "quotes.manage") && <Button asChild><Link href="/offerter/ny"><Plus /> Ny offert</Link></Button>} />
      <div className="flex flex-wrap items-center gap-2">
        <StatusTabs current={st} />
        <div className="ml-auto"><SearchInput placeholder="Sök nummer, kund, rubrik, regnr…" /></div>
      </div>
      {rows.length === 0 ? <div className="mt-4"><EmptyState icon={FileText} title="Inga offerter" description="Skapa en ny offert eller ändra filtret." /></div> : (
        <div className="mt-4 overflow-hidden rounded-xl border bg-card">
          <Table>
            <THead><TR><TH>Offert</TH><TH>Kund</TH><TH className="hidden md:table-cell">Fordon</TH><TH>Status</TH><TH className="text-right">Belopp exkl. moms</TH><TH className="hidden lg:table-cell">Skapad</TH><TH className="hidden xl:table-cell">Giltig till</TH><TH className="w-10" /></TR></THead>
            <TBody>
              {rows.map((r) => (
                <TR key={r.id}>
                  <TD><Link href={`/offerter/${r.id}`} className="font-medium hover:text-primary">{r.quote_number}</Link>{r.quote_versions && r.quote_versions.version_no > 1 && <span className="ml-1 text-xs text-muted-foreground">v{r.quote_versions.version_no}</span>}<div className="max-w-[220px] truncate text-xs text-muted-foreground">{r.title ?? "–"}</div></TD>
                  <TD className="max-w-[200px] truncate">{r.customers?.name ?? <span className="text-muted-foreground">Ingen kund</span>}</TD>
                  <TD className="hidden md:table-cell">{r.vehicle_models ? `${r.vehicle_models.vehicle_brands.name} ${r.vehicle_models.name}` : "–"}<div className="text-xs text-muted-foreground">{[r.vehicle_generations?.name, r.registration_number].filter(Boolean).join(" · ")}</div></TD>
                  <TD><StatusBadge map={QUOTE_STATUS} status={r.status} /></TD>
                  <TD className="text-right tabular font-medium">{formatSEK(r.quote_versions?.net_ore)}</TD>
                  <TD className="hidden lg:table-cell text-muted-foreground">{formatDate(r.created_at)}<div className="text-xs">{r.profiles?.full_name ?? ""}</div></TD>
                  <TD className="hidden xl:table-cell text-muted-foreground">{formatDate(r.valid_until)}</TD>
                  <TD>{can(access, "quotes.manage") && <QuoteRowActions id={r.id} status={r.status} />}</TD>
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
