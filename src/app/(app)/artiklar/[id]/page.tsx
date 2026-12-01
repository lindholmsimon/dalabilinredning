import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatSEK, formatNumber } from "@/lib/format";
import { ArticleForm } from "../article-form";
import { loadArticleFormData } from "../form-data";
import { CompatibilityEditor, DocumentsPanel, HeaderActions } from "./client";

export default async function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const access = await requireAccess("articles.view");
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: a }, { data: cost }, { data: docs }, { data: compat }, { data: brands }, formData, { data: usageQ }, { data: usageB }] = await Promise.all([
    supabase.from("articles").select("*").eq("id", id).single(),
    supabase.from("article_costs").select("purchase_price_ore, updated_at").eq("article_id", id).maybeSingle(),
    supabase.from("article_documents").select("id, name, storage_path, url, doc_type, created_at").eq("article_id", id).order("created_at"),
    supabase.from("article_vehicle_compatibility").select("id, brand_id, model_id, generation_id, status, note, verified_at, profiles(full_name)").eq("article_id", id),
    supabase.from("vehicle_brands").select("id, name, vehicle_models(id, name, vehicle_generations(id, name, year_from, year_to))").eq("archived", false).order("name"),
    loadArticleFormData(),
    can(access, "quotes.view") ? supabase.from("quote_items").select("id, unit_price_ore, quantity, quote_versions(quote_id, version_no, quotes!quote_versions_quote_id_fkey(quote_number, status))").eq("article_id", id).order("created_at", { ascending: false }).limit(10) : Promise.resolve({ data: [] as never[] }),
    supabase.from("vehicle_installed_items").select("build_id, build_number, quantity, unit_price_ore, completed_at, model_id").eq("article_id", id).order("completed_at", { ascending: false }).limit(10),
  ]);
  if (!a) notFound();
  const canEdit = can(access, "articles.manage");
  const brandTree = (brands ?? []) as unknown as { id: string; name: string; vehicle_models: { id: string; name: string; vehicle_generations: { id: string; name: string; year_from: number | null; year_to: number | null }[] }[] }[];
  const modelName = (mid: string | null) => { for (const b of brandTree) for (const m of b.vehicle_models) if (m.id === mid) return `${b.name} ${m.name}`; return "–"; };

  return (
    <>
      <PageHeader back={{ href: "/artiklar", label: "Artikelregister" }} title={a.name}
        description={<span className="font-mono">{a.article_number}</span>}
        badge={a.archived ? <Badge variant="outline">Arkiverad</Badge> : a.is_universal ? <Badge variant="secondary">Universell</Badge> : <Badge variant="blue">Modellspecifik</Badge>}
        actions={canEdit && <HeaderActions id={a.id} />}
      />
      <ArticleForm canEdit={canEdit} canViewCosts={access.can_view_costs} categories={formData.categories} suppliers={formData.suppliers}
        initial={{ ...a, vat_rate: Number(a.vat_rate), purchase_price_ore: cost?.purchase_price_ore ?? null }} />
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <CompatibilityEditor articleId={a.id} canEdit={canEdit} brands={brandTree}
            rows={(compat ?? []).map((c) => ({ brand_id: c.brand_id, model_id: c.model_id, generation_id: c.generation_id, status: c.status as "unknown", note: c.note, verified_by_name: (c.profiles as { full_name: string } | null)?.full_name ?? null, verified_at: c.verified_at }))} />
          <Card>
            <CardHeader><CardTitle>Monteringshistorik</CardTitle><CardDescription>Faktiskt monterad i färdiga byggnationer. Historik räknas inte automatiskt som bekräftad kompatibilitet.</CardDescription></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {(usageB ?? []).map((u, i) => (
                <div key={i} className="flex items-center justify-between gap-2">
                  <Link href={`/byggnationer/${u.build_id}`} className="hover:text-primary">{u.build_number} · {modelName(u.model_id)}</Link>
                  <span className="text-muted-foreground">{formatNumber(u.quantity)} st · {formatDate(u.completed_at)}</span>
                </div>
              ))}
              {!usageB?.length && <p className="text-muted-foreground">Inte monterad i någon färdig byggnation ännu.</p>}
            </CardContent>
          </Card>
          {can(access, "quotes.view") && (
            <Card>
              <CardHeader><CardTitle>Senast i offerter</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {((usageQ ?? []) as unknown as { id: string; unit_price_ore: number; quantity: number; quote_versions: { quote_id: string; version_no: number; quotes: { quote_number: string; status: string } } }[]).map((u) => (
                  <div key={u.id} className="flex items-center justify-between gap-2">
                    <Link href={`/offerter/${u.quote_versions.quote_id}`} className="hover:text-primary">{u.quote_versions.quotes.quote_number} v{u.quote_versions.version_no}</Link>
                    <span className="tabular text-muted-foreground">{formatNumber(u.quantity)} × {formatSEK(u.unit_price_ore)}</span>
                  </div>
                ))}
                {!usageQ?.length && <p className="text-muted-foreground">Inte använd i någon offert ännu.</p>}
              </CardContent>
            </Card>
          )}
        </div>
        <DocumentsPanel articleId={a.id} canEdit={canEdit} docs={docs ?? []} />
      </div>
    </>
  );
}
