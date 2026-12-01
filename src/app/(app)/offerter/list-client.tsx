"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Copy, Archive, Pencil, Eye, ArchiveRestore } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAction } from "@/components/app/use-action";
import { useQueryParams } from "../artiklar/list-client";
import { cn } from "@/lib/utils";
import { duplicateQuote, setQuoteStatus } from "./actions";

const TABS = [["aktiva", "Aktiva"], ["draft", "Utkast"], ["sent", "Skickade"], ["accepted", "Accepterade"], ["rejected", "Nekade"], ["expired", "Utgångna"], ["archived", "Arkiverade"], ["alla", "Alla"]] as const;

export function StatusTabs({ current }: { current: string }) {
  const { set } = useQueryParams();
  return (
    <div className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1">
      {TABS.map(([k, l]) => (
        <button key={k} onClick={() => set({ status: k === "aktiva" ? null : k })} className={cn("whitespace-nowrap rounded-md px-3 py-1 text-sm", current === k ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}>{l}</button>
      ))}
    </div>
  );
}

export function QuoteRowActions({ id, status }: { id: string; status: string }) {
  const { run } = useAction();
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-md p-1 hover:bg-muted" aria-label="Åtgärder"><MoreHorizontal className="size-4" /></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild><Link href={`/offerter/${id}`}><Eye /> Öppna</Link></DropdownMenuItem>
        {!["accepted", "archived"].includes(status) && <DropdownMenuItem asChild><Link href={`/offerter/${id}/redigera`}><Pencil /> Redigera</Link></DropdownMenuItem>}
        <DropdownMenuItem onSelect={() => run(() => duplicateQuote(id), { onSuccess: (d) => router.push(`/offerter/${d!.quote_id}/redigera`) })}><Copy /> Duplicera</DropdownMenuItem>
        <DropdownMenuSeparator />
        {status === "archived"
          ? <DropdownMenuItem onSelect={() => run(() => setQuoteStatus(id, "restore"))}><ArchiveRestore /> Återställ</DropdownMenuItem>
          : <DropdownMenuItem onSelect={() => run(() => setQuoteStatus(id, "archived"))}><Archive /> Arkivera</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
