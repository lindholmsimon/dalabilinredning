"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Hand, Copy, FileCheck2, PackageCheck, Loader2, Wrench } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { CustomerPicker } from "@/components/app/customer-picker";
import { VehiclePicker, type VehicleValue } from "@/components/app/vehicle-picker";
import { BuildItemsEditor, toPayload, type BuildLine } from "@/components/app/build-items-editor";
import { useAction } from "@/components/app/use-action";
import { parseSEKToOre } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BrandOpt, CategoryOpt, CustomerOpt, Settings } from "@/components/quote-builder/types";
import { createBuild, createBuildFrom } from "../actions";
import { createBuildFromQuote } from "../../offerter/actions";

type Mode = "manual" | "build" | "quote" | "standard";
interface Opt { id: string; label: string }

export function NewBuildClient({ customers, brands, categories, settings, builds, quotes, sqvs, mechanics, initialMode, initialSource }: {
  customers: CustomerOpt[]; brands: BrandOpt[]; categories: CategoryOpt[]; settings: Settings; builds: Opt[]; quotes: Opt[]; sqvs: Opt[]; mechanics: { id: string; name: string }[];
  initialMode: Mode; initialSource: string | null;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [source, setSource] = useState<string>(initialSource ?? "");
  const [customer, setCustomer] = useState<string | null>(null);
  const [vehicle, setVehicle] = useState<VehicleValue>({ brand_id: null, model_id: null, generation_id: null, variant_id: null, model_year: "" });
  const [f, setF] = useState({ title: "", registration_number: "", vin: "", mechanic_id: "", start_date: "", sale_price: "", install_notes: "" });
  const [lines, setLinesState] = useState<BuildLine[]>([]);
  const { pending, run } = useAction();
  const router = useRouter();
  const setLines = (fn: (l: BuildLine[]) => BuildLine[]) => setLinesState(fn);
  const go = (d: { build_id: string } | undefined) => router.push(`/byggnationer/${d!.build_id}`);

  const modes = [
    { k: "manual" as const, label: "Manuellt", icon: Hand },
    { k: "build" as const, label: "Från tidigare byggnation", icon: Copy },
    { k: "quote" as const, label: "Från accepterad offert", icon: FileCheck2 },
    { k: "standard" as const, label: "Från standardoffert", icon: PackageCheck },
  ];
  const sourceOpts = mode === "build" ? builds : mode === "quote" ? quotes : sqvs;

  function submit() {
    if (mode === "manual") {
      run(() => createBuild({
        title: f.title || null, customer_id: customer, brand_id: vehicle.brand_id, model_id: vehicle.model_id, generation_id: vehicle.generation_id, variant_id: vehicle.variant_id ?? null,
        model_year: vehicle.model_year ? Number(vehicle.model_year) : null, registration_number: f.registration_number || null, vin: f.vin || null,
        mechanic_id: f.mechanic_id || null, start_date: f.start_date || null, sale_price_ore: f.sale_price ? parseSEKToOre(f.sale_price) : null,
        install_notes: f.install_notes || null, items: toPayload(lines),
      }), { onSuccess: go });
    } else if (mode === "quote") run(() => createBuildFromQuote(source), { onSuccess: go });
    else run(() => createBuildFrom(mode === "build" ? "build" : "standard", source, customer), { onSuccess: go });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {modes.map(({ k, label, icon: Icon }) => (
          <button key={k} onClick={() => { setMode(k); setSource(""); }} className={cn("flex items-center gap-3 rounded-xl border bg-card p-4 text-left text-sm font-medium transition", mode === k ? "border-primary ring-2 ring-primary/20" : "hover:border-primary/40")}>
            <Icon className={cn("size-5", mode === k ? "text-primary" : "text-muted-foreground")} /> {label}
          </button>
        ))}
      </div>
      {mode !== "manual" ? (
        <Card>
          <CardContent className="grid gap-4 pt-5 md:grid-cols-2">
            <Field label={mode === "build" ? "Tidigare byggnation" : mode === "quote" ? "Accepterad offert" : "Publicerad standardoffert"}>
              <NativeSelect value={source} onChange={(e) => setSource(e.target.value)}><option value="">Välj…</option>{sourceOpts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</NativeSelect>
            </Field>
            {mode !== "quote" && <Field label="Kund (valfritt)"><CustomerPicker customers={customers} value={customer} onChange={setCustomer} /></Field>}
            <p className="text-sm text-muted-foreground md:col-span-2">{mode === "build" ? "Faktiskt monterade artiklar kopieras som planerade artiklar med sina historiska priser. Ursprungsbyggnationen ändras inte." : mode === "quote" ? "Offertens artiklar, pris och beräknade tid blir byggnationens plan." : "Paketets artiklar och fasta pris blir byggnationens plan."}</p>
            <div className="md:col-span-2"><Button onClick={submit} disabled={!source || pending}>{pending ? <Loader2 className="animate-spin" /> : <Wrench />} Skapa byggnation</Button></div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <Card>
            <CardHeader><CardTitle>Uppgifter</CardTitle></CardHeader>
            <CardContent className="grid gap-3">
              <Field label="Rubrik"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="T.ex. Amarok extraljus + ramp" /></Field>
              <Field label="Kund"><CustomerPicker customers={customers} value={customer} onChange={setCustomer} /></Field>
              <VehiclePicker brands={brands} value={vehicle} onChange={setVehicle} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Registreringsnummer"><Input className="uppercase" value={f.registration_number} onChange={(e) => setF({ ...f, registration_number: e.target.value.toUpperCase() })} /></Field>
                <Field label="Chassinummer"><Input className="uppercase" value={f.vin} onChange={(e) => setF({ ...f, vin: e.target.value.toUpperCase() })} /></Field>
                <Field label="Ansvarig montör"><NativeSelect value={f.mechanic_id} onChange={(e) => setF({ ...f, mechanic_id: e.target.value })}><option value="">Ej tilldelad</option>{mechanics.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</NativeSelect></Field>
                <Field label="Startdatum"><Input type="date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} /></Field>
                <Field label="Försäljningspris exkl. moms" hint="Lämna tomt för summa av rader"><Input inputMode="decimal" value={f.sale_price} onChange={(e) => setF({ ...f, sale_price: e.target.value })} /></Field>
              </div>
              <Field label="Monteringsanteckningar"><Textarea value={f.install_notes} onChange={(e) => setF({ ...f, install_notes: e.target.value })} /></Field>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Planerade artiklar</CardTitle></CardHeader>
            <CardContent>
              <BuildItemsEditor lines={lines} setLines={setLines} categories={categories} laborRate={settings.labor_rate_ore} laborCost={settings.labor_cost_ore} canViewCosts={false} />
              <Button className="mt-4 w-full" onClick={submit} disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Wrench />} Skapa byggnation</Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
