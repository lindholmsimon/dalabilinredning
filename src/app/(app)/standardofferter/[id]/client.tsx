"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, Copy, FileDown, Upload, Archive, GitBranchPlus, MoreHorizontal, Send, Search, Store, Building2, User, FileText, Ban, Eye, Check, Zap, ArchiveRestore } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CustomerPicker } from "@/components/app/customer-picker";
import { useAction } from "@/components/app/use-action";
import { formatDate } from "@/lib/format";
import { revokeShareLink } from "../../offerter/actions";
import { publishVersion, archiveVersion, newVersion, duplicateStandardQuote, shareStandardQuote, createCustomerCopy, setStandardQuoteArchived } from "../actions";

export function SqActions({ sqId, version, hasDraft, archived, canEdit, canPublish }: { sqId: string; version: { id: string; status: string; version_no: number }; hasDraft: boolean; archived: boolean; canEdit: boolean; canPublish: boolean }) {
  const { pending, run } = useAction();
  const router = useRouter();
  const [nvOpen, setNvOpen] = useState(false);
  const [refresh, setRefresh] = useState(false);
  const [pubOpen, setPubOpen] = useState(false);
  const [archivePrev, setArchivePrev] = useState(true);
  return (
    <>
      <Button asChild variant="outline"><a href={`/api/dokument/standard/${version.id}/pdf`} target="_blank" rel="noreferrer"><FileDown /> PDF</a></Button>
      {canEdit && version.status === "draft" && <Button asChild variant="outline"><Link href={`/standardofferter/${sqId}/redigera`}><Pencil /> Redigera utkast</Link></Button>}
      {canPublish && version.status === "draft" && <Button disabled={pending} onClick={() => setPubOpen(true)}><Upload /> Publicera v{version.version_no}</Button>}
      {canEdit && !hasDraft && <Button variant="outline" disabled={pending} onClick={() => setNvOpen(true)}><GitBranchPlus /> Ny version</Button>}
      {canEdit && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="Fler åtgärder"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => run(() => duplicateStandardQuote(sqId), { onSuccess: (d) => router.push(`/standardofferter/${d!.id}`) })}><Copy /> Duplicera</DropdownMenuItem>
            {canPublish && version.status === "published" && <DropdownMenuItem onSelect={() => confirm("Arkivera versionen? Den kan inte delas till nya mottagare, men redan delade länkar fortsätter fungera.") && run(() => archiveVersion(version.id, sqId))}><Archive /> Arkivera v{version.version_no}</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => run(() => setStandardQuoteArchived(sqId, !archived))}>{archived ? <ArchiveRestore /> : <Archive />} {archived ? "Återställ standardoffert" : "Arkivera standardoffert"}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Dialog open={nvOpen} onOpenChange={setNvOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Skapa ny version</DialogTitle><DialogDescription>Ett nytt utkast skapas från v{version.version_no}. Publicerade versioner och redan delade offerter påverkas inte.</DialogDescription></DialogHeader>
          <label className="flex items-start gap-3 rounded-lg border p-3 text-sm"><Switch checked={refresh} onCheckedChange={setRefresh} /><span><span className="font-medium">Hämta aktuella artikelpriser</span><span className="block text-muted-foreground">Uppdaterar namn, priser och inköpspriser från artikelregistret.</span></span></label>
          <DialogFooter><Button disabled={pending} onClick={() => run(() => newVersion(sqId, version.id, refresh), { onSuccess: () => { setNvOpen(false); router.push(`/standardofferter/${sqId}/redigera`); } })}>Skapa utkast</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={pubOpen} onOpenChange={setPubOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Publicera version {version.version_no}</DialogTitle><DialogDescription>Artiklar, antal, beskrivningar och priser låses permanent. Ändringar kräver en ny version.</DialogDescription></DialogHeader>
          <label className="flex items-center gap-3 text-sm"><Switch checked={archivePrev} onCheckedChange={setArchivePrev} /> Arkivera tidigare publicerad version</label>
          <DialogFooter><Button disabled={pending} onClick={() => run(() => publishVersion(version.id, sqId, archivePrev), { onSuccess: () => { setPubOpen(false); router.replace(`/standardofferter/${sqId}`); } })}><Upload /> Publicera och lås</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface Cust { id: string; name: string; customer_type: string; city: string | null; contacts: { id: string; name: string; is_primary: boolean }[] }
const ICON: Record<string, typeof Store> = { dealer: Store, company: Building2, private: User };

export function ShareAndCopy({ sqId, versionId, customers, siteUrl, canCopy }: { sqId: string; versionId: string; customers: Cust[]; siteUrl: string; canCopy: boolean }) {
  const { pending, run } = useAction();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [onlyDealers, setOnlyDealers] = useState(true);
  const [days, setDays] = useState("60");
  const [result, setResult] = useState<{ customer_name: string; token: string }[] | null>(null);
  const [copyCust, setCopyCust] = useState<string | null>(null);
  const base = siteUrl || (typeof window !== "undefined" ? window.location.origin : "");
  const list = useMemo(() => customers.filter((c) => (!onlyDealers || c.customer_type === "dealer") && c.name.toLowerCase().includes(q.toLowerCase())), [customers, onlyDealers, q]);
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const copyAll = async () => { if (!result) return; await navigator.clipboard.writeText(result.map((r) => `${r.customer_name}: ${base}/dela/${r.token}`).join("\n")); toast.success("Alla länkar kopierade"); };
  const contact = customers.find((c) => c.id === copyCust)?.contacts.find((c) => c.is_primary)?.id ?? null;

  return (
    <Card className="border-primary/30 bg-primary/[0.03]">
      <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><Zap className="size-4 text-primary" /> Förbered för återförsäljare</CardTitle><CardDescription>Dela samma låsta version med flera mottagare, eller skapa en kundspecifik offert på ett klick.</CardDescription></CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border bg-card p-3">
          <div className="text-sm font-medium">Säker delningslänk</div>
          <p className="mb-2 text-xs text-muted-foreground">En unik skrivskyddad länk per mottagare.</p>
          <Button className="w-full" onClick={() => { setOpen(true); setResult(null); setSel(new Set()); }}><Send /> Välj mottagare…</Button>
        </div>
        {canCopy && (
          <div className="rounded-lg border bg-card p-3">
            <div className="text-sm font-medium">Kundspecifik kopia</div>
            <p className="mb-2 text-xs text-muted-foreground">Skapar en vanlig offert med fast paketpris.</p>
            <div className="flex gap-2">
              <div className="min-w-0 flex-1"><CustomerPicker customers={customers} value={copyCust} onChange={setCopyCust} placeholder="Välj kund…" /></div>
              <Button disabled={!copyCust || pending} onClick={() => run(() => createCustomerCopy(versionId, copyCust!, contact), { onSuccess: (d) => router.push(`/offerter/${d!.quote_id}`) })}><FileText /> Skapa</Button>
            </div>
          </div>
        )}
      </CardContent>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{result ? "Länkar skapade" : "Dela med mottagare"}</DialogTitle><DialogDescription>{result ? "Varje mottagare har en egen länk som kan återkallas separat." : "Mottagaren behöver inget konto och ser aldrig interna priser eller andra kunder."}</DialogDescription></DialogHeader>
          {result ? (
            <div className="space-y-2">
              {result.map((r) => (
                <div key={r.token} className="flex items-center gap-2 rounded-lg border p-2 text-sm">
                  <Check className="size-4 text-emerald-600" /><span className="min-w-0 flex-1 truncate font-medium">{r.customer_name}</span>
                  <code className="hidden max-w-[220px] truncate text-xs text-muted-foreground sm:block">/dela/{r.token.slice(0, 10)}…</code>
                  <Button size="sm" variant="outline" className="h-7" onClick={async () => { await navigator.clipboard.writeText(`${base}/dela/${r.token}`); toast.success("Kopierad"); }}><Copy /> Kopiera</Button>
                </div>
              ))}
              <DialogFooter><Button variant="outline" onClick={copyAll}><Copy /> Kopiera alla</Button><Button onClick={() => setOpen(false)}>Klar</Button></DialogFooter>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sök…" className="pl-9" /></div>
                <label className="flex items-center gap-2 text-sm"><Switch checked={onlyDealers} onCheckedChange={setOnlyDealers} /> Endast återförsäljare</label>
              </div>
              <div className="max-h-72 overflow-y-auto rounded-lg border">
                <button className="w-full border-b px-3 py-2 text-left text-xs text-primary hover:bg-muted" onClick={() => setSel(new Set(list.map((c) => c.id)))}>Markera alla ({list.length})</button>
                {list.map((c) => {
                  const Icon = ICON[c.customer_type] ?? Building2;
                  return (
                    <label key={c.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted/60">
                      <Checkbox checked={sel.has(c.id)} onCheckedChange={() => toggle(c.id)} /><Icon className="size-4 text-muted-foreground" /><span className="flex-1">{c.name}</span><span className="text-xs text-muted-foreground">{c.city}</span>
                    </label>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <NativeSelect value={days} onChange={(e) => setDays(e.target.value)} className="w-44" aria-label="Länkens giltighet"><option value="30">Länk gäller 30 dagar</option><option value="60">Länk gäller 60 dagar</option><option value="90">Länk gäller 90 dagar</option><option value="">Ingen tidsgräns</option></NativeSelect>
                <Button disabled={!sel.size || pending} onClick={() => run(() => shareStandardQuote(versionId, sqId, [...sel], days ? Number(days) : null, null), { onSuccess: (d) => setResult(d!) })}><Send /> Skapa {sel.size} länk{sel.size === 1 ? "" : "ar"}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

interface RecRow { id: string; sent_at: string; channel: string; derived_quote_id: string | null; customers: { id: string; name: string } | null; customer_contacts: { name: string } | null; quote_share_links: { id: string; token: string; revoked_at: string | null; expires_at: string | null; view_count: number } | null; profiles: { full_name: string } | null; quotes: { quote_number: string; status: string } | null }

export function RecipientsTable({ rows, sqId, siteUrl, canRevoke }: { rows: RecRow[]; sqId: string; siteUrl: string; canRevoke: boolean }) {
  const { run } = useAction();
  const base = siteUrl || (typeof window !== "undefined" ? window.location.origin : "");
  return (
    <ul className="divide-y text-sm">
      {rows.map((r) => {
        const l = r.quote_share_links;
        const expired = l?.expires_at && new Date(l.expires_at) < new Date();
        return (
          <li key={r.id} className="px-4 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <Link href={`/kunder/${r.customers?.id}`} className="truncate font-medium hover:text-primary">{r.customers?.name}</Link>
              {r.channel === "copy" ? <Badge variant="violet">Kundkopia</Badge> : l?.revoked_at ? <Badge variant="red"><Ban /> Återkallad</Badge> : expired ? <Badge variant="amber">Utgången</Badge> : <Badge variant="green">Länk aktiv</Badge>}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">{formatDate(r.sent_at)}{r.profiles?.full_name ? ` · ${r.profiles.full_name}` : ""}{r.customer_contacts?.name ? ` · Att: ${r.customer_contacts.name}` : ""}{l ? ` · ${l.view_count} visningar` : ""}</div>
            {r.derived_quote_id && r.quotes && <Link href={`/offerter/${r.derived_quote_id}`} className="text-xs text-primary hover:underline">{r.quotes.quote_number}</Link>}
            {l && !l.revoked_at && !expired && (
              <div className="mt-1.5 flex gap-1">
                <Button size="sm" variant="outline" className="h-7" onClick={async () => { await navigator.clipboard.writeText(`${base}/dela/${l.token}`); toast.success("Länken kopierad"); }}><Copy /> Kopiera länk</Button>
                <Button size="sm" variant="ghost" className="h-7" asChild><a href={`${base}/dela/${l.token}`} target="_blank" rel="noreferrer"><Eye /></a></Button>
                {canRevoke && <Button size="sm" variant="ghost" className="ml-auto h-7 text-destructive" onClick={() => confirm("Återkalla länken?") && run(() => revokeShareLink(l.id, `/standardofferter/${sqId}`))}><Ban /> Återkalla</Button>}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
