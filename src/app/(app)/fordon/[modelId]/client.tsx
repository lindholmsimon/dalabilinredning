"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus, BookOpen, AlertTriangle, StickyNote, Trash2, Pencil, Lightbulb } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UploadButton } from "@/components/app/image-upload";
import { useAction } from "@/components/app/use-action";
import { formatDate } from "@/lib/format";
import { saveVehicleNode, saveKnowledge, deleteKnowledge } from "../actions";

export function ModelImageEditor({ modelId, brandId, name, vehicleType }: { modelId: string; brandId: string; name: string; vehicleType: string | null }) {
  const { run } = useAction();
  return (
    <UploadButton bucket="media" prefix={`vehicles/${modelId}`} label="Byt bild" variant="secondary"
      onUploaded={({ url }) => run(() => saveVehicleNode("model", { id: modelId, brand_id: brandId, name, vehicle_type: vehicleType ?? "", image_url: url ?? "" }), { success: "Bilden uppdaterad" })} />
  );
}

export function GenerationFilter({ gens, years }: { gens: { id: string; name: string; year_from: number | null; year_to: number | null }[]; years: number[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const setParam = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v); else p.delete(k);
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
        <button onClick={() => setParam("gen", "")} className={`rounded-md px-3 py-1 text-sm ${!sp.get("gen") ? "bg-card shadow-sm" : "text-muted-foreground"}`}>Alla generationer</button>
        {gens.map((g) => (
          <button key={g.id} onClick={() => setParam("gen", g.id)} className={`rounded-md px-3 py-1 text-sm ${sp.get("gen") === g.id ? "bg-card shadow-sm" : "text-muted-foreground"}`}>
            {g.name} <span className="text-xs text-muted-foreground">{g.year_from}–{g.year_to ?? ""}</span>
          </button>
        ))}
      </div>
      {years.length > 0 && (
        <NativeSelect className="w-36" value={sp.get("year") ?? ""} onChange={(e) => setParam("year", e.target.value)} aria-label="Årsmodell">
          <option value="">Alla årsmodeller</option>
          {years.sort().map((y) => <option key={y} value={y}>{y}</option>)}
        </NativeSelect>
      )}
    </div>
  );
}

interface Entry { id: string; kind: string; title: string; body: string | null; solution: string | null; generation_id: string | null; created_at: string; created_by: string | null; author: string | null }

export function KnowledgeSection({ modelId, gens, entries, canWrite, canManage, userId }: {
  modelId: string; gens: { id: string; name: string }[]; entries: Entry[]; canWrite: boolean; canManage: boolean; userId: string;
}) {
  const [edit, setEdit] = useState<Partial<Entry> | null>(null);
  const { pending, run } = useAction();
  const kinds = [
    { k: "instruction", label: "Anvisningar", icon: BookOpen },
    { k: "issue", label: "Kända problem", icon: AlertTriangle },
    { k: "note", label: "Anteckningar", icon: StickyNote },
  ] as const;
  const genName = (id: string | null) => gens.find((g) => g.id === id)?.name ?? "Alla generationer";

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2"><Lightbulb className="size-4" /> Kunskapsbank</CardTitle>
        {canWrite && <Button size="sm" variant="outline" onClick={() => setEdit({ kind: "instruction", title: "", body: "", solution: "", generation_id: null })}><Plus /> Lägg till</Button>}
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="instruction">
          <TabsList className="w-full">
            {kinds.map(({ k, label }) => <TabsTrigger key={k} value={k} className="flex-1 text-xs">{label} ({entries.filter((e) => e.kind === k).length})</TabsTrigger>)}
          </TabsList>
          {kinds.map(({ k, icon: Icon }) => (
            <TabsContent key={k} value={k} className="space-y-3">
              {entries.filter((e) => e.kind === k).map((e) => (
                <div key={e.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex items-start gap-2">
                    <Icon className={`mt-0.5 size-4 shrink-0 ${k === "issue" ? "text-amber-500" : "text-muted-foreground"}`} />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{e.title}</div>
                      <div className="text-xs text-muted-foreground">{genName(e.generation_id)} · {e.author ?? "Okänd"} · {formatDate(e.created_at)}</div>
                    </div>
                    {(canManage || e.created_by === userId) && (
                      <div className="flex gap-0.5">
                        <Button size="icon-sm" variant="ghost" onClick={() => setEdit(e)} aria-label="Redigera"><Pencil /></Button>
                        <Button size="icon-sm" variant="ghost" onClick={() => confirm("Ta bort posten?") && run(() => deleteKnowledge(e.id, modelId))} aria-label="Ta bort"><Trash2 /></Button>
                      </div>
                    )}
                  </div>
                  {e.body && <p className="mt-2 whitespace-pre-line text-muted-foreground">{e.body}</p>}
                  {e.solution && <div className="mt-2 rounded-md bg-emerald-500/10 p-2 text-emerald-800 dark:text-emerald-200"><span className="font-medium">Lösning: </span><span className="whitespace-pre-line">{e.solution}</span></div>}
                </div>
              ))}
              {!entries.some((e) => e.kind === k) && <p className="text-sm text-muted-foreground">Inget dokumenterat ännu.</p>}
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{edit?.id ? "Redigera" : "Ny post i kunskapsbanken"}</DialogTitle></DialogHeader>
          {edit && (
            <form className="grid gap-4" onSubmit={(ev) => {
              ev.preventDefault();
              run(() => saveKnowledge({ id: edit.id, model_id: modelId, generation_id: edit.generation_id ?? null, kind: edit.kind as "note", title: edit.title ?? "", body: edit.body ?? "", solution: edit.solution ?? "" }), { onSuccess: () => setEdit(null) });
            }}>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Typ"><NativeSelect value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value })}>{kinds.map((k) => <option key={k.k} value={k.k}>{k.label.replace(/r$/, "")}</option>)}</NativeSelect></Field>
                <Field label="Generation"><NativeSelect value={edit.generation_id ?? ""} onChange={(e) => setEdit({ ...edit, generation_id: e.target.value || null })}><option value="">Alla generationer</option>{gens.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</NativeSelect></Field>
              </div>
              <Field label="Rubrik"><Input value={edit.title ?? ""} onChange={(e) => setEdit({ ...edit, title: e.target.value })} autoFocus /></Field>
              <Field label={edit.kind === "issue" ? "Problem" : "Beskrivning"}><Textarea rows={5} value={edit.body ?? ""} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></Field>
              {edit.kind === "issue" && <Field label="Lösning"><Textarea rows={3} value={edit.solution ?? ""} onChange={(e) => setEdit({ ...edit, solution: e.target.value })} /></Field>}
              <DialogFooter><Button type="submit" disabled={pending}>Spara</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
