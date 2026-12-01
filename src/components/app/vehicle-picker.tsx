"use client";
import { NativeSelect, Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BrandOpt } from "@/components/quote-builder/types";

export interface VehicleValue { brand_id: string | null; model_id: string | null; generation_id: string | null; variant_id?: string | null; model_year?: string }

/** Hierarkiskt fordonsval: märke → modell → generation → (årsmodell) → variant. */
export function VehiclePicker({ brands, value, onChange, showVariant = true, showYear = true, compact }: {
  brands: BrandOpt[]; value: VehicleValue; onChange: (v: VehicleValue) => void; showVariant?: boolean; showYear?: boolean; compact?: boolean;
}) {
  const brand = brands.find((b) => b.id === value.brand_id);
  const model = brand?.vehicle_models.find((m) => m.id === value.model_id);
  const gen = model?.vehicle_generations.find((g) => g.id === value.generation_id);
  const years = gen ? Array.from({ length: Math.max(0, (gen.year_to ?? new Date().getFullYear() + 1) - (gen.year_from ?? 2000) + 1) }, (_, i) => (gen.year_to ?? new Date().getFullYear() + 1) - i) : [];
  const set = (patch: Partial<VehicleValue>) => onChange({ ...value, ...patch });

  const pickModel = (id: string) => {
    const m = brand?.vehicle_models.find((x) => x.id === id);
    const onlyGen = m && m.vehicle_generations.length === 1 ? m.vehicle_generations[0].id : null;
    set({ model_id: id || null, generation_id: onlyGen, variant_id: null, model_year: "" });
  };
  const pickGen = (id: string) => {
    const g = model?.vehicle_generations.find((x) => x.id === id);
    set({ generation_id: id || null, variant_id: g && g.vehicle_variants.length === 1 ? g.vehicle_variants[0].id : null, model_year: "" });
  };

  return (
    <div className={`grid gap-2 ${compact ? "grid-cols-2" : "sm:grid-cols-2"}`}>
      <div className="grid gap-1"><Label className="text-xs text-muted-foreground">Märke</Label>
        <NativeSelect value={value.brand_id ?? ""} onChange={(e) => onChange({ brand_id: e.target.value || null, model_id: null, generation_id: null, variant_id: null, model_year: "" })} aria-label="Fordonsmärke">
          <option value="">Välj märke…</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </NativeSelect></div>
      <div className="grid gap-1"><Label className="text-xs text-muted-foreground">Modell</Label>
        <NativeSelect value={value.model_id ?? ""} onChange={(e) => pickModel(e.target.value)} disabled={!brand} aria-label="Fordonsmodell">
          <option value="">Välj modell…</option>{brand?.vehicle_models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </NativeSelect></div>
      <div className="grid gap-1"><Label className="text-xs text-muted-foreground">Generation</Label>
        <NativeSelect value={value.generation_id ?? ""} onChange={(e) => pickGen(e.target.value)} disabled={!model} aria-label="Generation">
          <option value="">{model ? "Alla / okänd" : "–"}</option>{model?.vehicle_generations.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.year_from}–{g.year_to ?? ""})</option>)}
        </NativeSelect></div>
      {showYear && (
        <div className="grid gap-1"><Label className="text-xs text-muted-foreground">Årsmodell</Label>
          {gen ? (
            <NativeSelect value={value.model_year ?? ""} onChange={(e) => set({ model_year: e.target.value })} aria-label="Årsmodell">
              <option value="">Valfri</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}
            </NativeSelect>
          ) : <Input inputMode="numeric" placeholder="Valfri" value={value.model_year ?? ""} onChange={(e) => set({ model_year: e.target.value.replace(/\D/g, "").slice(0, 4) })} aria-label="Årsmodell" />}
        </div>
      )}
      {showVariant && (
        <div className={`grid gap-1 ${compact ? "col-span-2" : "sm:col-span-2"}`}><Label className="text-xs text-muted-foreground">Variant / karosstyp</Label>
          <NativeSelect value={value.variant_id ?? ""} onChange={(e) => set({ variant_id: e.target.value || null })} disabled={!gen || gen.vehicle_variants.length === 0} aria-label="Variant">
            <option value="">{gen?.vehicle_variants.length ? "Valfri" : "–"}</option>{gen?.vehicle_variants.map((v) => <option key={v.id} value={v.id}>{v.name}{v.body_type && v.body_type !== v.name ? ` · ${v.body_type}` : ""}</option>)}
          </NativeSelect></div>
      )}
    </div>
  );
}
