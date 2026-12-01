"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAction } from "./use-action";
import { createQuoteFromBuild } from "@/app/(app)/offerter/actions";

export function QuoteFromBuildButton({ buildId, buildNumber, size = "sm", variant = "outline" }: { buildId: string; buildNumber: string; size?: "sm" | "default"; variant?: "outline" | "default" | "ghost" }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"historical" | "current">("current");
  const { pending, run } = useAction();
  const router = useRouter();
  return (
    <>
      <Button size={size} variant={variant} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}><FilePlus2 /> Ny offert</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ny offert från {buildNumber}</DialogTitle>
            <DialogDescription>Byggnationens faktiskt monterade artiklar kopieras till en ny offert. Byggnationen påverkas inte.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {([["current", "Aktuella artikelpriser", "Hämtar dagens pris, namn och inköpspris från artikelregistret."], ["historical", "Tidigare priser", "Använder exakt de priser som gällde i byggnationen."]] as const).map(([v, t, d]) => (
              <label key={v} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${mode === v ? "border-primary bg-primary/5" : ""}`}>
                <input type="radio" name="mode" checked={mode === v} onChange={() => setMode(v)} className="mt-1 accent-[var(--primary)]" />
                <div><div className="font-medium">{t}</div><div className="text-sm text-muted-foreground">{d}</div></div>
              </label>
            ))}
          </div>
          <DialogFooter>
            <Button disabled={pending} onClick={() => run(() => createQuoteFromBuild(buildId, mode), { onSuccess: (d) => { setOpen(false); router.push(`/offerter/${(d as { quote_id: string }).quote_id}/redigera`); } })}>Skapa offert</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
