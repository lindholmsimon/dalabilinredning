export type ActionResult<T = unknown> = { ok: true; data?: T; message?: string } | { ok: false; error: string };

interface PgLikeError { code?: string; message?: string; details?: string | null }

/** Översätter databasfel till begripliga svenska meddelanden. */
export function friendlyError(e: PgLikeError | null | undefined): string {
  if (!e) return "Okänt fel";
  switch (e.code) {
    case "23505": return "Det finns redan en post med samma värde (t.ex. artikelnummer eller namn).";
    case "23503": return e.message?.includes("historik") ? e.message : "Posten används på andra ställen och kan inte tas bort – arkivera den i stället.";
    case "42501": return e.message?.startsWith("permission denied") ? "Du saknar behörighet för detta." : e.message ?? "Behörighet saknas.";
    case "22P02": return "Ogiltigt värde i formuläret.";
    case "23514": return "Ett värde ligger utanför tillåtet intervall.";
    default: return e.message ?? "Något gick fel";
  }
}

export function fail(e: PgLikeError | string): ActionResult<never> {
  return { ok: false, error: typeof e === "string" ? e : friendlyError(e) };
}
