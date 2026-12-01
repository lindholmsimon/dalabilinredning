import Link from "next/link";
import { Users, Store, Building2, User } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/app/page-header";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CUSTOMER_TYPE } from "@/components/app/status";
import { formatNumber } from "@/lib/format";
import { SearchInput } from "../artiklar/list-client";
import { CustomerTypeTabs, NewCustomerButton } from "./client";

export const metadata = { title: "Kunder & återförsäljare" };
const ICON = { dealer: Store, company: Building2, private: User } as Record<string, typeof Store>;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; typ?: string; visa?: string }> }) {
  const access = await requireAccess("customers.view");
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("customers").select("id, name, customer_type, org_number, city, email, phone, default_discount_percent, archived, customer_contacts(count), quotes(count), builds(count)").order("name").limit(500);
  if (sp.typ) q = q.eq("customer_type", sp.typ);
  q = sp.visa === "arkiverade" ? q.eq("archived", true) : q.eq("archived", false);
  const t = sp.q?.trim().replace(/[%_,()]/g, "");
  if (t) q = q.or(`name.ilike.%${t}%,org_number.ilike.%${t}%,city.ilike.%${t}%,email.ilike.%${t}%`);
  const { data } = await q;
  type Row = { id: string; name: string; customer_type: string; org_number: string | null; city: string | null; email: string | null; phone: string | null; default_discount_percent: number; customer_contacts: { count: number }[]; quotes: { count: number }[]; builds: { count: number }[] };
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <PageHeader title="Kunder & återförsäljare" description={`${rows.length} kunder`} actions={can(access, "customers.manage") && <NewCustomerButton />} />
      <div className="flex flex-wrap items-center gap-2"><CustomerTypeTabs current={sp.typ ?? ""} /><div className="ml-auto"><SearchInput placeholder="Sök namn, orgnr, ort…" /></div></div>
      {!rows.length ? <div className="mt-4"><EmptyState icon={Users} title="Inga kunder" /></div> : (
        <div className="mt-4 overflow-hidden rounded-xl border bg-card">
          <Table>
            <THead><TR><TH>Kund</TH><TH>Typ</TH><TH className="hidden md:table-cell">Ort</TH><TH className="hidden lg:table-cell">Kontakt</TH><TH className="hidden text-right sm:table-cell">Rabatt</TH><TH className="text-right">Offerter</TH><TH className="hidden text-right sm:table-cell">Byggnationer</TH></TR></THead>
            <TBody>{rows.map((c) => { const Icon = ICON[c.customer_type] ?? Building2; return (
              <TR key={c.id}>
                <TD><Link href={`/kunder/${c.id}`} className="flex items-center gap-2 font-medium hover:text-primary"><Icon className="size-4 text-muted-foreground" />{c.name}</Link>{c.org_number && <div className="pl-6 text-xs text-muted-foreground">{c.org_number}</div>}</TD>
                <TD><Badge variant={c.customer_type === "dealer" ? "blue" : c.customer_type === "company" ? "secondary" : "gray"}>{CUSTOMER_TYPE[c.customer_type]}</Badge></TD>
                <TD className="hidden md:table-cell">{c.city ?? "–"}</TD>
                <TD className="hidden lg:table-cell text-muted-foreground">{c.email ?? c.phone ?? "–"}<div className="text-xs">{c.customer_contacts[0]?.count ?? 0} kontaktpersoner</div></TD>
                <TD className="hidden text-right sm:table-cell tabular">{Number(c.default_discount_percent) ? `${formatNumber(c.default_discount_percent)} %` : "–"}</TD>
                <TD className="text-right tabular">{c.quotes[0]?.count ?? 0}</TD>
                <TD className="hidden text-right sm:table-cell tabular">{c.builds[0]?.count ?? 0}</TD>
              </TR>); })}
            </TBody>
          </Table>
        </div>
      )}
    </>
  );
}
