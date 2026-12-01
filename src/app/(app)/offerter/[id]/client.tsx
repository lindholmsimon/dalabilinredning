"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Send, CheckCircle2, XCircle, Copy, Archive, FileDown, Link2, Wrench, MoreHorizontal, Hourglass, ArchiveRestore, Ban, Eye, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAction } from "@/components/app/use-action";
import { formatDate, formatDateTime } from "@/lib/format";
import { sendQuote, setQuoteStatus, duplicateQuote, createShareLink, revokeShareLink, createBuildFromQuote, newQuoteVersion } from "../actions";

export function QuoteActions({ id, status, versionId, locked, canManage, canBuild, hasBuild }: { id: string; status: string; versionId: string; locked: boolean; canManage: boolean; canBuild: boolean; hasBuild: boolean }) {
  const { pending, run } = useAction();
  const router = useRouter();
  const editable = !["accepted", "archived"].includes(status);
  return (
    <>
      <Button asChild variant="outline"><a href={`/api/dokument/offert/${versionId}/pdf`} target="_blank" rel="noreferrer"><FileDown /> PDF</a></Button>
      {canManage && editable && (locked
        ? <Button variant="outline" disabled={pending} onClick={() => run(() => newQuoteVersion(id), { onSuccess: () => router.push(`/offerter/${id}/redigera`) })}><Pencil /> Ny version</Button>
        : <Button asChild variant="outline"><Link href={`/offerter/${id}/redigera`}><Pencil /> Redigera</Link></Button>)}
      {canManage && status === "draft" && <Button disabled={pending} onClick={() => run(() => sendQuote(id))}><Send /> Lås & markera skickad</Button>}
      {canManage && (status === "sent" || status === "draft") && <Button disabled={pending} onClick={() => run(() => setQuoteStatus(id, "accepted"))} className="bg-emerald-600 hover:bg-emerald-700"><CheckCircle2 /> Accepterad</Button>}
      {canBuild && status === "accepted" && !hasBuild && <Button disabled={pending} onClick={() => run(() => createBuildFromQuote(id), { onSuccess: (d) => router.push(`/byggnationer/${d!.build_id}`) })}><Wrench /> Skapa byggnation</Button>}
      {canManage && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="Fler åtgärder"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {status === "sent" && <DropdownMenuItem onSelect={() => run(() => setQuoteStatus(id, "rejected"))}><XCircle /> Markera nekad</DropdownMenuItem>}
            {status === "sent" && <DropdownMenuItem onSelect={() => run(() => setQuoteStatus(id, "expired"))}><Hourglass /> Markera utgången</DropdownMenuItem>}
            {canBuild && status === "accepted" && hasBuild && <DropdownMenuItem onSelect={() => run(() => createBuildFromQuote(id), { onSuccess: (d) => router.push(`/byggnationer/${d!.build_id}`) })}><Wrench /> Skapa ytterligare byggnation</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => run(() => duplicateQuote(id), { onSuccess: (d) => router.push(`/offerter/${d!.quote_id}/redigera`) })}><Copy /> Duplicera</DropdownMenuItem>
            <DropdownMenuSeparator />
            {status === "archived"
              ? <DropdownMenuItem onSelect={() => run(() => setQuoteStatus(id, "restore"))}><ArchiveRestore /> Återställ</DropdownMenuItem>
              : <DropdownMenuItem onSelect={() => run(() => setQuoteStatus(id, "archived"))}><Archive /> Arkivera</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );
}

interface LinkRow { id: string; token: string; created_at: string; expires_at: string | null; revoked_at: string | null; view_count: number; last_viewed_at: string | null; version_no: number }

export function ShareLinks({ quoteId, links, canManage, siteUrl }: { quoteId: string; links: LinkRow[]; canManage: boolean; siteUrl: string }) {
  const { pending, run } = useAction();
  const [days, setDays] = useState("30");
  const base = siteUrl || (typeof window !== "undefined" ? window.location.origin : "");
  const url = (t: string) => `${base}/dela/${t}`;
  const copy = async (t: string) => { await navigator.clipboard.writeText(url(t)); toast.success("Länken kopierad"); };
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Link2 className="size-4" /> Delningslänkar</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <p className="text-xs text-muted-foreground">Skrivskyddad länk till en låst version. Mottagaren behöver inget konto och ser inga interna uppgifter.</p>
        {links.map((l) => {
          const expired = l.expires_at && new Date(l.expires_at) < new Date();
          return (
            <div key={l.id} className={`rounded-lg border p-2 text-xs ${l.revoked_at || expired ? "opacity-60" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">v{l.version_no} · …{l.token.slice(-6)}</span>
                {l.revoked_at ? <Badge variant="red"><Ban /> Återkallad</Badge> : expired ? <Badge variant="amber">Utgången</Badge> : <Badge variant="green">Aktiv</Badge>}
              </div>
              <div className="mt-1 text-muted-foreground">Skapad {formatDate(l.created_at)}{l.expires_at ? ` · gäller till ${formatDate(l.expires_at)}` : ""} · <Eye className="inline size-3" /> {l.view_count}{l.last_viewed_at ? ` (senast ${formatDateTime(l.last_viewed_at)})` : ""}</div>
              {!l.revoked_at && !expired && (
                <div className="mt-2 flex gap-1">
                  <Button size="sm" variant="outline" className="h-7" onClick={() => copy(l.token)}><Copy /> Kopiera</Button>
                  <Button size="sm" variant="ghost" className="h-7" asChild><a href={url(l.token)} target="_blank" rel="noreferrer"><Eye /> Öppna</a></Button>
                  {canManage && <Button size="sm" variant="ghost" className="ml-auto h-7 text-destructive" onClick={() => confirm("Återkalla länken? Mottagaren kan inte längre öppna offerten.") && run(() => revokeShareLink(l.id, `/offerter/${quoteId}`))}><Ban /> Återkalla</Button>}
                </div>
              )}
            </div>
          );
        })}
        {canManage && (
          <div className="flex gap-2 pt-1">
            <NativeSelect value={days} onChange={(e) => setDays(e.target.value)} className="h-8 w-32 text-xs" aria-label="Giltighet">
              <option value="7">7 dagar</option><option value="30">30 dagar</option><option value="90">90 dagar</option><option value="">Ingen gräns</option>
            </NativeSelect>
            <Button size="sm" className="flex-1" disabled={pending} onClick={() => run(() => createShareLink(quoteId, days ? Number(days) : null), { onSuccess: async (d) => { try { await navigator.clipboard.writeText(url(d!.token)); toast.success("Länk skapad och kopierad"); } catch { /* ignoreras */ } } })}><Plus /> Skapa länk</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
