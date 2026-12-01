"use client";
import { useEffect, useRef, useState } from "react";
import { Search, Plus, History, ShieldCheck, Ban, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ProductImage } from "@/components/app/vehicle-image";
import { createClient } from "@/lib/supabase/client";
import { formatSEK } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ArticleHit, CategoryOpt } from "./types";

export const ARTICLE_FIELDS = "id, article_number, name, description, sale_price_ore, unit, vat_rate, est_install_minutes, image_url, is_universal, is_labor, category_id, article_costs(purchase_price_ore)";

export function ArticleSearch({ categories, onAdd, compat, installCounts, customerPrices, inputRef, showAllWhenEmpty, addedCounts, autoFocus, listClassName, clearOnAdd = true }: {
  categories: CategoryOpt[]; onAdd: (a: ArticleHit) => void;
  compat: Record<string, string>; installCounts: Record<string, number>; customerPrices: Record<string, number>;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  /** Visa artiklar (mest monterade först) även innan man skrivit något – används i artikelväljaren. */
  showAllWhenEmpty?: boolean;
  /** Antal av varje artikel som redan finns i offerten. */
  addedCounts?: Record<string, number>;
  autoFocus?: boolean; listClassName?: string; clearOnAdd?: boolean;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [hits, setHits] = useState<ArticleHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [idx, setIdx] = useState(0);
  const seq = useRef(0);
  const ownRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? ownRef;
  const tops = categories.filter((c) => !c.parent_id);

  useEffect(() => {
    const id = ++seq.current;
    const t = setTimeout(async () => {
      const term = q.trim().replace(/[%_,()]/g, "");
      if (!term && !cat && !showAllWhenEmpty) { setHits([]); return; }
      setLoading(true);
      const sb = createClient();
      let query = sb.from("articles").select(ARTICLE_FIELDS).eq("archived", false).order("name").limit(term || cat ? 40 : 80);
      if (term) query = query.or(`name.ilike.%${term}%,article_number.ilike.%${term}%,supplier_article_number.ilike.%${term}%`);
      if (cat) query = query.or(`category_id.eq.${cat},subcategory_id.eq.${cat}`);
      const { data } = await query;
      if (id !== seq.current) return;
      const list = ((data ?? []) as unknown as ArticleHit[]).sort((a, b) => score(b) - score(a));
      setHits(list); setIdx(0); setLoading(false);
    }, 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, cat]);

  function score(a: ArticleHit) {
    return (installCounts[a.id] ?? 0) * 10 + (compat[a.id] === "confirmed" ? 5 : 0) + (compat[a.id] === "unknown" ? 2 : 0) - (compat[a.id] === "incompatible" ? 100 : 0);
  }
  // Behåll fokus i sökfältet så att man kan skriva nästa sökning direkt
  const add = (a: ArticleHit) => { onAdd(a); requestAnimationFrame(() => ref.current?.focus()); };

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input ref={ref} autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sök artikel (namn, nr)… Enter lägger till" className="pl-9"
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, hits.length - 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
            if (e.key === "Enter") { e.preventDefault(); if (hits[idx]) { add(hits[idx]); if (clearOnAdd) setQ(""); } }
            if (e.key === "Escape") setQ("");
          }} />
        {loading && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      </div>
      <div className="flex flex-wrap gap-1">
        {tops.map((c) => (
          <button key={c.id} onClick={() => { setCat(cat === c.id ? null : c.id); ref.current?.focus(); }} className={cn("rounded-full border px-2 py-0.5 text-xs transition", cat === c.id ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/50")}>{c.name}</button>
        ))}
      </div>
      {hits.length > 0 && (
        <ul className={cn("max-h-[420px] divide-y overflow-y-auto rounded-lg border bg-card", listClassName)}>
          {hits.map((a, i) => {
            const cp = customerPrices[a.id];
            const st = compat[a.id];
            return (
              <li key={a.id}>
                <button onClick={() => add(a)} onMouseEnter={() => setIdx(i)} className={cn("flex w-full items-center gap-2 px-2 py-2 text-left", i === idx && "bg-accent")}>
                  <div className="size-9 shrink-0 overflow-hidden rounded border"><ProductImage src={a.image_url} alt="" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{a.name}</div>
                    <div className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                      <span className="font-mono">{a.article_number}</span>
                      {installCounts[a.id] ? <Badge variant="amber" className="px-1.5 py-0"><History /> {installCounts[a.id]}× på modellen</Badge> : null}
                      {st === "confirmed" && <Badge variant="green" className="px-1.5 py-0"><ShieldCheck /> Bekräftad</Badge>}
                      {st === "incompatible" && <Badge variant="red" className="px-1.5 py-0"><Ban /> Ej kompatibel</Badge>}
                    </div>
                  </div>
                  <div className="text-right text-sm tabular">
                    {cp !== undefined ? <><div className="font-medium text-emerald-700 dark:text-emerald-400">{formatSEK(cp, { decimals: false })}</div><div className="text-[10px] text-muted-foreground line-through">{formatSEK(a.sale_price_ore, { decimals: false })}</div></> : formatSEK(a.sale_price_ore, { decimals: false })}
                  </div>
                  {addedCounts?.[a.id] ? <Badge variant="green" className="shrink-0">✓ {addedCounts[a.id]} i offerten</Badge> : <Plus className="size-4 shrink-0 text-primary" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {(q || cat) && !loading && hits.length === 0 && <p className="px-1 text-sm text-muted-foreground">Inga artiklar. Lägg till en tillfällig rad i mitten.</p>}
    </div>
  );
}
