"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAction } from "@/components/app/use-action";
import { saveSupplier, type SupplierInput } from "../kunder/actions";

export function SupplierButton({ initial }: { initial?: SupplierInput }) {
  const [open, setOpen] = useState(false);
  const [s, setS] = useState<SupplierInput>(initial ?? { name: "" });
  const { pending, run } = useAction();
  const router = useRouter();
  const set = (p: Partial<SupplierInput>) => setS((x) => ({ ...x, ...p }));
  return (
    <>
      <Button variant={initial ? "outline" : "default"} onClick={() => setOpen(true)}>{initial ? <><Pencil /> Redigera</> : <><Plus /> Ny leverantör</>}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{initial ? "Redigera leverantör" : "Ny leverantör"}</DialogTitle></DialogHeader>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => saveSupplier(s), { onSuccess: (d) => { setOpen(false); if (!initial) router.push(`/leverantorer/${d!.id}`); } }); }}>
            <Field label="Leverantörsnamn" className="sm:col-span-2"><Input required autoFocus value={s.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Kontaktperson"><Input value={s.contact_person ?? ""} onChange={(e) => set({ contact_person: e.target.value })} /></Field>
            <Field label="Vårt kundnummer"><Input value={s.customer_number ?? ""} onChange={(e) => set({ customer_number: e.target.value })} /></Field>
            <Field label="E-post"><Input type="email" value={s.email ?? ""} onChange={(e) => set({ email: e.target.value })} /></Field>
            <Field label="Telefon"><Input value={s.phone ?? ""} onChange={(e) => set({ phone: e.target.value })} /></Field>
            <Field label="Hemsida"><Input type="url" value={s.website ?? ""} onChange={(e) => set({ website: e.target.value })} placeholder="https://" /></Field>
            <Field label="Adress"><Input value={s.address ?? ""} onChange={(e) => set({ address: e.target.value })} /></Field>
            <Field label="Interna anteckningar" className="sm:col-span-2"><Textarea value={s.internal_notes ?? ""} onChange={(e) => set({ internal_notes: e.target.value })} /></Field>
            {initial && <label className="flex items-center gap-2 text-sm sm:col-span-2"><Switch checked={!s.archived} onCheckedChange={(v) => set({ archived: !v })} /> Aktiv leverantör</label>}
            <div className="sm:col-span-2"><Button type="submit" disabled={pending}><Save /> Spara</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
