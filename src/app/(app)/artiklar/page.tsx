import Link from "next/link";
import { Plus, Upload, Boxes } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ProductImage } from "@/components/app/vehicle-image";
import { formatSEK, formatPercent, formatMinutes } from "@/lib/format";
import { articleProfit } from "@/lib/pricing";
import { ArticleToolbar, ArticleRowActions, Pager } from "./list-client";

export const metadata = { title: "Artikelregister" };
const PAGE = 50;

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const access = await requireAccess("articles.view");
  const sp = await searchParams;
  const supabase = await createClient();
  const page = Math.max(1, Number(sp.sida ?? 1));
  const costs = access.can_view_costs;

  let q = supabase.from("articles")
    .select("id, article_number, supplier_article_number, name, sale_price_ore, unit, est_install_minutes, image_url, is_universal, is_labor, archived, category_id, article_categories!articles_category_id_fkey(name), sub:article_categories!articles_subcategory_id_fkey(name), suppliers(name)" + (costs ? ", article_costs(purchase_price_ore)" : ""), { count: "exact" })
    .order("article_number")
    .range((page - 1) * PAGE, page * PAGE - 1);
  const term = sp.q?.trim().replace(/[%_,()]/g, "");
  if (term) q = q.or(`name.ilike.%${term}%,article_number.ilike.%${term}%,supplier_article_number.ilike.%${term}%,description.ilike.%${term}%`);
  if (sp.kategori) q = q.or(`category_id.eq.${sp.kategori},subcategory_id.eq.${sp.kategori}`);
  if (sp.leverantor) q = q.eq("supplier_id", sp.leverantor);
  if (sp.typ === "universell") q = q.eq("is_universal", true);
  if (sp.typ === "modellspecifik") q = q.eq("is_universal", false);
  q = sp.status === "arkiverade" ? q.eq("archived", true) : sp.status === "alla" ? q : q.eq("archived", false);

  const [{ data, count, error }, { data: categories }, { data: suppliers }] = await Promise.all([
    q,
    supabase.from("article_categories").select("id, name, parent_id").eq("archived", false).order("sort_order"),
    supabase.from("suppliers").select("id, name").eq("archived", false).order("name"),
  ]);
  if (error) throw new Error(error.message);
  type Row = { id: string; article_number: string; supplier_article_number: string | null; name: string; sale_price_ore: number; unit: string; est_install_minutes: number; image_url: string | null; is_universal: boolean; is_labor: boolean; archived: boolean; article_categories: { name: string } | null; sub: { name: string } | null; suppliers: { name: string } | null; article_costs?: { purchase_price_ore: number } | null };
  const rows = (data ?? []) as unknown as Row[];
  const exportQuery = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "sida") as [string, string][]).toString();

  return (
    <>
      <PageHeader title="Artikelregister" description={`${count ?? 0} artiklar`}
        actions={can(access, "articles.manage") && <>
          <Button asChild variant="outline"><Link href="/artiklar/import"><Upload /> Importera</Link></Button>
          <Button asChild><Link href="/artiklar/ny"><Plus /> Ny artikel</Link></Button>
        </>}
      />
      <ArticleToolbar categories={categories ?? []} suppliers={suppliers ?? []} exportQuery={exportQuery} />
      {rows.length === 0 ? <EmptyState icon={Boxes} title="Inga artiklar matchar" description="Ändra filter eller skapa en ny artikel." /> : (
        <div className="mt-4 overflow-hidden rounded-xl border bg-card">
          <Table>
            <THead><TR>
              <TH className="w-12" /><TH>Artikel</TH><TH className="hidden md:table-cell">Kategori</TH><TH className="hidden xl:table-cell">Leverantör</TH>
              {costs && <TH className="text-right">Inköp</TH>}<TH className="text-right">Försäljning</TH>
              {costs && <TH className="hidden text-right lg:table-cell">TB</TH>}{costs && <TH className="hidden text-right lg:table-cell">Marginal</TH>}
              <TH className="hidden text-right md:table-cell">Montering</TH><TH className="w-10" />
            </TR></THead>
            <TBody>
              {rows.map((a) => {
                const cost = a.article_costs?.purchase_price_ore ?? null;
                const p = costs ? articleProfit(a.sale_price_ore, cost) : null;
                return (
                  <TR key={a.id} className={a.archived ? "opacity-60" : ""}>
                    <TD className="py-1.5"><div className="size-10 overflow-hidden rounded-md border"><ProductImage src={a.image_url} alt={a.name} /></div></TD>
                    <TD>
                      <Link href={`/artiklar/${a.id}`} className="font-medium hover:text-primary">{a.name}</Link>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="font-mono">{a.article_number}</span>
                        {a.supplier_article_number && <span>· Lev: {a.supplier_article_number}</span>}
                        {a.is_universal ? <Badge variant="secondary">Universell</Badge> : <Badge variant="blue">Modellspecifik</Badge>}
                        {a.archived && <Badge variant="outline">Arkiverad</Badge>}
                      </div>
                    </TD>
                    <TD className="hidden md:table-cell">{a.article_categories?.name ?? "–"}{a.sub && <div className="text-xs text-muted-foreground">{a.sub.name}</div>}</TD>
                    <TD className="hidden xl:table-cell text-muted-foreground">{a.suppliers?.name ?? "–"}</TD>
                    {costs && <TD className="text-right tabular text-muted-foreground">{formatSEK(cost)}</TD>}
                    <TD className="text-right tabular font-medium">{formatSEK(a.sale_price_ore)}<div className="text-xs font-normal text-muted-foreground">/{a.unit}</div></TD>
                    {costs && <TD className="hidden text-right tabular lg:table-cell">{p ? formatSEK(p.contribution_ore) : "–"}</TD>}
                    {costs && <TD className="hidden text-right tabular lg:table-cell">{p ? formatPercent(p.margin_percent) : "–"}</TD>}
                    <TD className="hidden text-right md:table-cell text-muted-foreground">{a.est_install_minutes ? formatMinutes(a.est_install_minutes) : "–"}</TD>
                    <TD>{can(access, "articles.manage") && <ArticleRowActions id={a.id} archived={a.archived} />}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </div>
      )}
      <Pager page={page} total={count ?? 0} pageSize={PAGE} />
    </>
  );
}
