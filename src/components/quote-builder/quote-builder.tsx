"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Trash2, ChevronUp, ChevronDown, Hammer, Type, PackagePlus, Save, Send, Eye, Lock, User, Car, Search, StickyNote, Clock, Info, Loader2, BookmarkPlus,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field, Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { ProductImage } from "@/components/app/vehicle-image";
import { CustomerPicker } from "@/components/app/customer-picker";
import { VehiclePicker } from "@/components/app/vehicle-picker";
import { QuoteDocumentView } from "@/components/document/quote-document-view";
import { createClient } from "@/lib/supabase/client";
import { calcQuoteTotals } from "@/lib/pricing";
import { formatSEK, formatPercent, formatMinutes, formatNumber, oreToInput, parseSEKToOre, parseDecimal } from "@/lib/format";
import type { QuoteDocument } from "@/lib/document";
import { cn } from "@/lib/utils";
import { saveQuote, type QuotePayload } from "@/app/(app)/offerter/actions";
import { ArticleSearch, ARTICLE_FIELDS } from "./article-search";
import { VehicleContext, type VehicleContextData } from "./vehicle-context";
import { newKey, type ArticleHit, type BrandOpt, type CategoryOpt, type CustomerOpt, type Line, type QuoteHeader, type QuoteMeta, type Settings } from "./types";

export interface BuilderProps {
  customers: CustomerOpt[]; brands: BrandOpt[]; categories: CategoryOpt[]; settings: Settings; canViewCosts: boolean;
  initial?: { header: QuoteHeader; meta: QuoteMeta; lines: Line[]; quoteNumber: string; versionNo: number; locked: boolean; status: string };
  preset?: Partial<QuoteHeader>;
}

const emptyHeader: QuoteHeader = { quote_id: null, title: "", customer_id: null, contact_id: null, brand_id: null, model_id: null, generation_id: null, variant_id: null, model_year: "", registration_number: "", vin: "" };

