import Link from "next/link";
import { notFound } from "next/navigation";
import { FilePlus2, Wrench, FileText, PackageCheck, Boxes, Clock, Images, Link2 } from "lucide-react";
import { requireAccess, can } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge, BUILD_STATUS, QUOTE_STATUS, COMPAT_STATUS } from "@/components/app/status";
import { VehicleImage } from "@/components/app/vehicle-image";
import { QuoteFromBuildButton } from "@/components/app/quote-from-build";
import { formatDate, formatMinutes, formatNumber, formatSEK } from "@/lib/format";
import { ModelImageEditor, KnowledgeSection, GenerationFilter } from "./client";

export default async function ModelPage({ params, searchParams }: { params: Promise<{ modelId: string }>; searchParams: Promise<{ gen?: string; year?: string }> }) {
  const access = await requireAccess("vehicles.view");
  const { modelId } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const gen = sp.gen || null;
  const year = sp.year ? Number(sp.year) : null;

  const { data: model } = await supabase.from("vehicle_models")
    .select("id, name, vehicle_type, image_url, description, brand_id, vehicle_brands(name), vehicle_generations(id, name, year_from, year_to, archived)")
    .eq("id", modelId).single();
  if (!model) notFound();
  const brand = (model.vehicle_brands as { name: string } | null)?.name ?? "";
  const gens = (model.vehicle_generations as { id: string; name: string; year_from: number | null; year_to: number | null; archived: boolean }[])
    .filter((g) => !g.archived).sort((a, b) => (a.year_from ?? 0) - (b.year_from ?? 0));

  let buildsQ = supabase.from("builds").select("id, build_number, title, status, model_year, registration_number, estimated_minutes, actual_minutes, completed_at, generation_id, customers(name)").eq("model_id", modelId).order("created_at", { ascending: false });
  if (gen) buildsQ = buildsQ.eq("generation_id", gen);
  if (year) buildsQ = buildsQ.eq("model_year", year);

  const canQuotes = can(access, "quotes.view");
  let quotesQ = supabase.from("quotes").select("id, quote_number, title, status, created_at, customers(name), quote_versions!quotes_current_version_fk(net_ore)").eq("model_id", modelId).order("created_at", { ascending: false }).limit(15);
  if (gen) quotesQ = quotesQ.eq("generation_id", gen);
  if (year) quotesQ = quotesQ.eq("model_year", year);

  let sqQ = supabase.from("standard_quotes").select("id, name, generation_id, standard_quote_versions(id, version_no, status, fixed_price_ore)").eq("model_id", modelId).eq("archived", false);
  if (gen) sqQ = sqQ.or(`generation_id.eq.${gen},generation_id.is.null`);

  let compatQ = supabase.from("article_vehicle_compatibility").select("id, status, note, generation_id, articles(id, name, article_number, sale_price_ore, archived)").eq("model_id", modelId);
  if (gen) compatQ = compatQ.or(`generation_id.eq.${gen},generation_id.is.null`);

  let kQ = supabase.from("vehicle_knowledge_entries").select("id, kind, title, body, solution, generation_id, created_at, created_by, profiles(full_name)").eq("model_id", modelId).order("created_at", { ascending: false });
  if (gen) kQ = kQ.or(`generation_id.eq.${gen},generation_id.is.null`);

  const [{ data: builds }, quotesRes, sqRes, { data: stats }, { data: combos }, { data: compat }, { data: knowledge }] = await Promise.all([
    buildsQ,
    canQuotes ? quotesQ : Promise.resolve({ data: [] as never[] }),
    can(access, "standard_quotes.view") ? sqQ : Promise.resolve({ data: [] as never[] }),
    supabase.rpc("vehicle_article_stats", { p_model_id: modelId, p_generation_id: gen ?? undefined, p_model_year: year ?? undefined }),
    supabase.rpc("vehicle_article_combinations", { p_model_id: modelId, p_generation_id: gen ?? undefined }),
    compatQ,
    kQ,
  ]);
  const quotes = (quotesRes.data ?? []) as unknown as { id: string; quote_number: string; title: string | null; status: string; created_at: string; customers: { name: string } | null; quote_versions: { net_ore: number } | null }[];
  const sqs = (sqRes.data ?? []) as unknown as { id: string; name: string; standard_quote_versions: { id: string; version_no: number; status: string; fixed_price_ore: number }[] }[];

  const buildIds = (builds ?? []).map((b) => b.id);
  const { data: images } = buildIds.length
    ? await supabase.from("build_images").select("id, storage_path, caption, category, build_id").in("build_id", buildIds).order("created_at", { ascending: false }).limit(24)
    : { data: [] };
  const signed = images?.length ? (await supabase.storage.from("internal").createSignedUrls(images.map((i) => i.storage_path), 3600)).data ?? [] : [];

  const done = (builds ?? []).filter((b) => b.actual_minutes);
  const avgActual = done.length ? Math.round(done.reduce((s, b) => s + (b.actual_minutes ?? 0), 0) / done.length) : null;
  const avgEst = done.length ? Math.round(done.reduce((s, b) => s + b.estimated_minutes, 0) / done.length) : null;
  const yearOptions = Array.from(new Set((builds ?? []).map((b) => b.model_year).filter(Boolean))) as number[];
  const newQuoteHref = `/offerter/ny?model=${modelId}${gen ? `&generation=${gen}` : ""}`;

  return (
    <>
      <PageHeader
        back={{ href: "/fordon", label: "Fordonsdatabas" }}
        title={`${brand} ${model.name}`}
        description={model.vehicle_type ?? undefined}
        actions={can(access, "quotes.manage") && <Button asChild><Link href={newQuoteHref}><FilePlus2 /> Ny offert för modellen</Link></Button>}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="grid md:grid-cols-[320px_1fr]">
              <div className="relative aspect-[16/10] md:aspect-auto md:min-h-48">
                <VehicleImage src={model.image_url} type={model.vehicle_type} alt={`${brand} ${model.name}`} />
                {can(access, "vehicles.manage") && <div className="absolute bottom-2 right-2"><ModelImageEditor modelId={model.id} brandId={model.brand_id} name={model.name} vehicleType={model.vehicle_type} /></div>}
              </div>
              <div className="space-y-3 p-5">
                {model.description && <p className="text-sm text-muted-foreground">{model.description}</p>}
                <GenerationFilter gens={gens} years={yearOptions} />
                <div className="grid grid-cols-3 gap-3 pt-1 text-sm">
                  <div><div className="text-xs text-muted-foreground">Byggnationer</div><div className="text-lg font-semibold tabular">{builds?.length ?? 0}</div></div>
                  <div><div className="text-xs text-muted-foreground">Snitt monteringstid</div><div className="text-lg font-semibold">{formatMinutes(avgActual)}</div></div>
                  <div><div className="text-xs text-muted-foreground">Snitt beräknad</div><div className="text-lg font-semibold">{formatMinutes(avgEst)}</div></div>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Boxes className="size-4" /> Faktiskt monterade artiklar</CardTitle><CardDescription>Från färdiga byggnationer. Historik är inte detsamma som bekräftad kompatibilitet.</CardDescription></CardHeader>
            <CardContent className="p-0">
              {stats?.length ? (
                <Table>
                  <THead><TR><TH>Artikel</TH><TH className="text-right">Byggnationer</TH><TH className="text-right">Antal totalt</TH><TH className="text-right">Snitt monteringstid</TH><TH>Senast</TH></TR></THead>
                  <TBody>{stats.map((s, i) => (
                    <TR key={i}>
                      <TD>{s.article_id ? <Link className="font-medium hover:text-primary" href={`/artiklar/${s.article_id}`}>{s.name}</Link> : <span className="font-medium">{s.name}</span>}<div className="text-xs text-muted-foreground">{s.article_number ?? "Tillfällig artikel"}</div></TD>
                      <TD className="text-right tabular">{s.build_count}</TD>
                      <TD className="text-right tabular">{formatNumber(s.total_quantity)}</TD>
                      <TD className="text-right">{formatMinutes(Number(s.avg_install_minutes))}</TD>
                      <TD className="text-muted-foreground">{formatDate(s.last_installed)}</TD>
                    </TR>))}
                  </TBody>
                </Table>
              ) : <div className="p-5"><EmptyState icon={Boxes} title="Ingen monteringshistorik" description="När en byggnation markeras som färdig syns de monterade artiklarna här." /></div>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Wrench className="size-4" /> Tidigare byggnationer</CardTitle></CardHeader>
            <CardContent className="p-0">
              {builds?.length ? (
                <Table>
                  <THead><TR><TH>Byggnation</TH><TH>Kund</TH><TH>År</TH><TH>Status</TH><TH className="text-right">Tid (beräknad / faktisk)</TH><TH /></TR></THead>
                  <TBody>{builds.map((b) => (
                    <TR key={b.id}>
                      <TD><Link href={`/byggnationer/${b.id}`} className="font-medium hover:text-primary">{b.title ?? b.build_number}</Link><div className="text-xs text-muted-foreground">{b.build_number}{b.registration_number ? ` · ${b.registration_number}` : ""}</div></TD>
                      <TD>{(b.customers as { name: string } | null)?.name ?? "–"}</TD>
                      <TD className="tabular">{b.model_year ?? "–"}</TD>
                      <TD><StatusBadge map={BUILD_STATUS} status={b.status} /></TD>
                      <TD className="text-right whitespace-nowrap">{formatMinutes(b.estimated_minutes)} / {formatMinutes(b.actual_minutes)}</TD>
                      <TD className="text-right">{can(access, "quotes.manage") && <QuoteFromBuildButton buildId={b.id} buildNumber={b.build_number} />}</TD>
                    </TR>))}
                  </TBody>
                </Table>
              ) : <div className="p-5"><EmptyState icon={Wrench} title="Inga byggnationer för urvalet" /></div>}
            </CardContent>
          </Card>

          {canQuotes && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="size-4" /> Tidigare offerter</CardTitle></CardHeader>
              <CardContent className="p-0">
                {quotes.length ? (
                  <ul className="divide-y">{quotes.map((q) => (
                    <li key={q.id}><Link href={`/offerter/${q.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-muted/40">
                      <div className="min-w-0 flex-1"><div className="truncate font-medium">{q.quote_number} {q.title}</div><div className="text-xs text-muted-foreground">{q.customers?.name ?? "–"} · {formatDate(q.created_at)}</div></div>
                      <span className="tabular text-sm">{formatSEK(q.quote_versions?.net_ore, { decimals: false })}</span>
                      <StatusBadge map={QUOTE_STATUS} status={q.status} />
                    </Link></li>))}
                  </ul>
                ) : <div className="p-5 text-sm text-muted-foreground">Inga offerter.</div>}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Images className="size-4" /> Monteringsbilder</CardTitle></CardHeader>
            <CardContent>
              {images?.length ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {images.map((img, i) => (
                    <Link key={img.id} href={`/byggnationer/${img.build_id}`} className="group relative aspect-square overflow-hidden rounded-lg bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {signed[i]?.signedUrl && <img src={signed[i].signedUrl} alt={img.caption ?? "Monteringsbild"} className="h-full w-full object-cover transition group-hover:scale-105" />}
                      {img.caption && <span className="absolute inset-x-0 bottom-0 bg-black/60 px-2 py-1 text-xs text-white">{img.caption}</span>}
                    </Link>
                  ))}
                </div>
              ) : <p className="text-sm text-muted-foreground">Inga bilder ännu. Bilder laddas upp på byggnationerna.</p>}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          {can(access, "standard_quotes.view") && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><PackageCheck className="size-4" /> Standardofferter</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {sqs.map((s) => {
                  const pub = s.standard_quote_versions.find((v) => v.status === "published");
                  return (
                    <Link key={s.id} href={`/standardofferter/${s.id}`} className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm hover:border-primary/50">
                      <span className="min-w-0"><span className="block truncate font-medium">{s.name}</span><span className="text-xs text-muted-foreground">{pub ? `v${pub.version_no} · ${formatSEK(pub.fixed_price_ore, { decimals: false })}` : "Ej publicerad"}</span></span>
                      {pub ? <Badge variant="green">Publicerad</Badge> : <Badge variant="gray">Utkast</Badge>}
                    </Link>
                  );
                })}
                {!sqs.length && <p className="text-sm text-muted-foreground">Inga standardofferter för modellen.</p>}
              </CardContent>
            </Card>
          )}

          {(combos?.length ?? 0) > 0 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Link2 className="size-4" /> Vanliga kombinationer</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {combos!.map((c, i) => (
                  <div key={i} className="flex items-start justify-between gap-2"><span>{c.name_a} <span className="text-muted-foreground">+</span> {c.name_b}</span><Badge variant="secondary">{c.together_count}×</Badge></div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Boxes className="size-4" /> Modellspecifika artiklar</CardTitle><CardDescription>Angiven kompatibilitet i artikelregistret.</CardDescription></CardHeader>
            <CardContent className="space-y-2">
              {(compat ?? []).map((c) => {
                const a = c.articles as { id: string; name: string; article_number: string; archived: boolean } | null;
                if (!a) return null;
                return (
                  <Link key={c.id} href={`/artiklar/${a.id}`} className="flex items-center justify-between gap-2 text-sm hover:text-primary">
                    <span className="min-w-0"><span className="block truncate">{a.name}</span><span className="text-xs text-muted-foreground">{a.article_number}{c.generation_id ? "" : " · alla generationer"}</span></span>
                    <StatusBadge map={COMPAT_STATUS} status={c.status} />
                  </Link>
                );
              })}
              {!compat?.length && <p className="text-sm text-muted-foreground">Ingen kompatibilitet registrerad.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Clock className="size-4" /> Monteringstider</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {done.length ? done.slice(0, 8).map((b) => {
                const diff = (b.actual_minutes ?? 0) - b.estimated_minutes;
                return (
                  <div key={b.id} className="flex items-center justify-between gap-2">
                    <Link href={`/byggnationer/${b.id}`} className="truncate hover:text-primary">{b.build_number}</Link>
                    <span className="tabular">{formatMinutes(b.actual_minutes)} <span className={diff > 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}>({diff > 0 ? "+" : ""}{diff} min)</span></span>
                  </div>
                );
              }) : <p className="text-muted-foreground">Inga dokumenterade tider.</p>}
            </CardContent>
          </Card>

          <KnowledgeSection
            modelId={model.id}
            gens={gens}
            entries={(knowledge ?? []).map((k) => ({ ...k, author: (k.profiles as { full_name: string } | null)?.full_name ?? null }))}
            canWrite={can(access, "vehicles.knowledge")}
            canManage={can(access, "vehicles.manage")}
            userId={access.user_id}
          />
        </div>
      </div>
    </>
  );
}
