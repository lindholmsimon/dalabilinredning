"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Trash2, ExternalLink, Wand2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ProductImage } from "@/components/app/vehicle-image";
import { UploadButton } from "@/components/app/image-upload";
import { useAction } from "@/components/app/use-action";
import { formatSEK, formatPercent, oreToInput, parseSEKToOre, parseDecimal } from "@/lib/format";
import { articleProfit } from "@/lib/pricing";
import { saveArticle, fetchProductInfo, type ArticleInput } from "./actions";

export interface ArticleFormValue {
  id?: string; article_number: string; supplier_article_number: string | null; name: string; category_id: string | null; subcategory_id: string | null;
  supplier_id: string | null; sale_price_ore: number; purchase_price_ore: number | null; vat_rate: number; unit: string; est_install_minutes: number;
  image_url: string | null; description: string | null; internal_notes: string | null; product_url: string | null; is_universal: boolean; is_labor: boolean; archived: boolean;
}

const UNITS = ["st", "par", "sats", "m", "tim", "paket", "l", "kg"];

export function ArticleForm({ initial, categories, suppliers, canViewCosts, canEdit }: {
  initial: ArticleFormValue; categories: { id: string; name: string; parent_id: string | null }[]; suppliers: { id: string; name: string }[];
  canViewCosts: boolean; canEdit: boolean;
}) {
  const [v, setV] = useState(initial);
  const [sale, setSale] = useState(oreToInput(initial.sale_price_ore));
  const [cost, setCost] = useState(initial.purchase_price_ore === null ? "" : oreToInput(initial.purchase_price_ore));
  const { pending, run } = useAction();
  const router = useRouter();
  const set = <K extends keyof ArticleFormValue>(k: K, val: ArticleFormValue[K]) => setV((p) => ({ ...p, [k]: val }));
  const saleOre = parseSEKToOre(sale) ?? 0;
  const costOre = cost === "" ? null : parseSEKToOre(cost);
  const profit = useMemo(() => articleProfit(saleOre, costOre), [saleOre, costOre]);
  const [fetching, setFetching] = useState(false);
  const [pagePrice, setPagePrice] = useState<string | null>(null);

  async function lookup(url: string, auto = false) {
    if (!/^https?:\/\/.+\..+/.test(url.trim())) { if (!auto) toast.error("Ange en giltig länk som börjar med https://"); return; }
    setFetching(true);
    try {
      const res = await fetchProductInfo(url);
      if (!res.ok) { toast.error(res.error); return; }
      const d = res.data!;
      const filled: string[] = [];
      const n = { ...v };
      if (d.name && (!v.name || !auto)) { n.name = d.name; filled.push("namn"); }
      if (d.description && (!v.description || !auto)) { n.description = d.description; filled.push("beskrivning"); }
      if (d.image_url && (!v.image_url || !auto)) { n.image_url = d.image_url; filled.push("bild"); }
      if (d.sku && !v.supplier_article_number) { n.supplier_article_number = d.sku; filled.push("leverantörens artikelnummer"); }
      setV(n);
      setPagePrice(d.price_text);
      toast.success(filled.length ? `Hämtade ${filled.join(", ")} från sidan. Kontrollera och justera.` : "Inget nytt att fylla i");
    } finally { setFetching(false); }
  }

  const subs = categories.filter((c) => c.parent_id && c.parent_id === v.category_id);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload: ArticleInput = { ...v, sale_price_ore: saleOre, purchase_price_ore: canViewCosts ? costOre : (v.id ? null : costOre), vat_rate: Number(v.vat_rate) };
    run(() => saveArticle(payload), { onSuccess: (d) => { if (!v.id) router.push(`/artiklar/${d!.id}`); else router.refresh(); } });
  }

  return (
    <form onSubmit={submit} className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <fieldset disabled={!canEdit} className="space-y-4">
        <Card>
          <CardHeader><CardTitle>Grunduppgifter</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Artikelnamn" className="sm:col-span-2"><Input required value={v.name} onChange={(e) => set("name", e.target.value)} /></Field>
            <Field label="Artikelnummer"><Input required className="font-mono" value={v.article_number} onChange={(e) => set("article_number", e.target.value)} /></Field>
            <Field label="Leverantörens artikelnummer"><Input className="font-mono" value={v.supplier_article_number ?? ""} onChange={(e) => set("supplier_article_number", e.target.value)} /></Field>
            <Field label="Kategori"><NativeSelect value={v.category_id ?? ""} onChange={(e) => setV((p) => ({ ...p, category_id: e.target.value || null, subcategory_id: null }))}><option value="">Ingen</option>{categories.filter((c) => !c.parent_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect></Field>
            <Field label="Underkategori"><NativeSelect value={v.subcategory_id ?? ""} onChange={(e) => set("subcategory_id", e.target.value || null)} disabled={!subs.length}><option value="">{subs.length ? "Ingen" : "–"}</option>{subs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect></Field>
            <Field label="Leverantör"><NativeSelect value={v.supplier_id ?? ""} onChange={(e) => set("supplier_id", e.target.value || null)}><option value="">Ingen</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></Field>
            <Field label="Produktlänk" hint={pagePrice ? `Pris på sidan: ${pagePrice} (oftast inkl. moms) – ange ert eget pris nedan.` : "Klistra in en länk till produkten för att hämta namn, beskrivning och bild."}>
              <div className="flex gap-2">
                <Input type="url" value={v.product_url ?? ""} onChange={(e) => set("product_url", e.target.value)} placeholder="https://"
                  onPaste={(e) => { const t = e.clipboardData.getData("text"); if (!v.name && /^https?:\/\//.test(t.trim())) setTimeout(() => lookup(t, true), 0); }} />
                <Button type="button" variant="outline" disabled={fetching || !v.product_url} onClick={() => lookup(v.product_url ?? "")} title="Hämta namn, beskrivning och bild från sidan">
                  {fetching ? <Loader2 className="animate-spin" /> : <Wand2 />}<span className="hidden sm:inline">Hämta</span>
                </Button>
                {v.product_url && <Button asChild type="button" size="icon" variant="outline"><a href={v.product_url} target="_blank" rel="noreferrer" aria-label="Öppna länk"><ExternalLink /></a></Button>}
              </div>
            </Field>
            <Field label="Produktbeskrivning" className="sm:col-span-2" hint="Visas för kunden i offerten."><Textarea rows={3} value={v.description ?? ""} onChange={(e) => set("description", e.target.value)} /></Field>
            <Field label="Interna anteckningar" className="sm:col-span-2" hint="Visas aldrig för kund."><Textarea rows={2} value={v.internal_notes ?? ""} onChange={(e) => set("internal_notes", e.target.value)} /></Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Pris och montering</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            {(canViewCosts || !v.id) && <Field label="Inköpspris exkl. moms" hint={!canViewCosts ? "Du kan ange men inte se inköpspriser i efterhand." : undefined}><Input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0,00" /></Field>}
            <Field label="Försäljningspris exkl. moms"><Input required inputMode="decimal" value={sale} onChange={(e) => setSale(e.target.value)} placeholder="0,00" /></Field>
            <Field label="Momssats"><NativeSelect value={String(v.vat_rate)} onChange={(e) => set("vat_rate", Number(e.target.value))}>{[25, 12, 6, 0].map((r) => <option key={r} value={r}>{r} %</option>)}</NativeSelect></Field>
            <Field label="Enhet"><NativeSelect value={v.unit} onChange={(e) => set("unit", e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</NativeSelect></Field>
            <Field label="Beräknad monteringstid (min)"><Input inputMode="numeric" value={v.est_install_minutes} onChange={(e) => set("est_install_minutes", Math.max(0, Math.round(parseDecimal(e.target.value) ?? 0)))} /></Field>
            <div className="flex flex-col gap-3 pt-1">
              <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_universal} onCheckedChange={(c) => set("is_universal", c)} /> Universell artikel</label>
              <label className="flex items-center gap-2 text-sm"><Switch checked={v.is_labor} onCheckedChange={(c) => set("is_labor", c)} /> Monteringsartikel (tid)</label>
            </div>
          </CardContent>
        </Card>
      </fieldset>

      <div className="space-y-4">
        <Card className="overflow-hidden">
          <div className="aspect-square border-b"><ProductImage src={v.image_url} alt={v.name || "Produktbild"} /></div>
          {canEdit && (
            <CardContent className="flex gap-2 pt-4">
              <UploadButton bucket="media" prefix={`articles/${v.id ?? "nya"}`} label={v.image_url ? "Byt bild" : "Ladda upp bild"} onUploaded={({ url }) => set("image_url", url)} />
              {v.image_url && <Button type="button" size="sm" variant="ghost" onClick={() => set("image_url", null)}><Trash2 /> Ta bort</Button>}
            </CardContent>
          )}
        </Card>
        {canViewCosts && (
          <Card>
            <CardHeader><CardTitle>Lönsamhet</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-3 gap-3 text-center">
              <div><div className="text-xs text-muted-foreground">Täckningsbidrag</div><div className="font-semibold tabular">{profit ? formatSEK(profit.contribution_ore) : "–"}</div></div>
              <div><div className="text-xs text-muted-foreground">Marginal</div><div className={`font-semibold tabular ${profit && (profit.margin_percent ?? 0) < 20 ? "text-amber-600" : ""}`}>{profit ? formatPercent(profit.margin_percent) : "–"}</div></div>
              <div><div className="text-xs text-muted-foreground">Påslag</div><div className="font-semibold tabular">{profit ? formatPercent(profit.markup_percent) : "–"}</div></div>
              <div className="col-span-3 text-xs text-muted-foreground">Inkl. moms: {formatSEK(Math.round(saleOre * (1 + v.vat_rate / 100)))}</div>
            </CardContent>
          </Card>
        )}
        {canEdit && (
          <Card><CardContent className="flex flex-col gap-3 pt-5">
            <label className="flex items-center gap-2 text-sm"><Switch checked={!v.archived} onCheckedChange={(c) => set("archived", !c)} /> Aktiv (visas i offertverktyget)</label>
            <Button type="submit" disabled={pending}><Save /> {v.id ? "Spara ändringar" : "Skapa artikel"}</Button>
          </CardContent></Card>
        )}
      </div>
    </form>
  );
}
