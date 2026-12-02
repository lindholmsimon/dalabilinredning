import "server-only";

// Demoläge: snabbväxling mellan demokonton för att visa plattformen per roll.
// Aktiveras genom att sätta DEMO_ADMIN, DEMO_SELLER och DEMO_MECHANIC = "epost:lösenord" (serverhemligheter).
// Växlaren visas bara för den som redan är inloggad med ett av demokontona. Ta bort variablerna för att stänga av.
export type DemoRole = "admin" | "seller" | "mechanic";
export const DEMO_ROLES: DemoRole[] = ["admin", "seller", "mechanic"];

const ENV: Record<DemoRole, string> = { admin: "DEMO_ADMIN", seller: "DEMO_SELLER", mechanic: "DEMO_MECHANIC" };

export function demoAccount(role: DemoRole): { email: string; password: string } | null {
  // Tål citattecken, radbrytningar och mellanslag runt värdet (vanligt vid inklistring)
  const raw = process.env[ENV[role]]?.trim().replace(/^["']|["']$/g, "").trim();
  if (!raw) return null;
  const i = raw.indexOf(":");
  if (i < 1) return null;
  return { email: raw.slice(0, i).trim().toLowerCase(), password: raw.slice(i + 1).trim() };
}

/** Vilka demovariabler som saknas eller är felformaterade (för felsökning, visar aldrig värden). */
export function missingDemoVars(): string[] {
  return DEMO_ROLES.filter((r) => !demoAccount(r)).map((r) => ENV[r]);
}

/** Returnerar aktuell demoroll om demoläget är aktivt och e-postadressen tillhör ett demokonto. */
export function currentDemoRole(email: string | null | undefined): DemoRole | null {
  if (!email) return null;
  if (!DEMO_ROLES.every((r) => demoAccount(r))) return null;
  const e = email.trim().toLowerCase();
  return DEMO_ROLES.find((r) => demoAccount(r)!.email === e) ?? null;
}
