import {
  LayoutDashboard, FilePlus2, FileText, PackageCheck, Car, Wrench, Boxes, Users, Truck, Settings,
} from "lucide-react";
import type { Permission } from "@/lib/access";

export interface NavItem { href: string; label: string; icon: React.ComponentType<{ className?: string }>; perm?: Permission; anyPerm?: Permission[]; shortcut?: string }

export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, shortcut: "G D" },
  { href: "/offerter/ny", label: "Skapa offert", icon: FilePlus2, perm: "quotes.manage", shortcut: "N" },
  { href: "/offerter", label: "Offerter", icon: FileText, perm: "quotes.view", shortcut: "G O" },
  { href: "/standardofferter", label: "Standardofferter", icon: PackageCheck, perm: "standard_quotes.view", shortcut: "G S" },
  { href: "/fordon", label: "Fordonsdatabas", icon: Car, perm: "vehicles.view", shortcut: "G F" },
  { href: "/byggnationer", label: "Byggnationer", icon: Wrench, anyPerm: ["builds.view_all", "builds.assigned", "builds.history"], shortcut: "G B" },
  { href: "/artiklar", label: "Artikelregister", icon: Boxes, perm: "articles.view", shortcut: "G A" },
  { href: "/kunder", label: "Kunder & återförsäljare", icon: Users, perm: "customers.view", shortcut: "G K" },
  { href: "/leverantorer", label: "Leverantörer", icon: Truck, perm: "suppliers.view", shortcut: "G L" },
  { href: "/installningar", label: "Inställningar", icon: Settings },
];

export function visibleNav(perms: string[]) {
  return NAV.filter((n) =>
    (!n.perm || perms.includes(n.perm)) && (!n.anyPerm || n.anyPerm.some((p) => perms.includes(p))),
  );
}
