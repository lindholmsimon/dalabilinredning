"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Copy, FileText, ExternalLink, Link2, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/label";
import { UploadButton } from "@/components/app/image-upload";
import { useAction } from "@/components/app/use-action";
import { COMPAT_STATUS } from "@/components/app/status";
import { formatDate } from "@/lib/format";
import { saveCompatibility, addArticleDocument, removeArticleDocument, getDocumentUrl, duplicateArticle, deleteArticle } from "../actions";

type Status = "confirmed" | "incompatible" | "unknown";
interface CompatRow { brand_id: string; model_id: string | null; generation_id: string | null; status: Status; note: string | null; verified_by_name?: string | null; verified_at?: string | null }
type Brands = { id: string; name: string; vehicle_models: { id: string; name: string; vehicle_generations: { id: string; name: string; year_from: number | null; year_to: number | null }[] }[] }[];

export function HeaderActions({ id }: { id: string }) {
  const { run, pending } = useAction();
  const router = useRouter();
  return (
    <>
      <Button variant="outline" disabled={pending} onClick={() => run(() => duplicateArticle(id), { onSuccess: (d) => router.push(`/artiklar/${d!.id}`) })}><Copy /> Duplicera</Button>
      <Button variant="ghost" disabled={pending} onClick={() => confirm("Ta bort artikeln permanent? Artiklar med historik kan endast arkiveras.") && run(() => deleteArticle(id), { onSuccess: () => router.push("/artiklar") })}><Trash2 /> Ta bort</Button>
    </>
  );
}

