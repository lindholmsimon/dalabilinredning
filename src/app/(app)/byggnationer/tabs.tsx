"use client";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { useQueryParams } from "../artiklar/list-client";

const TABS = [["aktiva", "Aktiva"], ["planned", "Planerade"], ["in_progress", "Pågående"], ["completed", "Färdiga"], ["archived", "Arkiverade"], ["alla", "Alla"]] as const;
export function BuildTabs({ current, mine, showMine }: { current: string; mine: boolean; showMine: boolean }) {
  const { set } = useQueryParams();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1">
        {TABS.map(([k, l]) => <button key={k} onClick={() => set({ status: k === "aktiva" ? null : k })} className={cn("whitespace-nowrap rounded-md px-3 py-1 text-sm", current === k ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}>{l}</button>)}
      </div>
      {showMine && <label className="flex items-center gap-2 text-sm text-muted-foreground"><Switch checked={mine} onCheckedChange={(c) => set({ mina: c ? "1" : null })} /> Mina</label>}
    </div>
  );
}
