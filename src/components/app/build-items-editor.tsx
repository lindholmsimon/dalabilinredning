"use client";
import { useState } from "react";
import { Hammer, PackagePlus, Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ArticleSearch } from "@/components/quote-builder/article-search";
import { MoneyInput, NumInput, RowTools } from "@/components/quote-builder/quote-builder";
import { newKey, type ArticleHit, type CategoryOpt } from "@/components/quote-builder/types";
import { formatSEK, formatMinutes } from "@/lib/format";

export interface BuildLine {
  key: string; item_type: "article" | "labor" | "custom"; article_id: string | null; article_number: string | null; name: string; description: string | null;
  unit: string; quantity: number; unit_price_ore: number; vat_rate: number; unit_minutes: number; unit_cost_ore: number | null; notes: string | null; source_item_id: string | null;
}

export function toPayload(lines: BuildLine[]) {
  return lines.map((l) => ({ item_type: l.item_type, article_id: l.article_id, article_number: l.article_number, name: l.name.trim(), description: l.description, unit: l.unit, quantity: l.quantity, unit_price_ore: l.unit_price_ore, vat_rate: l.vat_rate, install_minutes: Math.round(l.unit_minutes * l.quantity), unit_cost_ore: l.unit_cost_ore, notes: l.notes, source_item_id: l.source_item_id }));
}

export function BuildItemsEditor({ lines, setLines, categories, laborRate, laborCost, canViewCosts, readOnly, onSave, saving, showPrices = true }: {
  lines: BuildLine[]; setLines: (fn: (l: BuildLine[]) => BuildLine[]) => void; categories: CategoryOpt[]; laborRate: number; laborCost: number;
  canViewCosts: boolean; readOnly?: boolean; onSave?: () => void; saving?: boolean; showPrices?: boolean;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const add = (a: ArticleHit) => setLines((ls) => {
    const ex = ls.find((l) => l.article_id === a.id);
    if (ex) return ls.map((l) => (l === ex ? { ...l, quantity: l.quantity + 1 } : l));
    return [...ls, { key: newKey(), item_type: a.is_labor ? "labor" : "article", article_id: a.id, article_number: a.article_number, name: a.name, description: a.description, unit: a.unit, quantity: 1, unit_price_ore: a.sale_price_ore, vat_rate: Number(a.vat_rate), unit_minutes: a.is_labor ? 0 : a.est_install_minutes, unit_cost_ore: a.article_costs?.purchase_price_ore ?? null, notes: null, source_item_id: null }];
  });
  const upd = (key: string, p: Partial<BuildLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const move = (key: string, d: -1 | 1) => setLines((ls) => { const i = ls.findIndex((l) => l.key === key); const j = i + d; if (j < 0 || j >= ls.length) return ls; const c = [...ls]; [c[i], c[j]] = [c[j], c[i]]; return c; });
  const total = lines.reduce((s, l) => s + Math.round(l.quantity * l.unit_price_ore), 0);
  const minutes = lines.reduce((s, l) => s + l.unit_minutes * l.quantity, 0);

  return (
    <div className="space-y-3">
      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setSearchOpen((o) => !o)}><PackagePlus /> Artikel</Button>
          <Button size="sm" variant="outline" onClick={() => setLines((ls) => [...ls, { key: newKey(), item_type: "labor", article_id: null, article_number: null, name: "Montering", description: null, unit: "tim", quantity: 1, unit_price_ore: laborRate, vat_rate: 25, unit_minutes: 0, unit_cost_ore: laborCost, notes: null, source_item_id: null }])}><Hammer /> Montering</Button>
          <Button size="sm" variant="ghost" onClick={() => setLines((ls) => [...ls, { key: newKey(), item_type: "custom", article_id: null, article_number: null, name: "", description: null, unit: "st", quantity: 1, unit_price_ore: 0, vat_rate: 25, unit_minutes: 0, unit_cost_ore: null, notes: null, source_item_id: null }])}>+ Tillfällig rad</Button>
          {onSave && <Button size="sm" className="ml-auto" onClick={onSave} disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <Save />} Spara</Button>}
        </div>
      )}
      {searchOpen && !readOnly && <div className="rounded-lg border bg-muted/30 p-3"><ArticleSearch categories={categories} onAdd={add} compat={{}} installCounts={{}} customerPrices={{}} /></div>}
      {lines.length === 0 ? <p className="text-sm text-muted-foreground">Inga rader.</p> : (
        <ul className="divide-y rounded-lg border">
          {lines.map((l, i) => (
            <li key={l.key} className="flex flex-wrap items-center gap-2 px-3 py-2 sm:flex-nowrap">
              <div className="min-w-0 flex-1 basis-full sm:basis-auto">
                {l.item_type === "article" || readOnly ? <div className="truncate text-sm font-medium">{l.name}</div> : <Input className="h-8" value={l.name} onChange={(e) => upd(l.key, { name: e.target.value })} placeholder="Benämning" />}
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  {l.article_number && <span className="font-mono">{l.article_number}</span>}
                  {l.item_type === "labor" && <Badge variant="violet" className="px-1.5 py-0">Montering</Badge>}
                  {l.item_type === "custom" && <Badge variant="amber" className="px-1.5 py-0">Tillfällig</Badge>}
                  {l.unit_minutes > 0 && <span>{formatMinutes(Math.round(l.unit_minutes * l.quantity))}</span>}
                </div>
                {!readOnly ? <Input className="mt-1 h-7 text-xs" placeholder="Anteckning (t.ex. placering, avvikelse)" value={l.notes ?? ""} onChange={(e) => upd(l.key, { notes: e.target.value || null })} />
                  : l.notes && <div className="text-xs italic text-muted-foreground">{l.notes}</div>}
              </div>
              {readOnly ? (
                <div className="text-right text-sm tabular">{l.quantity} {l.unit}{showPrices && <div className="text-xs text-muted-foreground">{formatSEK(l.unit_price_ore)}</div>}</div>
              ) : (
                <>
                  <div className="w-20"><NumInput value={l.quantity} onChange={(n) => upd(l.key, { quantity: n })} ariaLabel="Antal" /></div>
                  <span className="w-8 text-xs text-muted-foreground">{l.unit}</span>
                  {showPrices && <div className="w-28"><MoneyInput ore={l.unit_price_ore} onChange={(o) => upd(l.key, { unit_price_ore: o ?? 0 })} ariaLabel="À-pris" /></div>}
                  {canViewCosts && l.item_type === "custom" && <div className="w-24"><MoneyInput ore={l.unit_cost_ore} onChange={(o) => upd(l.key, { unit_cost_ore: o })} ariaLabel="Inköpspris" /></div>}
                  <RowTools first={i === 0} last={i === lines.length - 1} onMove={(d) => move(l.key, d)} onRemove={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {lines.length > 0 && <div className="flex justify-end gap-4 text-sm text-muted-foreground"><span>Beräknad tid {formatMinutes(Math.round(minutes))}</span>{showPrices && <span>Summa <span className="font-medium text-foreground tabular">{formatSEK(total)}</span></span>}</div>}
    </div>
  );
}
