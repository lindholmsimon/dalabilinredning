"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play, CheckCircle2, Archive, Copy, Pencil, Trash2, FileText, Images, ClipboardList, PackageCheck, Clock, Save, RotateCcw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BuildItemsEditor, toPayload, type BuildLine } from "@/components/app/build-items-editor";
import { QuoteFromBuildButton } from "@/components/app/quote-from-build";
import { CustomerPicker } from "@/components/app/customer-picker";
import { VehiclePicker, type VehicleValue } from "@/components/app/vehicle-picker";
import { UploadButton } from "@/components/app/image-upload";
import { useAction } from "@/components/app/use-action";
import { newKey, type BrandOpt, type CategoryOpt, type CustomerOpt, type Settings } from "@/components/quote-builder/types";
import { formatDate, formatMinutes, formatSEK, oreToInput, parseSEKToOre, parseDecimal } from "@/lib/format";
import { setBuildStatus, saveBuildItems, updateBuild, updateBuildWork, addBuildImage, deleteBuildFile, addBuildDocument, signedUrl, updateImageCaption, createBuildFrom } from "../actions";

export function BuildHeaderActions({ id, buildNumber, status, canWork, manage, canQuote }: { id: string; buildNumber: string; status: string; canWork: boolean; manage: boolean; canQuote: boolean }) {
  const { pending, run } = useAction();
  const router = useRouter();
  return (
    <>
      {canQuote && <QuoteFromBuildButton buildId={id} buildNumber={buildNumber} variant="outline" size="default" />}
      {manage && <Button variant="outline" disabled={pending} onClick={() => run(() => createBuildFrom("build", id, null), { onSuccess: (d) => router.push(`/byggnationer/${d!.build_id}`) })}><Copy /> Ny byggnation från denna</Button>}
      {canWork && status === "planned" && <Button disabled={pending} onClick={() => run(() => setBuildStatus(id, "in_progress"))}><Play /> Starta</Button>}
      {canWork && status === "in_progress" && <Button disabled={pending} className="bg-emerald-600 hover:bg-emerald-700" onClick={() => confirm("Markera som färdig? Faktiskt monterade artiklar blir sökbara i fordonshistoriken. Om inga monterade artiklar registrerats kopieras de planerade.") && run(() => setBuildStatus(id, "completed"))}><CheckCircle2 /> Markera färdig</Button>}
      {canWork && status === "completed" && <Button variant="ghost" disabled={pending} onClick={() => run(() => setBuildStatus(id, "in_progress"))}><RotateCcw /> Återöppna</Button>}
      {manage && status === "completed" && <Button variant="outline" disabled={pending} onClick={() => confirm("Arkivera byggnationen? Den låses permanent.") && run(() => setBuildStatus(id, "archived"))}><Archive /> Arkivera</Button>}
    </>
  );
}

