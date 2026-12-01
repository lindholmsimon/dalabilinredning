"use client";
import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Building2, User, Store } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface CustomerLite { id: string; name: string; customer_type: string; city?: string | null }
const ICON = { dealer: Store, company: Building2, private: User } as Record<string, typeof Store>;

export function CustomerPicker({ customers, value, onChange, placeholder = "Välj kund eller återförsäljare…", autoFocus }: {
  customers: CustomerLite[]; value: string | null; onChange: (id: string | null) => void; placeholder?: string; autoFocus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const selected = customers.find((c) => c.id === value);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const r = t ? customers.filter((c) => `${c.name} ${c.city ?? ""}`.toLowerCase().includes(t)) : customers;
    return r.slice(0, 50);
  }, [q, customers]);
  const pick = (id: string | null) => { onChange(id); setOpen(false); setQ(""); };
  const SelIcon = selected ? ICON[selected.customer_type] ?? Building2 : null;

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); setIdx(0); }}>
      <PopoverTrigger autoFocus={autoFocus} className="flex h-9 w-full items-center gap-2 rounded-md border border-input bg-card px-3 text-left text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
        {SelIcon && <SelIcon className="size-4 text-muted-foreground" />}
        <span className={cn("flex-1 truncate", !selected && "text-muted-foreground")}>{selected?.name ?? placeholder}</span>
        <ChevronsUpDown className="size-4 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-72 p-0">
        <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setIdx(0); }} placeholder="Sök kund…" className="h-10 w-full border-b bg-transparent px-3 text-sm outline-none"
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, list.length - 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
            if (e.key === "Enter" && list[idx]) { e.preventDefault(); pick(list[idx].id); }
          }} />
        <ul className="max-h-72 overflow-y-auto p-1">
          {value && <li><button onClick={() => pick(null)} className="w-full rounded-md px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-accent">Ingen kund</button></li>}
          {list.map((c, i) => {
            const Icon = ICON[c.customer_type] ?? Building2;
            return (
              <li key={c.id}>
                <button onClick={() => pick(c.id)} onMouseEnter={() => setIdx(i)} className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm", i === idx && "bg-accent")}>
                  <Icon className="size-4 text-muted-foreground" />
                  <span className="flex-1 truncate">{c.name}</span>
                  {c.city && <span className="text-xs text-muted-foreground">{c.city}</span>}
                  {c.id === value && <Check className="size-4 text-primary" />}
                </button>
              </li>
            );
          })}
          {list.length === 0 && <li className="px-2 py-4 text-center text-sm text-muted-foreground">Inga träffar</li>}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
