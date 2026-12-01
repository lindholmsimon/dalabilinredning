"use client";
import { useTheme } from "next-themes";
import { LogOut, Moon, Sun, Monitor, ChevronsUpDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { signOut } from "@/app/(auth)/login/actions";

export function UserMenu({ name, roleName, email }: { name: string; roleName: string; email: string }) {
  const { setTheme } = useTheme();
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-sidebar-accent focus:outline-none">
        <div className="flex size-8 items-center justify-center rounded-full bg-emerald-600/30 text-xs font-semibold text-emerald-200">{initials}</div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-sm font-medium text-white">{name}</div>
          <div className="truncate text-xs text-sidebar-muted">{roleName}</div>
        </div>
        <ChevronsUpDown className="size-4 text-sidebar-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuLabel className="truncate">{email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setTheme("light")}><Sun /> Ljust läge</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setTheme("dark")}><Moon /> Mörkt läge</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setTheme("system")}><Monitor /> Följ system</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => signOut()}><LogOut /> Logga ut</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
