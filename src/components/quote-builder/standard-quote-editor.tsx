"use client";
/* eslint-disable @next/next/no-img-element */
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Hammer, PackagePlus, Type, Save, Lock, Loader2, Trash2, Car, Search, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { VehiclePicker } from "@/components/app/vehicle-picker";
import { UploadButton } from "@/components/app/image-upload";
import { ProductImage } from "@/components/app/vehicle-image";
import { createClient } from "@/lib/supabase/client";
import { calcQuoteTotals } from "@/lib/pricing";
import { formatSEK, formatPercent, formatMinutes, oreToInput, parseSEKToOre } from "@/lib/format";
import { saveStandardQuote } from "@/app/(app)/standardofferter/actions";
import { ArticleSearch, ARTICLE_FIELDS } from "./article-search";
import { MoneyInput, NumInput, RowTools } from "./quote-builder";
import { VehicleContext, type VehicleContextData } from "./vehicle-context";
import { newKey, type ArticleHit, type BrandOpt, type CategoryOpt, type Line, type Settings } from "./types";

export interface SqEditorInitial {
  standard_quote_id: string | null; version_id: string | null; version_no: number; name: string; brand_id: string | null; model_id: string | null; generation_id: string | null;
  title: string; description: string; fixed_price_ore: number | null; vat_rate: number; show_item_prices: boolean; terms: string; validity_days: number; images: string[]; lines: Line[];
}

