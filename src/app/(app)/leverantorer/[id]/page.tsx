import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, Phone, Globe, StickyNote, MapPin } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { formatSEK } from "@/lib/format";
import { SupplierButton } from "../client";

export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const access = await requireAccess("suppliers.view");
  const { id } = await params;
  const supabase = await createClient();
  const { data: s } = await supabase.from("suppliers").select("*").eq("id", id).single();
  if (!s) notFound();
  const { data: arts } = await supabase.from("articles").select("id, name, article_number, supplier_article_number, sale_price_ore, archived" + (access.can_view_costs ? ", article_costs(purchase_price_ore)" : "")).eq("supplier_id", id).order("name");
  type A = { id: string; name: string; article_number: string; supplier_article_number: string | null; sale_price_ore: number; archived: boolean; article_costs?: { purchase_price_ore: number } | null };
  const list = (arts ?? []) as unknown as A[];
  return (
    <>
      <PageHeader back={{ href: "/leverantorer", label: "Leverantörer" }} title={s.name} badge={s.archived ? <Badge variant="outline">Arkiverad</Badge> : undefined}
        description={s.customer_number ? `Vårt kundnummer: ${s.customer_number}` : undefined}
        actions={can(access, "suppliers.manage") && <SupplierButton initial={s} />} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Kopplade artiklar ({list.length})</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <THead><TR><TH>Artikel</TH><TH>Lev. artikelnr</TH>{access.can_view_costs && <TH className="text-right">Inköp</TH>}<TH className="text-right">Försäljning</TH></TR></THead>
              <TBody>{list.map((a) => (
                <TR key={a.id} className={a.archived ? "opacity-60" : ""}>
                  <TD><Link href={`/artiklar/${a.id}`} className="font-medium hover:text-primary">{a.name}</Link><div className="font-mono text-xs text-muted-foreground">{a.article_number}</div></TD>
                  <TD className="font-mono text-xs">{a.supplier_article_number ?? "–"}</TD>
                  {access.can_view_costs && <TD className="text-right tabular">{formatSEK(a.article_costs?.purchase_price_ore)}</TD>}
                  <TD className="text-right tabular">{formatSEK(a.sale_price_ore)}</TD>
                </TR>))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Kontakt</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {s.contact_person && <div className="font-medium">{s.contact_person}</div>}
            {s.email && <a href={`mailto:${s.email}`} className="flex items-center gap-2 hover:text-primary"><Mail className="size-4 text-muted-foreground" />{s.email}</a>}
            {s.phone && <a href={`tel:${s.phone}`} className="flex items-center gap-2 hover:text-primary"><Phone className="size-4 text-muted-foreground" />{s.phone}</a>}
            {s.website && <a href={s.website} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-primary"><Globe className="size-4 text-muted-foreground" />{s.website}</a>}
            {s.address && <div className="flex items-center gap-2"><MapPin className="size-4 text-muted-foreground" />{s.address}</div>}
            {s.internal_notes && <div className="flex items-start gap-2 rounded-md bg-amber-500/10 p-2"><StickyNote className="mt-0.5 size-4 text-amber-600" /><span className="whitespace-pre-line">{s.internal_notes}</span></div>}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
