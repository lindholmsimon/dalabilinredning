"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { History, PackageCheck, Wrench, Link2, Plus, Clock, ExternalLink, Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { formatDate, formatMinutes, formatSEK } from "@/lib/format";

export interface StatRow { article_id: string | null; article_number: string | null; name: string; build_count: number; avg_install_minutes: number | null }
interface BuildRow { id: string; build_number: string; title: string | null; completed_at: string | null; actual_minutes: number | null; estimated_minutes: number; model_year: number | null }
interface SqRow { id: string; version_no: number; title: string; fixed_price_ore: number; standard_quote_id: string }
interface ComboRow { article_a: string; name_a: string; article_b: string; name_b: string; together_count: number }

export interface VehicleContextData { stats: StatRow[]; compat: Record<string, string>; installCounts: Record<string, number> }

export function VehicleContext({ modelId, generationId, onData, onAddArticle, onAddBuild, onApplyPackage }: {
  modelId: string; generationId: string | null;
  onData: (d: VehicleContextData) => void;
  onAddArticle: (articleId: string) => void;
  onAddBuild: (buildId: string) => void;
  onApplyPackage: (versionId: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<StatRow[]>([]);
  const [builds, setBuilds] = useState<BuildRow[]>([]);
  const [sqs, setSqs] = useState<SqRow[]>([]);
  const [combos, setCombos] = useState<ComboRow[]>([]);
  const [specific, setSpecific] = useState<{ id: string; name: string; status: string }[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const sb = createClient();
      let bq = sb.from("builds").select("id, build_number, title, completed_at, actual_minutes, estimated_minutes, model_year").eq("model_id", modelId).in("status", ["completed", "archived"]).order("completed_at", { ascending: false }).limit(8);
      if (generationId) bq = bq.eq("generation_id", generationId);
      let cq = sb.from("article_vehicle_compatibility").select("article_id, status, generation_id, articles(id, name, archived)").eq("model_id", modelId);
      if (generationId) cq = cq.or(`generation_id.eq.${generationId},generation_id.is.null`);
      let sq = sb.from("standard_quote_versions").select("id, version_no, title, fixed_price_ore, standard_quote_id, standard_quotes!inner(model_id, generation_id, archived)").eq("status", "published").eq("standard_quotes.model_id", modelId).eq("standard_quotes.archived", false);
      if (generationId) sq = sq.or(`generation_id.eq.${generationId},generation_id.is.null`, { referencedTable: "standard_quotes" });
      const [s, c, b, cp, v] = await Promise.all([
        sb.rpc("vehicle_article_stats", { p_model_id: modelId, p_generation_id: generationId ?? undefined }),
        sb.rpc("vehicle_article_combinations", { p_model_id: modelId, p_generation_id: generationId ?? undefined }),
        bq, cq, sq,
      ]);
      if (cancelled) return;
      const st = (s.data ?? []) as unknown as StatRow[];
      setStats(st); setCombos((c.data ?? []) as ComboRow[]); setBuilds((b.data ?? []) as BuildRow[]);
      setSqs((v.data ?? []) as unknown as SqRow[]);
      const compat: Record<string, string> = {};
      const spec: { id: string; name: string; status: string }[] = [];
      ((cp.data ?? []) as unknown as { article_id: string; status: string; articles: { id: string; name: string; archived: boolean } | null }[]).forEach((r) => {
        compat[r.article_id] = r.status;
        if (r.articles && !r.articles.archived && r.status !== "incompatible") spec.push({ id: r.articles.id, name: r.articles.name, status: r.status });
      });
      setSpecific(spec);
      const counts: Record<string, number> = {};
      st.forEach((r) => { if (r.article_id) counts[r.article_id] = Number(r.build_count); });
      onData({ stats: st, compat, installCounts: counts });
      setLoading(false);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelId, generationId]);

  const done = builds.filter((b) => b.actual_minutes);
  const avg = done.length ? Math.round(done.reduce((a, b) => a + (b.actual_minutes ?? 0), 0) / done.length) : null;

  if (loading) return <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Hämtar fordonshistorik…</div>;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2 text-xs">
        <Badge variant="secondary"><Wrench /> {builds.length} tidigare byggnationer</Badge>
        {avg !== null && <Badge variant="secondary"><Clock /> Snitt {formatMinutes(avg)}</Badge>}
        <Link href={`/fordon/${modelId}${generationId ? `?gen=${generationId}` : ""}`} target="_blank" className="inline-flex items-center gap-1 text-primary hover:underline">Kunskapsbank <ExternalLink className="size-3" /></Link>
      </div>
      <Tabs defaultValue={sqs.length ? "paket" : "historik"}>
        <TabsList className="w-full">
          <TabsTrigger value="historik" className="flex-1 px-2 text-xs"><History /> Monterat</TabsTrigger>
          <TabsTrigger value="paket" className="flex-1 px-2 text-xs"><PackageCheck /> Paket ({sqs.length})</TabsTrigger>
          <TabsTrigger value="byggen" className="flex-1 px-2 text-xs"><Wrench /> Byggen</TabsTrigger>
        </TabsList>
        <TabsContent value="historik" className="mt-2 space-y-1">
          {stats.slice(0, 12).map((s, i) => (
            <div key={i} className="flex items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-muted/60">
              <span className="min-w-0 flex-1 truncate">{s.name}</span>
              <Badge variant="amber" className="px-1.5">{s.build_count}×</Badge>
              {s.article_id && <Button size="icon-sm" variant="ghost" className="size-7" onClick={() => onAddArticle(s.article_id!)} aria-label={`Lägg till ${s.name}`}><Plus /></Button>}
            </div>
          ))}
          {!stats.length && <p className="text-sm text-muted-foreground">Ingen monteringshistorik för modellen ännu.</p>}
          {specific.length > 0 && (
            <div className="mt-3 border-t pt-2">
              <div className="mb-1 text-xs font-medium text-muted-foreground">Modellspecifika artiklar</div>
              {specific.map((a) => (
                <div key={a.id} className="flex items-center gap-2 py-0.5 text-sm">
                  <span className="min-w-0 flex-1 truncate">{a.name}</span>
                  {a.status === "confirmed" ? <Badge variant="green" className="px-1.5">Bekräftad</Badge> : <Badge variant="gray" className="px-1.5">Okänd</Badge>}
                  <Button size="icon-sm" variant="ghost" className="size-7" onClick={() => onAddArticle(a.id)} aria-label={`Lägg till ${a.name}`}><Plus /></Button>
                </div>
              ))}
            </div>
          )}
          {combos.length > 0 && (
            <div className="mt-3 border-t pt-2">
              <div className="mb-1 flex items-center gap-1 text-xs font-medium text-muted-foreground"><Link2 className="size-3" /> Vanliga kombinationer</div>
              {combos.slice(0, 5).map((c, i) => (
                <button key={i} onClick={() => { onAddArticle(c.article_a); onAddArticle(c.article_b); }} className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left text-xs hover:bg-muted/60">
                  <span className="flex-1 truncate">{c.name_a} + {c.name_b}</span><span className="text-muted-foreground">{c.together_count}×</span><Plus className="size-3 text-primary" />
                </button>
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="paket" className="mt-2 space-y-2">
          {sqs.map((s) => (
            <div key={s.id} className="rounded-lg border p-2.5 text-sm">
              <div className="font-medium leading-snug">{s.title}</div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">v{s.version_no} · {formatSEK(s.fixed_price_ore, { decimals: false })}</span>
                <Button size="sm" variant="outline" className="h-7" onClick={() => onApplyPackage(s.id)}>Använd paket</Button>
              </div>
            </div>
          ))}
          {!sqs.length && <p className="text-sm text-muted-foreground">Inga publicerade standardofferter för modellen.</p>}
        </TabsContent>
        <TabsContent value="byggen" className="mt-2 space-y-2">
          {builds.map((b) => (
            <div key={b.id} className="rounded-lg border p-2.5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/byggnationer/${b.id}`} target="_blank" className="font-medium leading-snug hover:text-primary">{b.title ?? b.build_number}</Link>
                <Button size="sm" variant="outline" className="h-7 shrink-0" onClick={() => onAddBuild(b.id)}><Plus /> Artiklar</Button>
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">{b.build_number} · {formatDate(b.completed_at)} · {formatMinutes(b.actual_minutes)}{b.model_year ? ` · ${b.model_year}` : ""}</div>
            </div>
          ))}
          {!builds.length && <p className="text-sm text-muted-foreground">Inga färdiga byggnationer för urvalet.</p>}
        </TabsContent>
      </Tabs>
    </div>
  );
}
