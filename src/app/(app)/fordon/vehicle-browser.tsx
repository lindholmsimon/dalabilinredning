"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Archive, ArchiveRestore, ChevronRight, Car, MoreHorizontal } from "lucide-react";
import { Input, NativeSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/label";
import { VehicleImage } from "@/components/app/vehicle-image";
import { EmptyState } from "@/components/app/page-header";
import { useAction } from "@/components/app/use-action";
import { saveVehicleNode, setVehicleArchived } from "./actions";

export interface VariantNode { id: string; name: string; body_type: string | null; archived: boolean }
export interface GenNode { id: string; name: string; year_from: number | null; year_to: number | null; archived: boolean; vehicle_variants: VariantNode[] }
export interface ModelNode { id: string; name: string; vehicle_type: string | null; image_url: string | null; archived: boolean; vehicle_generations: GenNode[] }
export interface BrandNode { id: string; name: string; archived: boolean; vehicle_models: ModelNode[] }

type Kind = "brand" | "model" | "generation" | "variant";
interface EditState { kind: Kind; values: Record<string, string>; parentLabel?: string }

const years = (g: { year_from: number | null; year_to: number | null }) => `${g.year_from ?? "?"}–${g.year_to ?? ""}`;

export function VehicleBrowser({ brands, buildCounts, canManage }: { brands: BrandNode[]; buildCounts: Record<string, number>; canManage: boolean }) {
  const [q, setQ] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [edit, setEdit] = useState<EditState | null>(null);
  const { pending, run } = useAction();

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return brands
      .filter((b) => showArchived || !b.archived)
      .map((b) => ({
        ...b,
        vehicle_models: b.vehicle_models
          .filter((m) => showArchived || !m.archived)
          .filter((m) => !t || `${b.name} ${m.name} ${m.vehicle_type ?? ""}`.toLowerCase().includes(t))
          .sort((a, c) => a.name.localeCompare(c.name, "sv")),
      }))
      .filter((b) => b.vehicle_models.length > 0 || (!t && canManage));
  }, [brands, q, showArchived, canManage]);

  const archive = (kind: Kind, id: string, archived: boolean) => run(() => setVehicleArchived(kind, id, archived));
  const save = () => edit && run(() => saveVehicleNode(edit.kind, edit.values), { onSuccess: () => setEdit(null) });
  const set = (k: string, v: string) => setEdit((e) => (e ? { ...e, values: { ...e.values, [k]: v } } : e));
  const titles: Record<Kind, string> = { brand: "fordonsmärke", model: "fordonsmodell", generation: "generation", variant: "variant / karosstyp" };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sök märke eller modell…" className="pl-9" />
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground"><Switch checked={showArchived} onCheckedChange={setShowArchived} /> Visa arkiverade</label>
        {canManage && <Button className="ml-auto" onClick={() => setEdit({ kind: "brand", values: { name: "" } })}><Plus /> Nytt märke</Button>}
      </div>

      {filtered.length === 0 && <EmptyState icon={Car} title="Inga fordon hittades" description="Justera sökningen eller lägg till ett fordonsmärke." />}

      {filtered.map((brand) => (
        <section key={brand.id}>
          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-lg font-semibold">{brand.name}</h2>
            {brand.archived && <Badge variant="outline">Arkiverad</Badge>}
            {canManage && (
              <div className="ml-auto flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEdit({ kind: "model", values: { brand_id: brand.id, name: "", vehicle_type: "" }, parentLabel: brand.name })}><Plus /> Modell</Button>
                <Button size="icon-sm" variant="ghost" onClick={() => setEdit({ kind: "brand", values: { id: brand.id, name: brand.name } })} aria-label="Redigera märke"><Pencil /></Button>
                <Button size="icon-sm" variant="ghost" onClick={() => archive("brand", brand.id, !brand.archived)} aria-label={brand.archived ? "Återställ" : "Arkivera"}>{brand.archived ? <ArchiveRestore /> : <Archive />}</Button>
              </div>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {brand.vehicle_models.map((m) => (
              <div key={m.id} className={`group overflow-hidden rounded-xl border bg-card shadow-xs transition hover:border-primary/40 hover:shadow-md ${m.archived ? "opacity-60" : ""}`}>
                <Link href={`/fordon/${m.id}`} className="block">
                  <div className="aspect-[16/8] overflow-hidden"><VehicleImage src={m.image_url} type={m.vehicle_type} alt={`${brand.name} ${m.name}`} /></div>
                  <div className="flex items-center justify-between gap-2 p-4 pb-2">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{brand.name} {m.name}</div>
                      <div className="text-xs text-muted-foreground">{m.vehicle_type ?? "–"} · {buildCounts[m.id] ?? 0} byggnationer</div>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5" />
                  </div>
                </Link>
                <div className="space-y-1.5 px-4 pb-4">
                  {m.vehicle_generations.filter((g) => showArchived || !g.archived).sort((a, b) => (a.year_from ?? 0) - (b.year_from ?? 0)).map((g) => (
                    <div key={g.id} className="rounded-lg bg-muted/50 px-2.5 py-1.5 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{g.name}</span>
                        <span className="text-xs text-muted-foreground tabular">{years(g)}</span>
                        {g.archived && <Badge variant="outline">Arkiverad</Badge>}
                        {canManage && (
                          <DropdownMenu>
                            <DropdownMenuTrigger className="ml-auto rounded p-0.5 hover:bg-muted" aria-label="Åtgärder"><MoreHorizontal className="size-4" /></DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => setEdit({ kind: "variant", values: { generation_id: g.id, name: "", body_type: "" }, parentLabel: `${m.name} ${g.name}` })}><Plus /> Lägg till variant</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => setEdit({ kind: "generation", values: { id: g.id, model_id: m.id, name: g.name, year_from: String(g.year_from ?? ""), year_to: String(g.year_to ?? "") } })}><Pencil /> Redigera</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => archive("generation", g.id, !g.archived)}>{g.archived ? <ArchiveRestore /> : <Archive />} {g.archived ? "Återställ" : "Arkivera"}</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                      {g.vehicle_variants.filter((v) => showArchived || !v.archived).length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {g.vehicle_variants.filter((v) => showArchived || !v.archived).map((v) => (
                            <button key={v.id} disabled={!canManage} onClick={() => setEdit({ kind: "variant", values: { id: v.id, generation_id: g.id, name: v.name, body_type: v.body_type ?? "" } })}
                              className={`rounded-full border bg-card px-2 py-0.5 text-xs ${v.archived ? "line-through opacity-60" : ""} ${canManage ? "hover:border-primary" : "cursor-default"}`}>
                              {v.name}{v.body_type && v.body_type !== v.name ? ` · ${v.body_type}` : ""}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {canManage && (
                    <div className="flex gap-1 pt-1">
                      <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setEdit({ kind: "generation", values: { model_id: m.id, name: "", year_from: "", year_to: "" }, parentLabel: `${brand.name} ${m.name}` })}><Plus /> Generation</Button>
                      <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setEdit({ kind: "model", values: { id: m.id, brand_id: brand.id, name: m.name, vehicle_type: m.vehicle_type ?? "" } })}><Pencil /> Redigera</Button>
                      <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => archive("model", m.id, !m.archived)}>{m.archived ? <ArchiveRestore /> : <Archive />}{m.archived ? "Återställ" : "Arkivera"}</Button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{edit?.values.id ? "Redigera" : "Lägg till"} {edit && titles[edit.kind]}</DialogTitle>{edit?.parentLabel && <p className="text-sm text-muted-foreground">{edit.parentLabel}</p>}</DialogHeader>
          {edit && (
            <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
              <Field label="Namn"><Input autoFocus value={edit.values.name ?? ""} onChange={(e) => set("name", e.target.value)} placeholder={edit.kind === "generation" ? "Generation 2" : edit.kind === "variant" ? "Dubbelhytt" : ""} /></Field>
              {edit.kind === "model" && (
                <Field label="Fordonstyp">
                  <NativeSelect value={edit.values.vehicle_type ?? ""} onChange={(e) => set("vehicle_type", e.target.value)}>
                    <option value="">Välj…</option>{["Pickup", "Skåpbil", "Stor skåpbil", "Personbil", "SUV", "Lastbil", "Övrigt"].map((t) => <option key={t}>{t}</option>)}
                  </NativeSelect>
                </Field>
              )}
              {edit.kind === "generation" && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Från årsmodell"><Input inputMode="numeric" value={edit.values.year_from ?? ""} onChange={(e) => set("year_from", e.target.value)} placeholder="2023" /></Field>
                  <Field label="Till årsmodell" hint="Lämna tomt om den tillverkas fortfarande"><Input inputMode="numeric" value={edit.values.year_to ?? ""} onChange={(e) => set("year_to", e.target.value)} /></Field>
                </div>
              )}
              {edit.kind === "variant" && <Field label="Karosstyp"><Input value={edit.values.body_type ?? ""} onChange={(e) => set("body_type", e.target.value)} placeholder="Dubbelhytt, Skåp L2H2…" /></Field>}
              <DialogFooter>
                {edit.values.id && edit.kind === "variant" && <Button type="button" variant="outline" onClick={() => { archive("variant", edit.values.id, true); setEdit(null); }}><Archive /> Arkivera</Button>}
                <Button type="submit" disabled={pending}>Spara</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