export function CompatibilityEditor({ articleId, rows: initial, brands, canEdit }: { articleId: string; rows: CompatRow[]; brands: Brands; canEdit: boolean }) {
  const [rows, setRows] = useState<CompatRow[]>(initial);
  const [dirty, setDirty] = useState(false);
  const { pending, run } = useAction();
  const update = (i: number, patch: Partial<CompatRow>) => { setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x))); setDirty(true); };
  const models = (bid: string) => brands.find((b) => b.id === bid)?.vehicle_models ?? [];
  const gens = (bid: string, mid: string | null) => models(bid).find((m) => m.id === mid)?.vehicle_generations ?? [];

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-2">
        <div><CardTitle>Kompatibla fordon</CardTitle><CardDescription>Ange bekräftad, ej kompatibel eller okänd per märke, modell eller generation.</CardDescription></div>
        {canEdit && <Button size="sm" variant="outline" onClick={() => { setRows((r) => [...r, { brand_id: brands[0]?.id ?? "", model_id: null, generation_id: null, status: "unknown", note: null }]); setDirty(true); }}><Plus /> Lägg till</Button>}
      </CardHeader>
      <CardContent className="space-y-2">
        {rows.length === 0 && <p className="text-sm text-muted-foreground">Ingen kompatibilitet angiven.</p>}
        {rows.map((r, i) => (
          <div key={i} className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_1fr_1fr_150px_auto]">
            <NativeSelect disabled={!canEdit} value={r.brand_id} onChange={(e) => update(i, { brand_id: e.target.value, model_id: null, generation_id: null })} aria-label="Märke">{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</NativeSelect>
            <NativeSelect disabled={!canEdit} value={r.model_id ?? ""} onChange={(e) => update(i, { model_id: e.target.value || null, generation_id: null })} aria-label="Modell"><option value="">Alla modeller</option>{models(r.brand_id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</NativeSelect>
            <NativeSelect disabled={!canEdit || !r.model_id} value={r.generation_id ?? ""} onChange={(e) => update(i, { generation_id: e.target.value || null })} aria-label="Generation"><option value="">Alla generationer</option>{gens(r.brand_id, r.model_id).map((g) => <option key={g.id} value={g.id}>{g.name} ({g.year_from}–{g.year_to ?? ""})</option>)}</NativeSelect>
            <NativeSelect disabled={!canEdit} value={r.status} onChange={(e) => update(i, { status: e.target.value as Status })} aria-label="Status">{Object.entries(COMPAT_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</NativeSelect>
            {canEdit ? <Button size="icon" variant="ghost" onClick={() => { setRows((x) => x.filter((_, j) => j !== i)); setDirty(true); }} aria-label="Ta bort"><Trash2 /></Button> : <span />}
            <Input disabled={!canEdit} className="sm:col-span-4" placeholder="Anteckning (t.ex. kräver adapter)" value={r.note ?? ""} onChange={(e) => update(i, { note: e.target.value })} />
            {r.verified_at && <div className="self-center text-xs text-muted-foreground">Verifierad {formatDate(r.verified_at)}{r.verified_by_name ? ` av ${r.verified_by_name}` : ""}</div>}
          </div>
        ))}
        {canEdit && dirty && <div className="flex justify-end"><Button disabled={pending} onClick={() => run(() => saveCompatibility(articleId, rows.map((r) => ({ brand_id: r.brand_id, model_id: r.model_id, generation_id: r.generation_id, status: r.status, note: r.note }))), { onSuccess: () => setDirty(false) })}><Save /> Spara kompatibilitet</Button></div>}
      </CardContent>
    </Card>
  );
}

const DOC_TYPES = { instruction: "Monteringsanvisning", datasheet: "Datablad", wiring: "Kopplingsschema", other: "Övrigt" } as const;

export function DocumentsPanel({ articleId, docs, canEdit }: { articleId: string; docs: { id: string; name: string; storage_path: string | null; url: string | null; doc_type: string; created_at: string }[]; canEdit: boolean }) {
  const { run } = useAction();
  const [docType, setDocType] = useState<keyof typeof DOC_TYPES>("instruction");
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState({ name: "", url: "" });
  const open = (d: { storage_path: string | null; url: string | null }) => {
    if (d.url) { window.open(d.url, "_blank", "noopener"); return; }
    if (d.storage_path) run(() => getDocumentUrl(d.storage_path!), { onSuccess: (r) => window.open(r!.url, "_blank", "noopener") });
  };
  return (
    <Card>
      <CardHeader><CardTitle>Dokument & anvisningar</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {docs.map((d) => (
          <div key={d.id} className="flex items-center gap-2 rounded-lg border p-2 text-sm">
            <FileText className="size-4 shrink-0 text-muted-foreground" />
            <button className="min-w-0 flex-1 truncate text-left hover:text-primary" onClick={() => open(d)}>{d.name}<div className="text-xs text-muted-foreground">{DOC_TYPES[d.doc_type as keyof typeof DOC_TYPES]}</div></button>
            {d.url && <ExternalLink className="size-3.5 text-muted-foreground" />}
            {canEdit && <Button size="icon-sm" variant="ghost" onClick={() => confirm("Ta bort dokumentet?") && run(() => removeArticleDocument(d.id, articleId))} aria-label="Ta bort"><Trash2 /></Button>}
          </div>
        ))}
        {!docs.length && <p className="text-sm text-muted-foreground">Inga dokument.</p>}
        {canEdit && (
          <div className="space-y-2 border-t pt-3">
            <NativeSelect value={docType} onChange={(e) => setDocType(e.target.value as keyof typeof DOC_TYPES)} aria-label="Dokumenttyp">{Object.entries(DOC_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect>
            <div className="flex flex-wrap gap-2">
              <UploadButton bucket="internal" prefix={`articles/${articleId}`} accept=".pdf,image/*,.doc,.docx" label="Ladda upp fil"
                onUploaded={({ path, name }) => run(() => addArticleDocument(articleId, { name, storage_path: path, doc_type: docType }))} />
              <Button size="sm" variant="outline" onClick={() => setLinkOpen(true)}><Link2 /> Lägg till länk</Button>
            </div>
          </div>
        )}
      </CardContent>
      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Lägg till dokumentlänk</DialogTitle></DialogHeader>
          <Field label="Namn"><Input value={link.name} onChange={(e) => setLink({ ...link, name: e.target.value })} /></Field>
          <Field label="URL"><Input type="url" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} placeholder="https://" /></Field>
          <DialogFooter><Button onClick={() => run(() => addArticleDocument(articleId, { name: link.name || link.url, url: link.url, doc_type: docType }), { onSuccess: () => { setLinkOpen(false); setLink({ name: "", url: "" }); } })} disabled={!link.url.startsWith("http")}>Spara</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
