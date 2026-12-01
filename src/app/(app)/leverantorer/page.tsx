import Link from "next/link";
import { Truck, Globe } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/app/page-header";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { SupplierButton } from "./client";

export const metadata = { title: "Leverantörer" };

export default async function SuppliersPage() {
  const access = await requireAccess("suppliers.view");
  const supabase = await createClient();
  const { data } = await supabase.from("suppliers").select("id, name, contact_person, email, phone, website, customer_number, archived, articles(count)").order("name");
  type Row = { id: string; name: string; contact_person: string | null; email: string | null; phone: string | null; website: string | null; customer_number: string | null; archived: boolean; articles: { count: number }[] };
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <PageHeader title="Leverantörer" description={`${rows.length} leverantörer`} actions={can(access, "suppliers.manage") && <SupplierButton />} />
      {!rows.length ? <EmptyState icon={Truck} title="Inga leverantörer" /> : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <THead><TR><TH>Leverantör</TH><TH className="hidden md:table-cell">Kontaktperson</TH><TH className="hidden lg:table-cell">Kontakt</TH><TH className="hidden sm:table-cell">Kundnummer</TH><TH className="text-right">Artiklar</TH></TR></THead>
            <TBody>{rows.map((s) => (
              <TR key={s.id} className={s.archived ? "opacity-60" : ""}>
                <TD><Link href={`/leverantorer/${s.id}`} className="font-medium hover:text-primary">{s.name}</Link>{s.website && <a href={s.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"><Globe className="size-3" />{s.website.replace(/^https?:\/\//, "")}</a>}</TD>
                <TD className="hidden md:table-cell">{s.contact_person ?? "–"}</TD>
                <TD className="hidden lg:table-cell text-muted-foreground">{s.email ?? "–"}<div className="text-xs">{s.phone}</div></TD>
                <TD className="hidden sm:table-cell font-mono text-xs">{s.customer_number ?? "–"}</TD>
                <TD className="text-right tabular">{s.articles[0]?.count ?? 0}</TD>
              </TR>))}
            </TBody>
          </Table>
        </div>
      )}
    </>
  );
}