export function QuoteBuilder({ customers, brands, categories, settings, canViewCosts, initial, preset }: BuilderProps) {
  const router = useRouter();
  const [header, setHeader] = useState<QuoteHeader>(initial?.header ?? { ...emptyHeader, ...preset });
  const [meta, setMeta] = useState<QuoteMeta>(initial?.meta ?? {
    price_display: "itemized", discount_type: "none", discount_value: "", package_price: "",
    valid_until: new Date(Date.now() + settings.quote_validity_days * 86400000).toISOString().slice(0, 10),
    customer_message: "", internal_notes: "", payment_terms: settings.payment_terms, delivery_terms: settings.delivery_terms, other_terms: settings.other_terms ?? "",
  });
  const [lines, setLines] = useState<Line[]>(initial?.lines ?? []);
  const [ctx, setCtx] = useState<VehicleContextData>({ stats: [], compat: {}, installCounts: {} });
  const [customerPrices, setCustomerPrices] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<null | "save" | "send">(null);
  const [preview, setPreview] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [dirty, setDirty] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const customer = customers.find((c) => c.id === header.customer_id) ?? null;
  const brand = brands.find((b) => b.id === header.brand_id);
  const model = brand?.vehicle_models.find((m) => m.id === header.model_id);
  const gen = model?.vehicle_generations.find((g) => g.id === header.generation_id);
  const variant = gen?.vehicle_variants.find((v) => v.id === header.variant_id);

  const touch = () => setDirty(true);
  const setH = (patch: Partial<QuoteHeader>) => { setHeader((h) => ({ ...h, ...patch })); touch(); };
  const setM = (patch: Partial<QuoteMeta>) => { setMeta((m) => ({ ...m, ...patch })); touch(); };

  // Kundpriser och standardrabatt
  useEffect(() => {
    if (!header.customer_id) { setCustomerPrices({}); return; }
    createClient().from("customer_article_prices").select("article_id, price_ore").eq("customer_id", header.customer_id).then(({ data }) => {
      const m: Record<string, number> = {};
      (data ?? []).forEach((r) => { m[r.article_id] = r.price_ore; });
      setCustomerPrices(m);
    });
  }, [header.customer_id]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); } };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function pickCustomer(id: string | null) {
    const c = customers.find((x) => x.id === id);
    const contact = c?.customer_contacts.find((k) => k.is_primary) ?? c?.customer_contacts[0];
    setH({ customer_id: id, contact_id: contact?.id ?? null });
    if (c && c.default_discount_percent > 0 && meta.discount_type === "none" && !meta.package_price) {
      setM({ discount_type: "percent", discount_value: String(c.default_discount_percent).replace(".", ",") });
      toast.info(`Kundens standardrabatt ${formatNumber(c.default_discount_percent)} % har lagts på offerten.`);
    }
  }

  const articleToLine = useCallback((a: ArticleHit, qty = 1): Line => {
    const cp = customerPrices[a.id];
    return {
      key: newKey(), item_type: a.is_labor ? "labor" : "article", article_id: a.id, article_number: a.article_number, name: a.name,
      description: a.description, image_url: a.image_url, unit: a.unit, quantity: qty, unit_price_ore: cp ?? a.sale_price_ore,
      discount_percent: 0, vat_rate: Number(a.vat_rate), unit_minutes: a.is_labor ? 0 : a.est_install_minutes,
      unit_cost_ore: a.article_costs?.purchase_price_ore ?? null, source_item_id: null, price_note: cp !== undefined ? "Avtalspris" : null,
    };
  }, [customerPrices]);

  function addArticle(a: ArticleHit) {
    if (ctx.compat[a.id] === "incompatible") toast.warning(`${a.name} är markerad som ej kompatibel med vald modell.`);
    setLines((ls) => {
      const existing = ls.find((l) => l.article_id === a.id && l.item_type !== "labor");
      if (existing) return ls.map((l) => (l === existing ? { ...l, quantity: l.quantity + 1 } : l));
      return [...ls, articleToLine(a)];
    });
    touch();
  }

  async function addArticleById(id: string) {
    const { data } = await createClient().from("articles").select(ARTICLE_FIELDS).eq("id", id).single();
    if (data) addArticle(data as unknown as ArticleHit);
  }

  async function addFromBuild(buildId: string) {
    const sb = createClient();
    const { data } = await sb.from("build_items").select("item_type, article_id, article_number, name, description, unit, quantity, unit_price_ore, vat_rate, install_minutes, articles(" + ARTICLE_FIELDS + ", archived)").eq("build_id", buildId).eq("kind", "installed").order("position");
    const rows = (data ?? []) as unknown as { item_type: string; article_id: string | null; article_number: string | null; name: string; description: string | null; unit: string; quantity: number; unit_price_ore: number; vat_rate: number; install_minutes: number; articles: (ArticleHit & { archived: boolean }) | null }[];
    const add: Line[] = rows.filter((r) => r.item_type !== "labor").map((r) => r.articles && !r.articles.archived
      ? articleToLine(r.articles, Number(r.quantity))
      : { key: newKey(), item_type: "custom", article_id: null, article_number: r.article_number, name: r.name, description: r.description, image_url: null, unit: r.unit, quantity: Number(r.quantity), unit_price_ore: r.unit_price_ore, discount_percent: 0, vat_rate: Number(r.vat_rate), unit_minutes: Number(r.quantity) ? Math.round(r.install_minutes / Number(r.quantity)) : 0, unit_cost_ore: null, source_item_id: null, price_note: "Historiskt pris" });
    const labor = rows.find((r) => r.item_type === "labor");
    setLines((ls) => [...ls, ...add, ...(labor ? [laborLine(Number(labor.quantity))] : [])]);
    touch();
    toast.success(`${add.length} artiklar tillagda med aktuella priser`);
  }

  async function applyPackage(versionId: string) {
    if (lines.length && !confirm("Ersätt nuvarande rader med standardpaketet?")) return;
    const sb = createClient();
    const [{ data: v }, { data: items }] = await Promise.all([
      sb.from("standard_quote_versions").select("title, description, fixed_price_ore, show_item_prices, terms, validity_days").eq("id", versionId).single(),
      sb.from("standard_quote_items").select("id, item_type, article_id, article_number, name, description, image_url, unit, quantity, unit_price_ore, vat_rate, install_minutes, standard_quote_item_costs(unit_cost_ore)").eq("version_id", versionId).order("position"),
    ]);
    if (!v) return;
    setLines(((items ?? []) as unknown as { item_type: Line["item_type"]; article_id: string | null; article_number: string | null; name: string; description: string | null; image_url: string | null; unit: string; quantity: number; unit_price_ore: number; vat_rate: number; install_minutes: number; standard_quote_item_costs: { unit_cost_ore: number } | null }[]).map((i) => ({
      key: newKey(), item_type: i.item_type, article_id: i.article_id, article_number: i.article_number, name: i.name, description: i.description, image_url: i.image_url,
      unit: i.unit, quantity: Number(i.quantity), unit_price_ore: i.unit_price_ore, discount_percent: 0, vat_rate: Number(i.vat_rate),
      unit_minutes: Number(i.quantity) ? Math.round(i.install_minutes / Number(i.quantity)) : 0, unit_cost_ore: i.standard_quote_item_costs?.unit_cost_ore ?? null, source_item_id: null,
    })));
    setMeta((m) => ({ ...m, package_price: oreToInput(v.fixed_price_ore), price_display: v.show_item_prices ? "itemized" : "package", discount_type: "none", discount_value: "",
      customer_message: m.customer_message || v.description || "", other_terms: v.terms || m.other_terms,
      valid_until: new Date(Date.now() + v.validity_days * 86400000).toISOString().slice(0, 10) }));
    if (!header.title) setHeader((h) => ({ ...h, title: v.title }));
    touch();
    toast.success("Standardpaket inläst med fast paketpris");
  }

  function laborLine(hours?: number): Line {
    const mins = lines.reduce((s, l) => s + (l.item_type === "article" || l.item_type === "custom" ? l.unit_minutes * l.quantity : 0), 0);
    const h = hours ?? Math.max(0.5, Math.ceil(mins / 30) / 2);
    return { key: newKey(), item_type: "labor", article_id: null, article_number: null, name: "Montering", description: null, image_url: null, unit: "tim", quantity: h, unit_price_ore: settings.labor_rate_ore, discount_percent: 0, vat_rate: settings.default_vat_rate, unit_minutes: 0, unit_cost_ore: settings.labor_cost_ore, source_item_id: null };
  }
  const addLabor = () => { setLines((ls) => [...ls, laborLine()]); touch(); };
  const addCustom = () => { setLines((ls) => [...ls, { key: newKey(), item_type: "custom", article_id: null, article_number: null, name: "", description: null, image_url: null, unit: "st", quantity: 1, unit_price_ore: 0, discount_percent: 0, vat_rate: settings.default_vat_rate, unit_minutes: 0, unit_cost_ore: null, source_item_id: null, save_to_register: false }]); touch(); };
  const addText = () => { setLines((ls) => [...ls, { key: newKey(), item_type: "text", article_id: null, article_number: null, name: "", description: null, image_url: null, unit: "", quantity: 0, unit_price_ore: 0, discount_percent: 0, vat_rate: 0, unit_minutes: 0, unit_cost_ore: null, source_item_id: null }]); touch(); };
  const updateLine = (key: string, patch: Partial<Line>) => { setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l))); touch(); };
  const removeLine = (key: string) => { setLines((ls) => ls.filter((l) => l.key !== key)); touch(); };
  const moveLine = (key: string, dir: -1 | 1) => { setLines((ls) => { const i = ls.findIndex((l) => l.key === key); const j = i + dir; if (j < 0 || j >= ls.length) return ls; const c = [...ls]; [c[i], c[j]] = [c[j], c[i]]; return c; }); touch(); };

  const packageOre = meta.package_price.trim() ? parseSEKToOre(meta.package_price) : null;
  const totals = useMemo(() => calcQuoteTotals({
    items: lines.map((l) => ({ item_type: l.item_type, quantity: l.quantity, unit_price_ore: l.unit_price_ore, discount_percent: l.discount_percent, vat_rate: l.vat_rate, unit_cost_ore: l.unit_cost_ore, install_minutes: Math.round(l.unit_minutes * l.quantity) })),
    discount_type: meta.discount_type, discount_value: parseDecimal(meta.discount_value) ?? 0, package_price_ore: packageOre, default_vat_rate: settings.default_vat_rate,
  }), [lines, meta.discount_type, meta.discount_value, packageOre, settings.default_vat_rate]);
  const costsKnown = canViewCosts && lines.every((l) => l.item_type === "text" || l.unit_cost_ore !== null);

  function payload(): QuotePayload {
    return {
      quote_id: header.quote_id, title: header.title || null, customer_id: header.customer_id, contact_id: header.contact_id,
      brand_id: header.brand_id, model_id: header.model_id, generation_id: header.generation_id, variant_id: header.variant_id,
      model_year: header.model_year ? Number(header.model_year) : null, registration_number: header.registration_number || null, vin: header.vin || null,
      price_display: meta.price_display, discount_type: packageOre !== null ? "none" : meta.discount_type, discount_value: parseDecimal(meta.discount_value) ?? 0,
      package_price_ore: packageOre, customer_message: meta.customer_message || null, internal_notes: meta.internal_notes || null,
      payment_terms: meta.payment_terms || null, delivery_terms: meta.delivery_terms || null, other_terms: meta.other_terms || null, valid_until: meta.valid_until || null,
      items: lines.map((l) => ({
        item_type: l.item_type, article_id: l.article_id, article_number: l.article_number, name: l.name.trim(), description: l.description, image_url: l.image_url,
        unit: l.unit, quantity: l.quantity, unit_price_ore: l.unit_price_ore, discount_percent: l.discount_percent, vat_rate: l.vat_rate,
        install_minutes: Math.round(l.unit_minutes * l.quantity), unit_cost_ore: l.unit_cost_ore, source_item_id: l.source_item_id,
        save_to_register: l.save_to_register, register_article_number: l.register_article_number,
      })),
    };
  }

  async function save(send: boolean) {
    if (!lines.length) { toast.error("Lägg till minst en rad"); return; }
    const empty = lines.find((l) => !l.name.trim());
    if (empty) { toast.error("Alla rader måste ha en benämning"); return; }
    if (send && !header.customer_id) { toast.error("Välj kund innan offerten skickas"); return; }
    setSaving(send ? "send" : "save");
    try {
      const res = await saveQuote(payload(), { send });
      if (!res.ok) { toast.error(res.error); return; }
      toast.success(res.message);
      setDirty(false);
      router.push(`/offerter/${res.data!.quote_id}`);
      router.refresh();
    } finally { setSaving(null); }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const previewDoc: QuoteDocument = {
    kind: "quote", number: initial?.quoteNumber ?? "Förhandsgranskning", version_no: initial ? (initial.locked ? initial.versionNo + 1 : initial.versionNo) : 1,
    title: header.title, date: new Date().toISOString().slice(0, 10), valid_until: meta.valid_until,
    company: { name: settings.company_name, org_number: settings.org_number, vat_number: settings.vat_number, address: settings.address, postal_code: settings.postal_code, city: settings.city, phone: settings.phone, email: settings.email, website: settings.website, bankgiro: settings.bankgiro, logo_url: settings.logo_url, primary_color: settings.primary_color, intro: settings.quote_intro, footer: settings.quote_footer, show_product_images: settings.show_product_images, show_vehicle_image: settings.show_vehicle_image },
    customer: customer ? { name: customer.name, org_number: customer.org_number, email: customer.email, address: customer.address, postal_code: customer.postal_code, city: customer.city, contact: customer.customer_contacts.find((c) => c.id === header.contact_id) ?? null } : {},
    vehicle: { brand: brand?.name, model: model?.name, generation: gen?.name, years: gen ? `${gen.year_from ?? ""}–${gen.year_to ?? ""}` : undefined, variant: variant?.name, model_year: header.model_year ? Number(header.model_year) : undefined, registration_number: header.registration_number.toUpperCase() || undefined, vin: header.vin.toUpperCase() || undefined, image_url: gen?.image_url ?? model?.image_url ?? undefined },
    price_display: meta.price_display, message: meta.customer_message,
    items: lines.map((l) => {
      const pkg = meta.price_display === "package";
      const lt = l.item_type === "text" ? undefined : Math.round(l.quantity * l.unit_price_ore) - Math.round(Math.round(l.quantity * l.unit_price_ore) * l.discount_percent / 100);
      return { type: l.item_type, name: l.name, description: l.description ?? undefined, article_number: l.article_number ?? undefined, image_url: l.image_url ?? undefined, unit: l.unit, quantity: l.item_type === "text" ? undefined : l.quantity, unit_price_ore: pkg ? undefined : l.unit_price_ore, discount_percent: pkg || !l.discount_percent ? undefined : l.discount_percent, line_total_ore: pkg ? undefined : lt };
    }),
    totals: meta.price_display === "package" ? { net_ore: totals.net_ore, vat_ore: totals.vat_ore, total_ore: totals.total_ore, discount_ore: undefined }
      : { material_ore: totals.material_ore, labor_ore: totals.labor_ore, subtotal_ore: totals.subtotal_ore, discount_ore: totals.discount_ore > 0 ? totals.discount_ore : undefined, net_ore: totals.net_ore, vat_ore: totals.vat_ore, total_ore: totals.total_ore },
    terms: { payment: meta.payment_terms, delivery: meta.delivery_terms, other: meta.other_terms },
  };

  return (
    <div className="space-y-4">
      {initial?.locked && (
        <div className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm text-sky-900 dark:text-sky-100">
          <Lock className="mt-0.5 size-4 shrink-0" />
          <span>Version {initial.versionNo} är skickad och låst. När du sparar skapas <strong>version {initial.versionNo + 1}</strong> – den skickade versionen förblir oförändrad.</span>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_300px] 2xl:grid-cols-[340px_minmax(0,1fr)_340px]">
        {/* ---------------------------------------------------------- VÄNSTER */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><User className="size-4" /> 1. Kund</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <CustomerPicker customers={customers} value={header.customer_id} onChange={pickCustomer} autoFocus={!initial && !preset?.model_id} />
              {customer && customer.customer_contacts.length > 0 && (
                <NativeSelect value={header.contact_id ?? ""} onChange={(e) => setH({ contact_id: e.target.value || null })} aria-label="Kontaktperson">
                  <option value="">Ingen kontaktperson</option>
                  {customer.customer_contacts.map((c) => <option key={c.id} value={c.id}>{c.name}{c.title ? ` – ${c.title}` : ""}</option>)}
                </NativeSelect>
              )}
              {customer && customer.default_discount_percent > 0 && <p className="text-xs text-muted-foreground">Standardrabatt {formatNumber(customer.default_discount_percent)} %{Object.keys(customerPrices).length ? ` · ${Object.keys(customerPrices).length} avtalspriser` : ""}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Car className="size-4" /> 2. Fordon</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <VehiclePicker compact brands={brands} value={{ brand_id: header.brand_id, model_id: header.model_id, generation_id: header.generation_id, variant_id: header.variant_id, model_year: header.model_year }}
                onChange={(v) => setH({ brand_id: v.brand_id, model_id: v.model_id, generation_id: v.generation_id, variant_id: v.variant_id ?? null, model_year: v.model_year ?? "" })} />
              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-1"><Label className="text-xs text-muted-foreground">Reg.nr (valfritt)</Label><Input value={header.registration_number} onChange={(e) => setH({ registration_number: e.target.value.toUpperCase() })} placeholder="ABC123" className="uppercase" /></div>
                <div className="grid gap-1"><Label className="text-xs text-muted-foreground">Chassinr (valfritt)</Label><Input value={header.vin} onChange={(e) => setH({ vin: e.target.value.toUpperCase() })} className="uppercase" /></div>
              </div>
              {header.model_id && (
                <div className="border-t pt-3">
                  <VehicleContext modelId={header.model_id} generationId={header.generation_id} onData={setCtx} onAddArticle={addArticleById} onAddBuild={addFromBuild} onApplyPackage={applyPackage} />
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Search className="size-4" /> 3. Artiklar</CardTitle></CardHeader>
            <CardContent>
              <ArticleSearch inputRef={searchRef} categories={categories} onAdd={addArticle} compat={ctx.compat} installCounts={ctx.installCounts} customerPrices={customerPrices} />
            </CardContent>
          </Card>
        </div>

        {/* ---------------------------------------------------------- MITTEN */}
        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
              <div className="min-w-0 flex-1">
                <Input value={header.title} onChange={(e) => setH({ title: e.target.value })} placeholder="Rubrik, t.ex. Extraljuspaket Amarok" className="h-10 border-transparent bg-transparent px-0 text-lg font-semibold shadow-none focus-visible:border-input focus-visible:px-3" aria-label="Offertrubrik" />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" onClick={() => setPickerOpen(true)}><Search /> Artiklar</Button>
                <Button size="sm" variant="outline" onClick={addLabor}><Hammer /> Montering</Button>
                <Button size="sm" variant="outline" onClick={addCustom}><PackagePlus /> Tillfällig artikel</Button>
                <Button size="sm" variant="ghost" onClick={addText}><Type /> Text</Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {lines.length === 0 ? (
                <div className="m-5 flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                  <PackagePlus className="size-6" />
                  <p>Sök artiklar till vänster, använd ett standardpaket eller lägg till en tillfällig artikel.</p>
                  <Button size="sm" onClick={() => setPickerOpen(true)}><Search /> Sök artikel</Button>
                </div>
              ) : (
                <ul className="divide-y">
                  {lines.map((l, i) => <LineRow key={l.key} line={l} first={i === 0} last={i === lines.length - 1} canViewCosts={canViewCosts} categories={categories}
                    onChange={(p) => updateLine(l.key, p)} onRemove={() => removeLine(l.key)} onMove={(d) => moveLine(l.key, d)} />)}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><StickyNote className="size-4" /> Meddelande och villkor</CardTitle></CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <Field label="Meddelande till kund"><Textarea rows={3} value={meta.customer_message} onChange={(e) => setM({ customer_message: e.target.value })} placeholder={settings.quote_intro ?? ""} /></Field>
              <Field label="Interna anteckningar" hint="Visas aldrig för kunden."><Textarea rows={3} value={meta.internal_notes} onChange={(e) => setM({ internal_notes: e.target.value })} className="bg-amber-500/5" /></Field>
              {showTerms ? (
                <>
                  <Field label="Betalningsvillkor"><Textarea rows={2} value={meta.payment_terms} onChange={(e) => setM({ payment_terms: e.target.value })} /></Field>
                  <Field label="Leveransvillkor"><Textarea rows={2} value={meta.delivery_terms} onChange={(e) => setM({ delivery_terms: e.target.value })} /></Field>
                  <Field label="Övriga villkor" className="md:col-span-2"><Textarea rows={2} value={meta.other_terms} onChange={(e) => setM({ other_terms: e.target.value })} /></Field>
                </>
              ) : <button className="text-left text-sm text-primary hover:underline md:col-span-2" onClick={() => setShowTerms(true)}>Visa och redigera villkor (standardvillkor används)</button>}
            </CardContent>
          </Card>
        </div>

        {/* ---------------------------------------------------------- HÖGER */}
        <div className="lg:col-span-2 xl:col-span-1">
          <div className="space-y-4 xl:sticky xl:top-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Sammanställning</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                  {(["itemized", "package"] as const).map((d) => (
                    <button key={d} onClick={() => setM({ price_display: d })} className={cn("rounded-md px-2 py-1 text-xs font-medium", meta.price_display === d ? "bg-card shadow-sm" : "text-muted-foreground")}>{d === "itemized" ? "Artikelpriser" : "Endast paketpris"}</button>
                  ))}
                </div>
                <dl className="space-y-1.5">
                  <Row label="Material" value={formatSEK(totals.material_ore)} />
                  <Row label="Montering" value={formatSEK(totals.labor_ore)} />
                  <Row label="Delsumma" value={formatSEK(totals.subtotal_ore)} strong />
                </dl>
                <div className="grid grid-cols-[1fr_96px] gap-2">
                  <NativeSelect value={packageOre !== null ? "package" : meta.discount_type} onChange={(e) => {
                    const v = e.target.value;
                    if (v === "package") setM({ package_price: oreToInput(totals.net_ore), discount_type: "none" });
                    else setM({ discount_type: v as QuoteMeta["discount_type"], package_price: "" });
                  }} aria-label="Rabattyp">
                    <option value="none">Ingen rabatt</option><option value="percent">Rabatt i %</option><option value="amount">Rabatt i kr</option><option value="package">Fast paketpris</option>
                  </NativeSelect>
                  {packageOre !== null || meta.package_price !== "" ? (
                    <Input inputMode="decimal" value={meta.package_price} onChange={(e) => setM({ package_price: e.target.value })} aria-label="Paketpris" className="text-right" />
                  ) : (
                    <Input inputMode="decimal" disabled={meta.discount_type === "none"} value={meta.discount_value} onChange={(e) => setM({ discount_value: e.target.value })} aria-label="Rabatt" className="text-right" placeholder={meta.discount_type === "percent" ? "%" : "kr"} />
                  )}
                </div>
                <dl className="space-y-1.5 border-t pt-3">
                  {totals.discount_ore !== 0 && <Row label={totals.discount_ore > 0 ? "Rabatt" : "Påslag"} value={`${totals.discount_ore > 0 ? "−" : "+"}${formatSEK(Math.abs(totals.discount_ore))}`} className={totals.discount_ore > 0 ? "text-emerald-700 dark:text-emerald-400" : ""} />}
                  <Row label="Totalt exkl. moms" value={formatSEK(totals.net_ore)} strong />
                  <Row label="Moms" value={formatSEK(totals.vat_ore)} />
                  <div className="flex items-baseline justify-between border-t pt-2"><dt className="font-semibold">Totalt inkl. moms</dt><dd className="text-xl font-semibold tabular">{formatSEK(totals.total_ore)}</dd></div>
                </dl>
              </CardContent>
            </Card>
            {canViewCosts && (
              <Card className="border-amber-500/30 bg-amber-500/[0.03]">
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Lock className="size-3.5" /> Intern kalkyl</CardTitle></CardHeader>
                <CardContent className="text-sm">
                  <dl className="space-y-1.5">
                    <Row label="Materialkostnad (inköp)" value={formatSEK(totals.material_cost_ore)} />
                    <Row label="Monteringskostnad (intern)" value={formatSEK(totals.labor_cost_ore)} />
                    <Row label="Total inköpskostnad" value={formatSEK(totals.cost_ore)} strong />
                    <Row label="Täckningsbidrag" value={formatSEK(totals.contribution_ore)} strong className={totals.contribution_ore < 0 ? "text-red-600" : ""} />
                    <Row label="Marginal" value={formatPercent(totals.margin_percent)} className={(totals.margin_percent ?? 0) < 20 ? "text-amber-700 dark:text-amber-400" : ""} />
                    <Row label="Påslag" value={formatPercent(totals.markup_percent)} />
                  </dl>
                  {!costsKnown && <p className="mt-2 flex items-start gap-1 text-xs text-muted-foreground"><Info className="mt-0.5 size-3 shrink-0" /> Någon rad saknar inköpspris.</p>}
                </CardContent>
              </Card>
            )}
            <Card>
              <CardContent className="space-y-3 pt-5 text-sm">
                <div className="flex items-center justify-between text-muted-foreground"><span className="flex items-center gap-1"><Clock className="size-3.5" /> Beräknad monteringstid</span><span className="tabular text-foreground">{formatMinutes(totals.labor_minutes)}</span></div>
                <Field label="Giltig till"><Input type="date" value={meta.valid_until} onChange={(e) => setM({ valid_until: e.target.value })} /></Field>
                <div className="grid gap-2">
                  <Button onClick={() => save(false)} disabled={!!saving}>{saving === "save" ? <Loader2 className="animate-spin" /> : <Save />} Spara utkast <kbd className="ml-auto hidden rounded bg-primary-foreground/20 px-1 text-[10px] sm:inline">Ctrl S</kbd></Button>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" onClick={() => setPreview(true)} disabled={!lines.length}><Eye /> Förhandsgranska</Button>
                    <Tooltip content="Låser versionen som en oföränderlig ögonblicksbild och markerar som skickad"><Button variant="outline" onClick={() => save(true)} disabled={!!saving}>{saving === "send" ? <Loader2 className="animate-spin" /> : <Send />} Spara & lås</Button></Tooltip>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-w-3xl gap-3 p-4 sm:p-6" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).querySelector("input")?.focus(); }}>
          <DialogHeader>
            <DialogTitle>Välj artiklar</DialogTitle>
            <p className="text-sm text-muted-foreground">Klicka för att lägga till – klicka igen för att öka antalet. {model ? `Mest monterade på ${brand?.name} ${model.name} visas först.` : "Välj fordon först för att se modellens vanligaste artiklar överst."}</p>
          </DialogHeader>
          <ArticleSearch showAllWhenEmpty autoFocus clearOnAdd={false} listClassName="max-h-[55vh]" categories={categories} onAdd={addArticle}
            compat={ctx.compat} installCounts={ctx.installCounts} customerPrices={customerPrices}
            addedCounts={lines.reduce<Record<string, number>>((m, l) => { if (l.article_id && l.item_type !== "labor") m[l.article_id] = (m[l.article_id] ?? 0) + l.quantity; return m; }, {})} />
          <div className="flex items-center justify-between gap-2 border-t pt-3 text-sm">
            <span className="text-muted-foreground">{lines.filter((l) => l.item_type !== "text").length} rader i offerten · {formatSEK(totals.subtotal_ore)}</span>
            <Button onClick={() => setPickerOpen(false)}>Klar</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent className="max-w-5xl bg-slate-100 p-3 sm:p-6 dark:bg-slate-900">
          <DialogHeader><DialogTitle>Förhandsgranskning – så ser kunden offerten</DialogTitle></DialogHeader>
          <QuoteDocumentView doc={previewDoc} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Row({ label, value, strong, className }: { label: string; value: string; strong?: boolean; className?: string }) {
  return <div className={cn("flex items-baseline justify-between gap-2", className)}><dt className={strong ? "font-medium" : "text-muted-foreground"}>{label}</dt><dd className={cn("tabular", strong && "font-medium")}>{value}</dd></div>;
}

function MoneyInput({ ore, onChange, className, ariaLabel }: { ore: number | null; onChange: (ore: number | null) => void; className?: string; ariaLabel: string }) {
  const [v, setV] = useState(ore === null ? "" : oreToInput(ore));
  useEffect(() => { const parsed = parseSEKToOre(v); if (parsed !== ore) setV(ore === null ? "" : oreToInput(ore)); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ore]);
  return <Input inputMode="decimal" aria-label={ariaLabel} value={v} className={cn("h-8 text-right tabular", className)} onChange={(e) => { setV(e.target.value); onChange(e.target.value.trim() === "" ? null : parseSEKToOre(e.target.value)); }} />;
}

function NumInput({ value, onChange, ariaLabel, className }: { value: number; onChange: (n: number) => void; ariaLabel: string; className?: string }) {
  const [v, setV] = useState(formatNumber(value).replace(/\s/g, ""));
  useEffect(() => { if ((parseDecimal(v) ?? 0) !== value) setV(String(value).replace(".", ",")); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <Input inputMode="decimal" aria-label={ariaLabel} value={v} className={cn("h-8 text-right tabular", className)} onChange={(e) => { setV(e.target.value); const n = parseDecimal(e.target.value); if (n !== null && n >= 0) onChange(n); }} onFocus={(e) => e.target.select()} />;
}

function LineRow({ line: l, first, last, canViewCosts, categories, onChange, onRemove, onMove }: {
  line: Line; first: boolean; last: boolean; canViewCosts: boolean; categories: CategoryOpt[];
  onChange: (p: Partial<Line>) => void; onRemove: () => void; onMove: (d: -1 | 1) => void;
}) {
  const [showDesc, setShowDesc] = useState(false);
  const lt = Math.round(l.quantity * l.unit_price_ore) - Math.round(Math.round(l.quantity * l.unit_price_ore) * l.discount_percent / 100);
  const editableName = l.item_type !== "article";
  const typeBadge = { article: null, labor: <Badge variant="violet">Montering</Badge>, custom: <Badge variant="amber">Tillfällig</Badge>, text: <Badge variant="gray">Text</Badge> }[l.item_type];
  const margin = canViewCosts && l.unit_cost_ore !== null && lt > 0 ? ((lt - l.unit_cost_ore * l.quantity) / lt) * 100 : null;

  if (l.item_type === "text") {
    return (
      <li className="flex items-center gap-2 px-4 py-2">
        <Type className="size-4 text-muted-foreground" />
        <Input value={l.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="Rubrik eller textrad i offerten" className="h-8 flex-1 font-medium" autoFocus={!l.name} />
        <RowTools first={first} last={last} onMove={onMove} onRemove={onRemove} />
      </li>
    );
  }
  return (
    <li className="px-4 py-3">
      <div className="flex gap-3">
        <div className="hidden size-11 shrink-0 overflow-hidden rounded-md border sm:block"><ProductImage src={l.image_url} alt="" /></div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              {editableName ? (
                <Input value={l.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="Benämning" className="h-8 font-medium" autoFocus={!l.name} />
              ) : <div className="truncate font-medium leading-8">{l.name}</div>}
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                {typeBadge}
                {l.article_number && <span className="font-mono">{l.article_number}</span>}
                {l.price_note && <Badge variant="green" className="px-1.5 py-0">{l.price_note}</Badge>}
                {l.unit_minutes > 0 && <span>· {formatMinutes(Math.round(l.unit_minutes * l.quantity))}</span>}
                <button className="text-primary hover:underline" onClick={() => setShowDesc((s) => !s)}>{showDesc ? "Dölj beskrivning" : l.description ? "Beskrivning" : "+ beskrivning"}</button>
              </div>
            </div>
            <RowTools first={first} last={last} onMove={onMove} onRemove={onRemove} />
          </div>
          {showDesc && <Textarea rows={2} value={l.description ?? ""} onChange={(e) => onChange({ description: e.target.value })} placeholder="Beskrivning som visas för kunden" />}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[90px_70px_120px_70px_minmax(110px,1fr)] sm:items-end">
            <div className="grid gap-0.5"><span className="text-[11px] text-muted-foreground">Antal</span><NumInput value={l.quantity} onChange={(n) => onChange({ quantity: n })} ariaLabel="Antal" /></div>
            <div className="grid gap-0.5"><span className="text-[11px] text-muted-foreground">Enhet</span>
              {l.item_type === "article" ? <div className="flex h-8 items-center text-sm">{l.unit}</div> : <Input className="h-8" value={l.unit} onChange={(e) => onChange({ unit: e.target.value })} aria-label="Enhet" />}
            </div>
            <div className="grid gap-0.5"><span className="text-[11px] text-muted-foreground">À-pris exkl. moms</span><MoneyInput ore={l.unit_price_ore} onChange={(o) => onChange({ unit_price_ore: o ?? 0, price_note: null })} ariaLabel="À-pris" /></div>
            <div className="grid gap-0.5"><span className="text-[11px] text-muted-foreground">Rabatt %</span><NumInput value={l.discount_percent} onChange={(n) => onChange({ discount_percent: Math.min(100, n) })} ariaLabel="Radrabatt" /></div>
            <div className="col-span-2 grid gap-0.5 text-right sm:col-span-1"><span className="text-[11px] text-muted-foreground">Summa</span><div className="flex h-8 items-center justify-end font-medium tabular">{formatSEK(lt)}</div></div>
          </div>
          {(l.item_type === "custom" || (canViewCosts && l.item_type !== "article")) && (
            <div className="flex flex-wrap items-end gap-3 rounded-md bg-muted/50 p-2">
              {(canViewCosts || l.item_type === "custom") && (
                <div className="grid w-32 gap-0.5"><span className="text-[11px] text-muted-foreground">Inköpspris/enhet</span><MoneyInput ore={l.unit_cost_ore} onChange={(o) => onChange({ unit_cost_ore: o })} ariaLabel="Inköpspris" /></div>
              )}
              {l.item_type === "custom" && (
                <>
                  <div className="grid w-28 gap-0.5"><span className="text-[11px] text-muted-foreground">Min/enhet</span><NumInput value={l.unit_minutes} onChange={(n) => onChange({ unit_minutes: Math.round(n) })} ariaLabel="Monteringstid" /></div>
                  <label className="flex h-8 items-center gap-2 text-xs"><Checkbox checked={!!l.save_to_register} onCheckedChange={(c) => onChange({ save_to_register: !!c })} /> <BookmarkPlus className="size-3.5" /> Spara i artikelregistret</label>
                  {l.save_to_register && (
                    <>
                      <Input className="h-8 w-36 font-mono text-xs" placeholder="Artikelnr (auto)" value={l.register_article_number ?? ""} onChange={(e) => onChange({ register_article_number: e.target.value })} aria-label="Artikelnummer" />
                      <CategorySelect categories={categories} />
                    </>
                  )}
                </>
              )}
            </div>
          )}
          {canViewCosts && l.item_type === "article" && l.unit_cost_ore !== null && (
            <div className="text-right text-[11px] text-muted-foreground">Inköp {formatSEK(l.unit_cost_ore)} · TB {formatSEK(lt - l.unit_cost_ore * l.quantity)} · {formatPercent(margin)}</div>
          )}
        </div>
      </div>
    </li>
  );
}

function CategorySelect({ categories }: { categories: CategoryOpt[] }) {
  // Kategorin kan justeras i artikelregistret efter sparande; här visas en ledtråd.
  void categories;
  return <span className="text-[11px] text-muted-foreground">Kategori kan sättas i artikelregistret</span>;
}

function RowTools({ first, last, onMove, onRemove }: { first: boolean; last: boolean; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  return (
    <div className="flex shrink-0 items-center">
      <Button size="icon-sm" variant="ghost" className="size-7" disabled={first} onClick={() => onMove(-1)} aria-label="Flytta upp"><ChevronUp /></Button>
      <Button size="icon-sm" variant="ghost" className="size-7" disabled={last} onClick={() => onMove(1)} aria-label="Flytta ned"><ChevronDown /></Button>
      <Button size="icon-sm" variant="ghost" className="size-7 text-muted-foreground hover:text-destructive" onClick={onRemove} aria-label="Ta bort rad"><Trash2 /></Button>
    </div>
  );
}

export { MoneyInput, NumInput, RowTools };
