"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, Download, MoreHorizontal, Copy, Archive, ArchiveRestore, Pencil, ChevronLeft, ChevronRight } from "lucide-react";
import { Input, NativeSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useAction } from "@/components/app/use-action";
import { duplicateArticle, setArticleArchived } from "./actions";

export function useQueryParams() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const set = (updates: Record<string, string | null>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(updates)) { if (v) p.set(k, v); else p.delete(k); }
    if (!("sida" in updates)) p.delete("sida");
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };
  return { sp, set };
}

export function SearchInput({ placeholder, param = "q" }: { placeholder: string; param?: string }) {
  const { sp, set } = useQueryParams();
  const [v, setV] = useState(sp.get(param) ?? "");
  useEffect(() => {
    const t = setTimeout(() => { if ((sp.get(param) ?? "") !== v) set({ [param]: v || null }); }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v]);
  return (
    <div className="relative w-full sm:w-72">
      <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className="pl-9" />
    </div>
  );
}

export function ArticleToolbar({ categories, suppliers, exportQuery }: { categories: { id: string; name: string; parent_id: string | null }[]; suppliers: { id: string; name: string }[]; exportQuery: string }) {
  const { sp, set } = useQueryParams();
  const tops = categories.filter((c) => !c.parent_id);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchInput placeholder="Sök namn, artikelnr, lev.nr…" />
      <NativeSelect className="w-44" value={sp.get("kategori") ?? ""} onChange={(e) => set({ kategori: e.target.value || null })} aria-label="Kategori">
        <option value="">Alla kategorier</option>
        {tops.map((c) => [
          <option key={c.id} value={c.id}>{c.name}</option>,
          ...categories.filter((s) => s.parent_id === c.id).map((s) => <option key={s.id} value={s.id}>{"  — " + s.name}</option>),
        ])}
      </NativeSelect>
      <NativeSelect className="w-44" value={sp.get("leverantor") ?? ""} onChange={(e) => set({ leverantor: e.target.value || null })} aria-label="Leverantör">
        <option value="">Alla leverantörer</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </NativeSelect>
      <NativeSelect className="w-40" value={sp.get("typ") ?? ""} onChange={(e) => set({ typ: e.target.value || null })} aria-label="Typ">
        <option value="">Alla typer</option><option value="universell">Universella</option><option value="modellspecifik">Modellspecifika</option>
      </NativeSelect>
      <NativeSelect className="w-36" value={sp.get("status") ?? ""} onChange={(e) => set({ status: e.target.value || null })} aria-label="Status">
        <option value="">Aktiva</option><option value="arkiverade">Arkiverade</option><option value="alla">Alla</option>
      </NativeSelect>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" className="ml-auto"><Download /> Exportera</Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild><a href={`/api/artiklar/export?format=xlsx&${exportQuery}`}>Excel (.xlsx)</a></DropdownMenuItem>
          <DropdownMenuItem asChild><a href={`/api/artiklar/export?format=csv&${exportQuery}`}>CSV (semikolon)</a></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function ArticleRowActions({ id, archived }: { id: string; archived: boolean }) {
  const { run } = useAction();
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-md p-1 hover:bg-muted" aria-label="Åtgärder"><MoreHorizontal className="size-4" /></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild><Link href={`/artiklar/${id}`}><Pencil /> Redigera</Link></DropdownMenuItem>
        <DropdownMenuItem onSelect={() => run(() => duplicateArticle(id), { onSuccess: (d) => router.push(`/artiklar/${d!.id}`) })}><Copy /> Duplicera</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => run(() => setArticleArchived(id, !archived))}>{archived ? <ArchiveRestore /> : <Archive />} {archived ? "Återställ" : "Arkivera"}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Pager({ page, total, pageSize }: { page: number; total: number; pageSize: number }) {
  const { set } = useQueryParams();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-end gap-2 text-sm">
      <span className="text-muted-foreground">Sida {page} av {pages}</span>
      <Button size="icon-sm" variant="outline" disabled={page <= 1} onClick={() => set({ sida: String(page - 1) })} aria-label="Föregående"><ChevronLeft /></Button>
      <Button size="icon-sm" variant="outline" disabled={page >= pages} onClick={() => set({ sida: String(page + 1) })} aria-label="Nästa"><ChevronRight /></Button>
    </div>
  );
}