export function StandardQuoteEditor({ initial, brands, categories, settings, canViewCosts }: { initial: SqEditorInitial; brands: BrandOpt[]; categories: CategoryOpt[]; settings: Settings; canViewCosts: boolean }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [price, setPrice] = useState(initial.fixed_price_ore === null ? "" : oreToInput(initial.fixed_price_ore));
  const [ctx, setCtx] = useState<VehicleContextData>({ stats: [], compat: {}, installCounts: {} });
  const [saving, setSaving] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const set = (p: Partial<SqEditorInitial>) => setS((x) => ({ ...x, ...p }));
  const setLines = (fn: (l: Line[]) => Line[]) => setS((x) => ({ ...x, lines: fn(x.lines) }));

  const addArticle = (a: ArticleHit) => setLines((ls) => {
    const ex = ls.find((l) => l.article_id === a.id);
    if (ex) return ls.map((l) => (l === ex ? { ...l, quantity: l.quantity + 1 } : l));
    return [...ls, { key: newKey(), item_type: a.is_labor ? "labor" : "article", article_id: a.id, article_number: a.article_number, name: a.name, description: a.description, image_url: a.image_url, unit: a.unit, quantity: 1, unit_price_ore: a.sale_price_ore, discount_percent: 0, vat_rate: Number(a.vat_rate), unit_minutes: a.est_install_minutes, unit_cost_ore: a.article_costs?.purchase_price_ore ?? null, source_item_id: null }];
  });
  const addById = async (id: string) => { const { data } = await createClient().from("articles").select(ARTICLE_FIELDS).eq("id", id).single(); if (data) addArticle(data as unknown as ArticleHit); };
  const addLabor = () => {
    const mins = s.lines.reduce((a, l) => a + (l.item_type === "labor" ? 0 : l.unit_minutes * l.quantity), 0);
    setLines((ls) => [...ls, { key: newKey(), item_type: "labor", article_id: null, article_number: null, name: "Montering", description: null, image_url: null, unit: "tim", quantity: Math.max(0.5, Math.ceil(mins / 30) / 2), unit_price_ore: settings.labor_rate_ore, discount_percent: 0, vat_rate: 25, unit_minutes: 0, unit_cost_ore: settings.labor_cost_ore, source_item_id: null }]);
  };
  const addCustom = () => setLines((ls) => [...ls, { key: newKey(), item_type: "custom", article_id: null, article_number: null, name: "", description: null, image_url: null, unit: "st", quantity: 1, unit_price_ore: 0, discount_percent: 0, vat_rate: 25, unit_minutes: 0, unit_cost_ore: null, source_item_id: null }]);
  const addText = () => setLines((ls) => [...ls, { key: newKey(), item_type: "text", article_id: null, article_number: null, name: "", description: null, image_url: null, unit: "", quantity: 0, unit_price_ore: 0, discount_percent: 0, vat_rate: 0, unit_minutes: 0, unit_cost_ore: null, source_item_id: null }]);
  const upd = (key: string, p: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const move = (key: string, d: -1 | 1) => setLines((ls) => { const i = ls.findIndex((l) => l.key === key); const j = i + d; if (j < 0 || j >= ls.length) return ls; const c = [...ls]; [c[i], c[j]] = [c[j], c[i]]; return c; });

  const fixedOre = parseSEKToOre(price);
  const totals = useMemo(() => calcQuoteTotals({ items: s.lines.map((l) => ({ item_type: l.item_type, quantity: l.quantity, unit_price_ore: l.unit_price_ore, vat_rate: l.vat_rate, unit_cost_ore: l.unit_cost_ore, install_minutes: Math.round(l.unit_minutes * l.quantity) })), package_price_ore: fixedOre ?? undefined }), [s.lines, fixedOre]);

  async function save() {
    if (!s.name.trim()) { toast.error("Ange ett namn"); return; }
    if (!s.lines.length) { toast.error("Lägg till minst en artikel"); return; }
    setSaving(true);
    const res = await saveStandardQuote({
      standard_quote_id: s.standard_quote_id, version_id: s.version_id, name: s.name, brand_id: s.brand_id, model_id: s.model_id, generation_id: s.generation_id,
      title: s.title || s.name, description: s.description || null, fixed_price_ore: fixedOre ?? totals.subtotal_ore, vat_rate: s.vat_rate, show_item_prices: s.show_item_prices,
      terms: s.terms || null, validity_days: s.validity_days, images: s.images,
      items: s.lines.map((l) => ({ item_type: l.item_type, article_id: l.article_id, article_number: l.article_number, name: l.name.trim(), description: l.description, image_url: l.image_url, unit: l.unit, quantity: l.quantity, unit_price_ore: l.unit_price_ore, vat_rate: l.vat_rate, install_minutes: Math.round(l.unit_minutes * l.quantity), unit_cost_ore: l.unit_cost_ore, source_item_id: l.source_item_id })),
    });
    setSaving(false);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(res.message);
    router.push(`/standardofferter/${res.data!.standard_quote_id}?version=${res.data!.version_id}`);
    router.refresh();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_300px]">
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Car className="size-4" /> Fordon</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <VehiclePicker compact brands={brands} showVariant={false} showYear={false} value={{ brand_id: s.brand_id, model_id: s.model_id, generation_id: s.generation_id }} onChange={(v) => set({ brand_id: v.brand_id, model_id: v.model_id, generation_id: v.generation_id })} />
            {s.model_id && <div className="border-t pt-3"><VehicleContext modelId={s.model_id} generationId={s.generation_id} onData={setCtx} onAddArticle={addById} onAddBuild={() => toast.info("Använd artiklarna från fliken Monterat")} onApplyPackage={() => toast.info("Duplicera befintlig standardoffert i stället")} /></div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Search className="size-4" /> Artiklar</CardTitle></CardHeader>
          <CardContent><ArticleSearch inputRef={searchRef} categories={categories} onAdd={addArticle} compat={ctx.compat} installCounts={ctx.installCounts} customerPrices={{}} /></CardContent>
        </Card>
      </div>

      <div className="min-w-0 space-y-4">
        <Card>
          <CardHeader><CardTitle>Paket</CardTitle><CardDescription>Version {s.version_no} · utkast. När versionen publiceras låses innehåll, antal, beskrivningar och priser.</CardDescription></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Field label="Internt namn" className="sm:col-span-2"><Input value={s.name} onChange={(e) => set({ name: e.target.value })} placeholder="Volkswagen Amarok – Extraljuspaket Basic" /></Field>
            <Field label="Rubrik i offerten" className="sm:col-span-2"><Input value={s.title} onChange={(e) => set({ title: e.target.value })} placeholder="Samma som namn om tomt" /></Field>
            <Field label="Beskrivning (visas för kund)" className="sm:col-span-2"><Textarea rows={3} value={s.description} onChange={(e) => set({ description: e.target.value })} /></Field>
            <Field label="Villkor" className="sm:col-span-2"><Textarea rows={2} value={s.terms} onChange={(e) => set({ terms: e.target.value })} placeholder="Paketpris inklusive montering…" /></Field>
            <div className="sm:col-span-2">
              <div className="mb-2 text-sm font-medium">Bilder</div>
              <div className="flex flex-wrap gap-2">
                {s.images.map((src) => (
                  <div key={src} className="group relative size-24 overflow-hidden rounded-lg border">
                    <img src={src} alt="" className="h-full w-full object-cover" />
                    <button onClick={() => set({ images: s.images.filter((x) => x !== src) })} className="absolute right-1 top-1 rounded bg-black/60 p-1 text-white opacity-0 group-hover:opacity-100" aria-label="Ta bort bild"><Trash2 className="size-3" /></button>
                  </div>
                ))}
                <UploadButton bucket="media" prefix="standard-quotes" multiple label="Lägg till bild" onUploaded={({ url }) => { if (url) setS((x) => ({ ...x, images: [...x.images, url] })); }} />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle>Innehåll</CardTitle>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" onClick={addLabor}><Hammer /> Montering</Button>
              <Button size="sm" variant="outline" onClick={addCustom}><PackagePlus /> Egen rad</Button>
              <Button size="sm" variant="ghost" onClick={addText}><Type /> Text</Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {!s.lines.length && <p className="px-5 pb-5 text-sm text-muted-foreground">Sök och lägg till artiklar till vänster.</p>}
            <ul className="divide-y">
              {s.lines.map((l, i) => (
                <li key={l.key} className="flex items-center gap-3 px-4 py-2.5">
                  {l.item_type !== "text" && <div className="hidden size-9 shrink-0 overflow-hidden rounded border sm:block"><ProductImage src={l.image_url} alt="" /></div>}
                  <div className="min-w-0 flex-1">
                    {l.item_type === "article" ? <div className="truncate text-sm font-medium">{l.name}</div> : <Input className="h-8" value={l.name} onChange={(e) => upd(l.key, { name: e.target.value })} placeholder={l.item_type === "text" ? "Textrad" : "Benämning"} />}
                    <div className="text-xs text-muted-foreground">{l.article_number ?? (l.item_type === "labor" ? "Montering" : l.item_type === "custom" ? "Egen rad" : "")}</div>
                  </div>
                  {l.item_type !== "text" && (
                    <>
                      <div className="w-20"><NumInput value={l.quantity} onChange={(n) => upd(l.key, { quantity: n })} ariaLabel="Antal" /></div>
                      <span className="w-8 text-xs text-muted-foreground">{l.unit}</span>
                      <div className="w-28"><MoneyInput ore={l.unit_price_ore} onChange={(o) => upd(l.key, { unit_price_ore: o ?? 0 })} ariaLabel="À-pris" /></div>
                      {canViewCosts && l.item_type !== "article" && <div className="w-24"><MoneyInput ore={l.unit_cost_ore} onChange={(o) => upd(l.key, { unit_cost_ore: o })} ariaLabel="Inköpspris" /></div>}
                    </>
                  )}
                  <RowTools first={i === 0} last={i === s.lines.length - 1} onMove={(d) => move(l.key, d)} onRemove={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-2 xl:col-span-1">
        <div className="space-y-4 xl:sticky xl:top-6">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Pris</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between text-muted-foreground"><span>Summa artikelpriser</span><span className="tabular">{formatSEK(totals.subtotal_ore)}</span></div>
              <Field label="Fast försäljningspris exkl. moms"><Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder={oreToInput(totals.subtotal_ore)} className="text-right text-base font-semibold" /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Moms"><NativeSelect value={String(s.vat_rate)} onChange={(e) => set({ vat_rate: Number(e.target.value) })}>{[25, 12, 6, 0].map((r) => <option key={r} value={r}>{r} %</option>)}</NativeSelect></Field>
                <Field label="Giltighet (dagar)"><Input inputMode="numeric" value={s.validity_days} onChange={(e) => set({ validity_days: Math.min(365, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)) })} /></Field>
              </div>
              <div className="flex justify-between border-t pt-2"><span>Inkl. moms</span><span className="font-semibold tabular">{formatSEK(Math.round((fixedOre ?? totals.subtotal_ore) * (1 + s.vat_rate / 100)))}</span></div>
              <label className="flex items-center justify-between gap-2"><span>Visa artikelpriser för kund</span><Switch checked={s.show_item_prices} onCheckedChange={(c) => set({ show_item_prices: c })} /></label>
              <div className="flex items-center justify-between text-muted-foreground"><span>Beräknad monteringstid</span><span>{formatMinutes(totals.labor_minutes)}</span></div>
            </CardContent>
          </Card>
          {canViewCosts && (
            <Card className="border-amber-500/30">
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Lock className="size-3.5" /> Intern lönsamhetskalkyl</CardTitle></CardHeader>
              <CardContent className="space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Intern inköpskostnad</span><span className="tabular">{formatSEK(totals.cost_ore)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Täckningsbidrag</span><span className="font-medium tabular">{formatSEK(totals.contribution_ore)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Marginal</span><span className="tabular">{formatPercent(totals.margin_percent)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Påslag</span><span className="tabular">{formatPercent(totals.markup_percent)}</span></div>
                {totals.discount_ore > 0 && <Badge variant="amber" className="mt-1">Paketrabatt {formatSEK(totals.discount_ore)} mot artikelpriser</Badge>}
              </CardContent>
            </Card>
          )}
          <Button className="w-full" onClick={save} disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <Save />} Spara utkast</Button>
          <p className="flex gap-1 text-xs text-muted-foreground"><Info className="mt-0.5 size-3 shrink-0" /> Publicering görs från standardoffertens sida av en administratör.</p>
        </div>
      </div>
    </div>
  );
}
