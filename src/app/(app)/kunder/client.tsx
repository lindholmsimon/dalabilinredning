"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Star, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAction } from "@/components/app/use-action";
import { ArticleSearch } from "@/components/quote-builder/article-search";
import { MoneyInput } from "@/components/quote-builder/quote-builder";
import { CUSTOMER_TYPE } from "@/components/app/status";
import { formatSEK, formatPercent, parseDecimal } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useQueryParams } from "../artiklar/list-client";
import { saveCustomer, saveContact, deleteContact, saveCustomerPrice, type CustomerInput } from "./actions";

export function CustomerTypeTabs({ current }: { current: string }) {
  const { set } = useQueryParams();
  const tabs = [["", "Alla"], ["dealer", "Återförsäljare"], ["company", "Företag"], ["private", "Privatpersoner"]];
  return (
    <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1">
      {tabs.map(([k, l]) => <button key={k} onClick={() => set({ typ: k || null })} className={cn("whitespace-nowrap rounded-md px-3 py-1 text-sm", current === k ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>{l}</button>)}
    </div>
  );
}

const empty: CustomerInput = { customer_type: "dealer", name: "", org_number: "", email: "", phone: "", address: "", postal_code: "", city: "", default_discount_percent: 0, internal_notes: "" };

export function CustomerForm({ initial, onDone }: { initial?: CustomerInput; onDone?: (id: string) => void }) {
  const [c, setC] = useState<CustomerInput>(initial ?? empty);
  const [disc, setDisc] = useState(String(initial?.default_discount_percent ?? 0).replace(".", ","));
  const { pending, run } = useAction();
  const set = (p: Partial<CustomerInput>) => setC((x) => ({ ...x, ...p }));
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => saveCustomer({ ...c, default_discount_percent: parseDecimal(disc) ?? 0 }), { onSuccess: (d) => onDone?.(d!.id) }); }}>
      <Field label="Kundtyp"><NativeSelect value={c.customer_type} onChange={(e) => set({ customer_type: e.target.value as "dealer" })}>{Object.entries(CUSTOMER_TYPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Field>
      <Field label={c.customer_type === "private" ? "Namn" : "Företagsnamn"}><Input required autoFocus value={c.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      {c.customer_type !== "private" && <Field label="Organisationsnummer"><Input value={c.org_number ?? ""} onChange={(e) => set({ org_number: e.target.value })} placeholder="556000-0000" /></Field>}
      <Field label="Standardrabatt %"><Input inputMode="decimal" value={disc} onChange={(e) => setDisc(e.target.value)} /></Field>
      <Field label="E-post"><Input type="email" value={c.email ?? ""} onChange={(e) => set({ email: e.target.value })} /></Field>
      <Field label="Telefon"><Input value={c.phone ?? ""} onChange={(e) => set({ phone: e.target.value })} /></Field>
      <Field label="Adress" className="sm:col-span-2"><Input value={c.address ?? ""} onChange={(e) => set({ address: e.target.value })} /></Field>
      <Field label="Postnummer"><Input value={c.postal_code ?? ""} onChange={(e) => set({ postal_code: e.target.value })} /></Field>
      <Field label="Ort"><Input value={c.city ?? ""} onChange={(e) => set({ city: e.target.value })} /></Field>
      <Field label="Interna anteckningar" className="sm:col-span-2"><Textarea value={c.internal_notes ?? ""} onChange={(e) => set({ internal_notes: e.target.value })} /></Field>
      {c.id && <label className="flex items-center gap-2 text-sm sm:col-span-2"><Switch checked={!c.archived} onCheckedChange={(v) => set({ archived: !v })} /> Aktiv kund</label>}
      <div className="sm:col-span-2"><Button type="submit" disabled={pending}><Save /> Spara</Button></div>
    </form>
  );
}

export function NewCustomerButton() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus /> Ny kund</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl"><DialogHeader><DialogTitle>Ny kund eller återförsäljare</DialogTitle></DialogHeader>
          <CustomerForm onDone={(id) => { setOpen(false); router.push(`/kunder/${id}`); }} />
        </DialogContent>
      </Dialog>
    </>
  );
}

export function EditCustomerButton({ initial }: { initial: CustomerInput }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}><Pencil /> Redigera</Button>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-2xl"><DialogHeader><DialogTitle>Redigera kund</DialogTitle></DialogHeader><CustomerForm initial={initial} onDone={() => setOpen(false)} /></DialogContent></Dialog>
    </>
  );
}

