"use client";
import { Tooltip } from "@/components/ui/tooltip";
import { formatDateTime } from "@/lib/format";

const ENV_LABEL: Record<string, string> = { production: "Produktion", preview: "Förhandsversion", development: "Utveckling", local: "Lokal" };

export function AppVersion() {
  const version = process.env.NEXT_PUBLIC_APP_VERSION ?? "–";
  const commit = process.env.NEXT_PUBLIC_APP_COMMIT;
  const env = process.env.NEXT_PUBLIC_APP_ENV ?? "local";
  const built = process.env.NEXT_PUBLIC_APP_BUILT_AT;
  return (
    <Tooltip side="right" content={<span>{ENV_LABEL[env] ?? env}{built ? ` · byggd ${formatDateTime(built)}` : ""}{commit ? ` · commit ${commit}` : ""}</span>}>
      <div className="flex cursor-default items-center gap-2 px-3 text-[11px] text-sidebar-muted">
        <span>Version {version}</span>
        {commit && <span className="font-mono opacity-70">{commit}</span>}
        {env !== "production" && <span className="rounded bg-amber-500/20 px-1.5 py-px text-[10px] font-medium text-amber-300">{ENV_LABEL[env] ?? env}</span>}
      </div>
    </Tooltip>
  );
}
