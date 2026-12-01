import { Badge } from "@/components/ui/badge";
import { CheckCircle2, CircleDashed, Clock, Archive, XCircle, Send, Hourglass, Lock, FileEdit, Wrench, HelpCircle, Ban } from "lucide-react";

export const QUOTE_STATUS = {
  draft: { label: "Utkast", variant: "gray", icon: FileEdit },
  sent: { label: "Skickad", variant: "blue", icon: Send },
  accepted: { label: "Accepterad", variant: "green", icon: CheckCircle2 },
  rejected: { label: "Nekad", variant: "red", icon: XCircle },
  expired: { label: "Utgången", variant: "amber", icon: Hourglass },
  archived: { label: "Arkiverad", variant: "outline", icon: Archive },
} as const;

export const SQ_STATUS = {
  draft: { label: "Utkast", variant: "gray", icon: FileEdit },
  published: { label: "Publicerad", variant: "green", icon: Lock },
  archived: { label: "Arkiverad", variant: "outline", icon: Archive },
} as const;

export const BUILD_STATUS = {
  planned: { label: "Planerad", variant: "violet", icon: CircleDashed },
  in_progress: { label: "Pågående", variant: "amber", icon: Wrench },
  completed: { label: "Färdig", variant: "green", icon: CheckCircle2 },
  archived: { label: "Arkiverad", variant: "outline", icon: Archive },
} as const;

export const COMPAT_STATUS = {
  confirmed: { label: "Bekräftad", variant: "green", icon: CheckCircle2 },
  incompatible: { label: "Ej kompatibel", variant: "red", icon: Ban },
  unknown: { label: "Okänd", variant: "gray", icon: HelpCircle },
} as const;

export const CUSTOMER_TYPE: Record<string, string> = { private: "Privatperson", company: "Företag", dealer: "Återförsäljare" };

type Map = Record<string, { label: string; variant: "gray" | "blue" | "green" | "red" | "amber" | "outline" | "violet"; icon: React.ComponentType<{ className?: string }> }>;

export function StatusBadge({ map, status }: { map: Map; status: string }) {
  const s = map[status] ?? { label: status, variant: "gray" as const, icon: Clock };
  const Icon = s.icon;
  return (
    <Badge variant={s.variant}>
      <Icon />
      {s.label}
    </Badge>
  );
}