export function ItemsTabs({ id, planned, installed, categories, settings, canViewCosts, canEditPlanned, canEditInstalled, status }: {
  id: string; planned: BuildLine[]; installed: BuildLine[]; categories: CategoryOpt[]; settings: Settings; canViewCosts: boolean; canEditPlanned: boolean; canEditInstalled: boolean; status: string;
}) {
  const [p, setP] = useState(planned);
  const [inst, setInst] = useState(installed);
  const { pending, run } = useAction();
  const copyPlanned = () => setInst(p.map((l) => ({ ...l, key: newKey(), source_item_id: l.source_item_id })));
  const diff = installed.length > 0 && (installed.length !== planned.length || installed.some((l, i) => planned[i]?.article_id !== l.article_id || planned[i]?.quantity !== l.quantity));
  return (
    <Card>
      <CardContent className="pt-5">
        <Tabs defaultValue={status === "planned" ? "planned" : "installed"}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <TabsList>
              <TabsTrigger value="planned"><ClipboardList /> Planerat ({planned.length})</TabsTrigger>
              <TabsTrigger value="installed"><PackageCheck /> Faktiskt monterat ({installed.length})</TabsTrigger>
            </TabsList>
            {diff && <Badge variant="amber">Avvikelse mot plan</Badge>}
          </div>
          <TabsContent value="planned">
            <BuildItemsEditor lines={p} setLines={(fn) => setP(fn)} categories={categories} laborRate={settings.labor_rate_ore} laborCost={settings.labor_cost_ore} canViewCosts={canViewCosts}
              readOnly={!canEditPlanned} saving={pending} onSave={() => run(() => saveBuildItems(id, "planned", toPayload(p)))} />
          </TabsContent>
          <TabsContent value="installed">
            <p className="mb-3 text-sm text-muted-foreground">Registrera det som faktiskt monterades. Detta blir fordonsmodellens historik när byggnationen markeras som färdig. Historiska rader påverkas inte av senare prisändringar.</p>
            {canEditInstalled && inst.length === 0 && p.length > 0 && <Button size="sm" variant="outline" className="mb-3" onClick={copyPlanned}><Copy /> Kopiera planerade artiklar</Button>}
            <BuildItemsEditor lines={inst} setLines={(fn) => setInst(fn)} categories={categories} laborRate={settings.labor_rate_ore} laborCost={settings.labor_cost_ore} canViewCosts={canViewCosts}
              readOnly={!canEditInstalled} saving={pending} onSave={() => run(() => saveBuildItems(id, "installed", toPayload(inst)))} />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

interface BuildData { title: string | null; customer_id: string | null; customer_name: string | null; brand_id: string | null; model_id: string | null; generation_id: string | null; variant_id: string | null; model_year: number | null; registration_number: string | null; vin: string | null; mechanic_id: string | null; mechanic_name: string | null; start_date: string | null; end_date: string | null; estimated_minutes: number; actual_minutes: number | null; sale_price_ore: number; install_notes: string | null }

export function BuildInfo({ id, build: b, manage, canWork, brands, customers, mechanics, showPrice }: { id: string; build: BuildData; manage: boolean; canWork: boolean; brands: BrandOpt[]; customers: CustomerOpt[]; mechanics: { id: string; name: string }[]; showPrice: boolean }) {
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [work, setWork] = useState({ actual: b.actual_minutes ? String(Math.round(b.actual_minutes / 6) / 10).replace(".", ",") : "", notes: b.install_notes ?? "", start: b.start_date ?? "", end: b.end_date ?? "" });
  const [e, setE] = useState({ title: b.title ?? "", customer_id: b.customer_id, registration_number: b.registration_number ?? "", vin: b.vin ?? "", mechanic_id: b.mechanic_id ?? "", sale_price: oreToInput(b.sale_price_ore), estimated: String(b.estimated_minutes) });
  const [veh, setVeh] = useState<VehicleValue>({ brand_id: b.brand_id, model_id: b.model_id, generation_id: b.generation_id, variant_id: b.variant_id, model_year: b.model_year ? String(b.model_year) : "" });
  const diff = b.actual_minutes !== null ? b.actual_minutes - b.estimated_minutes : null;
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between pb-2"><CardTitle className="text-sm">Uppgifter</CardTitle>{manage && <Button size="sm" variant="ghost" onClick={() => setOpen(true)}><Pencil /> Redigera</Button>}</CardHeader>
      <CardContent className="space-y-3 text-sm">
        <dl className="grid grid-cols-[120px_1fr] gap-y-1.5">
          <dt className="text-muted-foreground">Kund</dt><dd>{b.customer_id ? <Link className="hover:text-primary" href={`/kunder/${b.customer_id}`}>{b.customer_name}</Link> : "–"}</dd>
          <dt className="text-muted-foreground">Reg.nr</dt><dd>{b.registration_number ?? "–"}</dd>
          <dt className="text-muted-foreground">Chassinr</dt><dd className="break-all">{b.vin ?? "–"}</dd>
          <dt className="text-muted-foreground">Årsmodell</dt><dd>{b.model_year ?? "–"}</dd>
          <dt className="text-muted-foreground">Montör</dt><dd>{b.mechanic_name ?? "Ej tilldelad"}</dd>
          {showPrice && <><dt className="text-muted-foreground">Försäljningspris</dt><dd className="tabular">{formatSEK(b.sale_price_ore)}</dd></>}
          <dt className="text-muted-foreground">Beräknad tid</dt><dd>{formatMinutes(b.estimated_minutes)}</dd>
          <dt className="text-muted-foreground">Faktisk tid</dt><dd>{formatMinutes(b.actual_minutes)}{diff !== null && <span className={diff > 0 ? " text-red-600" : " text-emerald-600"}> ({diff > 0 ? "+" : ""}{formatMinutes(Math.abs(diff))}{diff > 0 ? " över" : " under"})</span>}</dd>
          <dt className="text-muted-foreground">Datum</dt><dd>{formatDate(b.start_date)} – {formatDate(b.end_date)}</dd>
        </dl>
        {canWork ? (
          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground"><Clock className="size-3.5" /> Arbetsrapport</div>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Faktisk tid (h)"><Input inputMode="decimal" value={work.actual} onChange={(ev) => setWork({ ...work, actual: ev.target.value })} placeholder="3,5" /></Field>
              <Field label="Start"><Input type="date" value={work.start} onChange={(ev) => setWork({ ...work, start: ev.target.value })} /></Field>
              <Field label="Slut"><Input type="date" value={work.end} onChange={(ev) => setWork({ ...work, end: ev.target.value })} /></Field>
            </div>
            <Field label="Monteringsanteckningar"><Textarea rows={4} value={work.notes} onChange={(ev) => setWork({ ...work, notes: ev.target.value })} placeholder="Hur gick monteringen? Problem, lösningar, placering…" /></Field>
            <Button size="sm" disabled={pending} onClick={() => { const h = parseDecimal(work.actual); run(() => updateBuildWork(id, { actual_minutes: h === null ? null : Math.round(h * 60), install_notes: work.notes || null, start_date: work.start || null, end_date: work.end || null })); }}><Save /> Spara arbetsrapport</Button>
          </div>
        ) : b.install_notes && <p className="whitespace-pre-line border-t pt-3 text-muted-foreground">{b.install_notes}</p>}
      </CardContent>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Redigera byggnation</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <Field label="Rubrik"><Input value={e.title} onChange={(ev) => setE({ ...e, title: ev.target.value })} /></Field>
            <Field label="Kund"><CustomerPicker customers={customers} value={e.customer_id} onChange={(c) => setE({ ...e, customer_id: c })} /></Field>
            <VehiclePicker brands={brands} value={veh} onChange={setVeh} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Reg.nr"><Input className="uppercase" value={e.registration_number} onChange={(ev) => setE({ ...e, registration_number: ev.target.value.toUpperCase() })} /></Field>
              <Field label="Chassinr"><Input className="uppercase" value={e.vin} onChange={(ev) => setE({ ...e, vin: ev.target.value.toUpperCase() })} /></Field>
              <Field label="Montör"><NativeSelect value={e.mechanic_id} onChange={(ev) => setE({ ...e, mechanic_id: ev.target.value })}><option value="">Ej tilldelad</option>{mechanics.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</NativeSelect></Field>
              <Field label="Försäljningspris exkl. moms"><Input inputMode="decimal" value={e.sale_price} onChange={(ev) => setE({ ...e, sale_price: ev.target.value })} /></Field>
              <Field label="Beräknad tid (min)"><Input inputMode="numeric" value={e.estimated} onChange={(ev) => setE({ ...e, estimated: ev.target.value.replace(/\D/g, "") })} /></Field>
            </div>
          </div>
          <DialogFooter><Button disabled={pending} onClick={() => run(() => updateBuild(id, {
            title: e.title || null, customer_id: e.customer_id, brand_id: veh.brand_id, model_id: veh.model_id, generation_id: veh.generation_id, variant_id: veh.variant_id ?? null,
            model_year: veh.model_year ? Number(veh.model_year) : null, registration_number: e.registration_number || null, vin: e.vin || null, mechanic_id: e.mechanic_id || null,
            start_date: work.start || null, end_date: work.end || null, sale_price_ore: parseSEKToOre(e.sale_price) ?? 0, estimated_minutes: Number(e.estimated) || 0,
          }), { onSuccess: () => setOpen(false) })}>Spara</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

const CATS = { before: "Före montering", during: "Under montering", after: "Efter montering", wiring: "Kopplingsscheman" } as const;
const DOCS = { wiring: "Kopplingsschema", instruction: "Monteringsanvisning", protocol: "Protokoll", other: "Övrigt" } as const;

export function MediaPanel({ id, images, docs, canWork, manage, userId }: { id: string; images: { id: string; storage_path: string; category: string; caption: string | null; url: string | null; uploaded_by: string | null }[]; docs: { id: string; name: string; storage_path: string; doc_type: string; created_at: string; uploaded_by: string | null }[]; canWork: boolean; manage: boolean; userId: string }) {
  const { run } = useAction();
  const [cat, setCat] = useState<keyof typeof CATS>("during");
  const [docType, setDocType] = useState<keyof typeof DOCS>("wiring");
  const [view, setView] = useState<{ url: string; caption: string; id: string } | null>(null);
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Images className="size-4" /> Bilder och dokument</CardTitle><CardDescription>Lagras privat – endast behöriga användare kan se dem.</CardDescription></CardHeader>
      <CardContent className="space-y-5">
        {(Object.keys(CATS) as (keyof typeof CATS)[]).map((k) => {
          const list = images.filter((i) => i.category === k);
          if (!list.length && !canWork) return null;
          return (
            <div key={k}>
              <div className="mb-2 text-sm font-medium">{CATS[k]} <span className="text-muted-foreground">({list.length})</span></div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                {list.map((img) => (
                  <button key={img.id} onClick={() => img.url && setView({ url: img.url, caption: img.caption ?? "", id: img.id })} className="group relative aspect-square overflow-hidden rounded-lg bg-muted">
                    {img.url && <img src={img.url} alt={img.caption ?? CATS[k]} className="h-full w-full object-cover transition group-hover:scale-105" />}
                    {img.caption && <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-0.5 text-[11px] text-white">{img.caption}</span>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {canWork && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed p-3">
            <NativeSelect className="w-48" value={cat} onChange={(e) => setCat(e.target.value as keyof typeof CATS)} aria-label="Bildkategori">{Object.entries(CATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect>
            <UploadButton bucket="internal" prefix={`builds/${id}`} multiple label="Ladda upp bilder" accept="image/*" onUploaded={({ path }) => run(() => addBuildImage(id, path, cat, null))} />
          </div>
        )}
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium"><FileText className="size-4" /> Dokument</div>
          <div className="space-y-1.5">
            {docs.map((d) => (
              <div key={d.id} className="flex items-center gap-2 rounded-lg border p-2 text-sm">
                <button className="min-w-0 flex-1 truncate text-left hover:text-primary" onClick={() => run(() => signedUrl(d.storage_path), { onSuccess: (r) => window.open(r!.url, "_blank", "noopener") })}>{d.name}</button>
                <Badge variant="secondary">{DOCS[d.doc_type as keyof typeof DOCS]}</Badge>
                <span className="hidden text-xs text-muted-foreground sm:inline">{formatDate(d.created_at)}</span>
                {(manage || d.uploaded_by === userId) && canWork && <Button size="icon-sm" variant="ghost" onClick={() => confirm("Ta bort dokumentet?") && run(() => deleteBuildFile("build_documents", d.id, id))} aria-label="Ta bort"><Trash2 /></Button>}
              </div>
            ))}
            {!docs.length && <p className="text-sm text-muted-foreground">Inga dokument.</p>}
          </div>
          {canWork && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <NativeSelect className="w-48" value={docType} onChange={(e) => setDocType(e.target.value as keyof typeof DOCS)} aria-label="Dokumenttyp">{Object.entries(DOCS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect>
              <UploadButton bucket="internal" prefix={`builds/${id}`} accept=".pdf,image/*,.doc,.docx,.xlsx" label="Ladda upp dokument" onUploaded={({ path, name }) => run(() => addBuildDocument(id, path, name, docType))} />
            </div>
          )}
        </div>
      </CardContent>
      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader><DialogTitle>Bild</DialogTitle></DialogHeader>
          {view && (
            <>
              <img src={view.url} alt={view.caption} className="max-h-[65vh] w-full rounded-lg object-contain" />
              {canWork && (
                <div className="flex gap-2">
                  <Input value={view.caption} onChange={(e) => setView({ ...view, caption: e.target.value })} placeholder="Bildtext" />
                  <Button variant="outline" onClick={() => run(() => updateImageCaption(view.id, id, view.caption))}><Save /> Spara</Button>
                  <Button variant="ghost" onClick={() => confirm("Ta bort bilden?") && run(() => deleteBuildFile("build_images", view.id, id), { onSuccess: () => setView(null) })}><Trash2 /></Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
