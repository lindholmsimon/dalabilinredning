"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { FileText, Boxes, Users, Car, Wrench, FilePlus2, PackageCheck } from "lucide-react";
import { visibleNav } from "./nav";
import { createClient } from "@/lib/supabase/client";

interface Hit { id: string; label: string; sub?: string; href: string; group: string }

export function CommandMenu({ perms }: { perms: string[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const router = useRouter();
  const seq = useRef(0);
  const gPressed = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); return; }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") { e.preventDefault(); setOpen(true); return; }
      const now = Date.now();
      if (e.key === "g") { gPressed.current = now; return; }
      if (now - gPressed.current < 800) {
        const map: Record<string, string> = { d: "/", o: "/offerter", s: "/standardofferter", f: "/fordon", b: "/byggnationer", a: "/artiklar", k: "/kunder", l: "/leverantorer" };
        if (map[e.key]) { router.push(map[e.key]); gPressed.current = 0; }
        return;
      }
      if (e.key === "n" && perms.includes("quotes.manage")) router.push("/offerter/ny");
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-command-menu", onOpen);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("open-command-menu", onOpen); };
  }, [router, perms]);

  const search = useCallback(async (term: string) => {
    const id = ++seq.current;
    if (term.trim().length < 2) { setHits([]); return; }
    const sb = createClient();
    const like = `%${term.trim().replace(/[%_,()]/g, "")}%`;
    const out: Hit[] = [];
    const tasks: Promise<void>[] = [];
    if (perms.includes("quotes.view")) tasks.push((async () => {
      const { data } = await sb.from("quotes").select("id, quote_number, title, customers(name)").or(`quote_number.ilike.${like},title.ilike.${like},registration_number.ilike.${like}`).limit(5);
      data?.forEach((d) => out.push({ id: d.id, label: `${d.quote_number} ${d.title ?? ""}`, sub: (d.customers as { name: string } | null)?.name, href: `/offerter/${d.id}`, group: "Offerter" }));
    })());
    if (perms.includes("articles.view")) tasks.push((async () => {
      const { data } = await sb.from("articles").select("id, name, article_number").or(`name.ilike.${like},article_number.ilike.${like},supplier_article_number.ilike.${like}`).limit(6);
      data?.forEach((d) => out.push({ id: d.id, label: d.name, sub: d.article_number, href: `/artiklar/${d.id}`, group: "Artiklar" }));
    })());
    if (perms.includes("customers.view")) tasks.push((async () => {
      const { data } = await sb.from("customers").select("id, name, city").ilike("name", like).limit(5);
      data?.forEach((d) => out.push({ id: d.id, label: d.name, sub: d.city ?? undefined, href: `/kunder/${d.id}`, group: "Kunder" }));
    })());
    if (perms.includes("vehicles.view")) tasks.push((async () => {
      const { data } = await sb.from("vehicle_models").select("id, name, vehicle_brands(name)").ilike("name", like).limit(5);
      data?.forEach((d) => out.push({ id: d.id, label: `${(d.vehicle_brands as { name: string } | null)?.name ?? ""} ${d.name}`, href: `/fordon/${d.id}`, group: "Fordon" }));
    })());
    tasks.push((async () => {
      const { data } = await sb.from("builds").select("id, build_number, title, registration_number").or(`build_number.ilike.${like},title.ilike.${like},registration_number.ilike.${like}`).limit(5);
      data?.forEach((d) => out.push({ id: d.id, label: `${d.build_number} ${d.title ?? ""}`, sub: d.registration_number ?? undefined, href: `/byggnationer/${d.id}`, group: "Byggnationer" }));
    })());
    await Promise.all(tasks);
    if (id === seq.current) setHits(out);
  }, [perms]);

  useEffect(() => { const t = setTimeout(() => search(q), 180); return () => clearTimeout(t); }, [q, search]);

  const go = (href: string) => { setOpen(false); setQ(""); router.push(href); };
  const groups = Array.from(new Set(hits.map((h) => h.group)));
  const icons: Record<string, React.ComponentType<{ className?: string }>> = { Offerter: FileText, Artiklar: Boxes, Kunder: Users, Fordon: Car, Byggnationer: Wrench };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
        <DialogPrimitive.Content className="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border bg-popover shadow-2xl">
          <DialogPrimitive.Title className="sr-only">Sök och kommandon</DialogPrimitive.Title>
          <Command shouldFilter={false} className="flex flex-col">
            <Command.Input value={q} onValueChange={setQ} autoFocus placeholder="Sök offerter, artiklar, kunder, fordon, regnr…" className="h-12 w-full border-b bg-transparent px-4 text-sm outline-none placeholder:text-muted-foreground" />
            <Command.List className="max-h-[60vh] overflow-y-auto p-2">
              <Command.Empty className="p-6 text-center text-sm text-muted-foreground">{q.length < 2 ? "Skriv minst två tecken" : "Inga träffar"}</Command.Empty>
              {q.length < 2 && (
                <Command.Group heading="Snabbkommandon" className="text-xs text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5">
                  {perms.includes("quotes.manage") && <Item onSelect={() => go("/offerter/ny")} icon={FilePlus2} label="Skapa ny offert" kbd="N" />}
                  {perms.includes("standard_quotes.edit") && <Item onSelect={() => go("/standardofferter/ny")} icon={PackageCheck} label="Skapa standardoffert" />}
                  {perms.includes("articles.manage") && <Item onSelect={() => go("/artiklar/ny")} icon={Boxes} label="Ny artikel" />}
                  {perms.includes("builds.manage") && <Item onSelect={() => go("/byggnationer/ny")} icon={Wrench} label="Ny byggnation" />}
                  {visibleNav(perms).map((n) => <Item key={n.href} onSelect={() => go(n.href)} icon={n.icon} label={`Gå till ${n.label}`} kbd={n.shortcut} />)}
                </Command.Group>
              )}
              {groups.map((g) => (
                <Command.Group key={g} heading={g} className="text-xs text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5">
                  {hits.filter((h) => h.group === g).map((h) => <Item key={h.group + h.id} onSelect={() => go(h.href)} icon={icons[g]} label={h.label} sub={h.sub} />)}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Item({ onSelect, icon: Icon, label, sub, kbd }: { onSelect: () => void; icon?: React.ComponentType<{ className?: string }>; label: string; sub?: string; kbd?: string }) {
  return (
    <Command.Item onSelect={onSelect} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm text-foreground data-[selected=true]:bg-accent">
      {Icon && <Icon className="size-4 text-muted-foreground" />}
      <span className="flex-1 truncate">{label}</span>
      {sub && <span className="truncate text-xs text-muted-foreground">{sub}</span>}
      {kbd && <kbd className="rounded border px-1.5 text-[10px] text-muted-foreground">{kbd}</kbd>}
    </Command.Item>
  );
}