interface Contact { id: string; name: string; title: string | null; email: string | null; phone: string | null; is_primary: boolean }
export function ContactsPanel({ customerId, contacts, canEdit }: { customerId: string; contacts: Contact[]; canEdit: boolean }) {
  const [edit, setEdit] = useState<Partial<Contact> | null>(null);
  const { pending, run } = useAction();
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between pb-2"><CardTitle className="text-sm">Kontaktpersoner</CardTitle>{canEdit && <Button size="sm" variant="ghost" onClick={() => setEdit({ is_primary: contacts.length === 0 })}><Plus /> Lägg till</Button>}</CardHeader>
      <CardContent className="space-y-2">
        {contacts.map((c) => (
          <div key={c.id} className="flex items-start gap-2 rounded-lg border p-2.5 text-sm">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-medium">{c.name}{c.is_primary && <Badge variant="default" className="px-1.5"><Star /> Primär</Badge>}</div>
              {c.title && <div className="text-xs text-muted-foreground">{c.title}</div>}
              <div className="text-xs text-muted-foreground">{[c.email, c.phone].filter(Boolean).join(" · ")}</div>
            </div>
            {canEdit && <><Button size="icon-sm" variant="ghost" onClick={() => setEdit(c)} aria-label="Redigera"><Pencil /></Button><Button size="icon-sm" variant="ghost" onClick={() => confirm("Ta bort kontaktpersonen?") && run(() => deleteContact(c.id, customerId))} aria-label="Ta bort"><Trash2 /></Button></>}
          </div>
        ))}
        {!contacts.length && <p className="text-sm text-muted-foreground">Inga kontaktpersoner.</p>}
      </CardContent>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent><DialogHeader><DialogTitle>{edit?.id ? "Redigera kontaktperson" : "Ny kontaktperson"}</DialogTitle></DialogHeader>
          {edit && (
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => saveContact({ id: edit.id, customer_id: customerId, name: edit.name ?? "", title: edit.title, email: edit.email, phone: edit.phone, is_primary: !!edit.is_primary }), { onSuccess: () => setEdit(null) }); }}>
              <Field label="Namn"><Input autoFocus value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label="Titel / roll"><Input value={edit.title ?? ""} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
              <div className="grid grid-cols-2 gap-3"><Field label="E-post"><Input type="email" value={edit.email ?? ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field><Field label="Telefon"><Input value={edit.phone ?? ""} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field></div>
              <label className="flex items-center gap-2 text-sm"><Switch checked={!!edit.is_primary} onCheckedChange={(v) => setEdit({ ...edit, is_primary: v })} /> Primär kontakt</label>
              <DialogFooter><Button type="submit" disabled={pending}>Spara</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

interface PriceRow { article_id: string; price_ore: number; note: string | null; articles: { name: string; article_number: string; sale_price_ore: number } | null }
export function CustomerPricesPanel({ customerId, rows, canEdit, categories }: { customerId: string; rows: PriceRow[]; canEdit: boolean; categories: { id: string; name: string; parent_id: string | null }[] }) {
  const { run } = useAction();
  const [adding, setAdding] = useState(false);
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-2 pb-2"><div><CardTitle className="text-sm">Kundspecifika priser</CardTitle><CardDescription>Används automatiskt i offertverktyget.</CardDescription></div>{canEdit && <Button size="sm" variant="ghost" onClick={() => setAdding((a) => !a)}><Plus /> Lägg till</Button>}</CardHeader>
      <CardContent className="space-y-2">
        {adding && <div className="rounded-lg border bg-muted/30 p-2"><ArticleSearch categories={categories} compat={{}} installCounts={{}} customerPrices={{}} onAdd={(a) => { run(() => saveCustomerPrice(customerId, a.id, a.sale_price_ore, null)); setAdding(false); }} /></div>}
        {rows.map((r) => <PriceRowItem key={r.article_id} customerId={customerId} row={r} canEdit={canEdit} />)}
        {!rows.length && !adding && <p className="text-sm text-muted-foreground">Inga kundspecifika priser.</p>}
      </CardContent>
    </Card>
  );
}

function PriceRowItem({ customerId, row: r, canEdit }: { customerId: string; row: PriceRow; canEdit: boolean }) {
  const { run, pending } = useAction();
  const [ore, setOre] = useState<number | null>(r.price_ore);
  const diff = r.articles && r.articles.sale_price_ore ? (((ore ?? 0) - r.articles.sale_price_ore) / r.articles.sale_price_ore) * 100 : 0;
  return (
    <div className="flex items-center gap-2 text-sm">
      <div className="min-w-0 flex-1"><div className="truncate">{r.articles?.name}</div><div className="text-xs text-muted-foreground">{r.articles?.article_number} · listpris {formatSEK(r.articles?.sale_price_ore)} ({formatPercent(diff)})</div></div>
      {canEdit ? (
        <>
          <div className="w-28"><MoneyInput ore={ore} onChange={setOre} ariaLabel="Kundpris" /></div>
          <Button size="icon-sm" variant="ghost" disabled={pending || ore === null || ore === r.price_ore} aria-label="Spara pris" onClick={() => run(() => saveCustomerPrice(customerId, r.article_id, ore, null))}><Save /></Button>
          <Button size="icon-sm" variant="ghost" disabled={pending} aria-label="Ta bort pris" onClick={() => run(() => saveCustomerPrice(customerId, r.article_id, null, null))}><Trash2 /></Button>
        </>
      ) : <span className="tabular">{formatSEK(r.price_ore)}</span>}
    </div>
  );
}
