"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { visibleNav } from "./nav";
import { UserMenu } from "./user-menu";

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-400 to-teal-700 text-sm font-bold text-white shadow-sm">D</div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-sm font-semibold text-white">Dalabilinredning</div>
          <div className="text-[11px] text-sidebar-muted">Offert & fordonsplattform</div>
        </div>
      )}
    </div>
  );
}

function NavLinks({ perms, onNavigate }: { perms: string[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items = visibleNav(perms);
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : href === "/offerter" ? pathname === "/offerter" || (pathname.startsWith("/offerter/") && !pathname.startsWith("/offerter/ny")) : pathname === href || pathname.startsWith(href + "/");
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map((item) => {
        const active = isActive(item.href);
        const Icon = item.icon;
        return (
          <Link key={item.href} href={item.href} onClick={onNavigate}
            className={cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-sidebar-accent text-white" : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-white",
              item.href === "/offerter/ny" && !active && "text-teal-300 hover:text-teal-200",
            )}>
            <Icon className={cn("size-4 shrink-0", active ? "text-teal-300" : "text-sidebar-muted group-hover:text-sidebar-foreground")} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function Sidebar({ perms, name, roleName, email }: { perms: string[]; name: string; roleName: string; email: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  const openSearch = () => window.dispatchEvent(new CustomEvent("open-command-menu"));

  const content = (
    <div className="flex h-full flex-col gap-4 p-3">
      <div className="flex items-center justify-between px-1 pt-1"><Logo /></div>
      <button onClick={openSearch} className="flex items-center gap-2 rounded-lg border border-sidebar-border bg-sidebar-accent/40 px-3 py-2 text-left text-sm text-sidebar-muted hover:text-sidebar-foreground">
        <Search className="size-4" /> <span className="flex-1">Sök…</span>
        <kbd className="rounded border border-sidebar-border px-1.5 text-[10px]">⌘K</kbd>
      </button>
      <div className="flex-1 overflow-y-auto"><NavLinks perms={perms} onNavigate={() => setOpen(false)} /></div>
      <UserMenu name={name} roleName={roleName} email={email} />
    </div>
  );

  return (
    <>
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar lg:block">{content}</aside>
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-sidebar-border bg-sidebar px-4 lg:hidden">
        <button onClick={() => setOpen(true)} className="text-sidebar-foreground" aria-label="Öppna meny"><Menu className="size-5" /></button>
        <Logo compact />
        <button onClick={openSearch} className="text-sidebar-foreground" aria-label="Sök"><Search className="size-5" /></button>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-sidebar shadow-2xl">
            <button onClick={() => setOpen(false)} className="absolute right-3 top-4 text-sidebar-foreground" aria-label="Stäng meny"><X className="size-5" /></button>
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
