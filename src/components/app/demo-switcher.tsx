"use client";
import { useTransition } from "react";
import { Loader2, ShieldCheck, BadgeDollarSign, Wrench } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { switchDemoRole } from "@/app/(auth)/login/actions";

const ROLES = [
  { key: "admin", label: "Admin", icon: ShieldCheck },
  { key: "seller", label: "Säljare", icon: BadgeDollarSign },
  { key: "mechanic", label: "Montör", icon: Wrench },
] as const;

export function DemoSwitcher({ current }: { current: "admin" | "seller" | "mechanic" }) {
  const [pending, start] = useTransition();
  return (
    <div className="space-y-1 px-1">
      <div className="flex items-center justify-between px-2 text-[11px] uppercase tracking-wide text-sidebar-muted">
        <span>Demo – visa som</span>{pending && <Loader2 className="size-3 animate-spin" />}
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-sidebar-accent/50 p-1">
        {ROLES.map(({ key, label, icon: Icon }) => (
          <button key={key} disabled={pending || key === current}
            onClick={() => start(async () => { const r = await switchDemoRole(key); if (r?.error) toast.error(r.error); })}
            className={cn("flex items-center justify-center gap-1 rounded-md px-1 py-1.5 text-xs font-medium transition",
              key === current ? "bg-emerald-600 text-white shadow-sm" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white disabled:opacity-60")}>
            <Icon className="size-3.5" />{label}
          </button>
        ))}
      </div>
    </div>
  );
}
