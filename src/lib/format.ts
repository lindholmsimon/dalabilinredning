// Svenska format för belopp (ören → kr), datum och tal.
const sekFmt = new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sekFmt0 = new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", minimumFractionDigits: 0, maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 });
const pctFmt = new Intl.NumberFormat("sv-SE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dateFmt = new Intl.DateTimeFormat("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Stockholm" });
const dateTimeFmt = new Intl.DateTimeFormat("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Stockholm" });
const longDateFmt = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Stockholm" });

/** Formaterar ören som svenska kronor, t.ex. 329000 → "3 290,00 kr". */
export function formatSEK(ore: number | null | undefined, opts?: { decimals?: boolean }) {
  if (ore === null || ore === undefined || Number.isNaN(ore)) return "–";
  const kr = Number(ore) / 100;
  return opts?.decimals === false ? sekFmt0.format(kr) : sekFmt.format(kr);
}

export function formatNumber(n: number | string | null | undefined) {
  if (n === null || n === undefined || n === "") return "–";
  return numFmt.format(Number(n));
}

export function formatPercent(n: number | null | undefined) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "–";
  return `${pctFmt.format(n)} %`;
}

export function formatDate(d: string | Date | null | undefined) {
  if (!d) return "–";
  const date = typeof d === "string" ? new Date(d.length === 10 ? d + "T12:00:00" : d) : d;
  return Number.isNaN(date.getTime()) ? "–" : dateFmt.format(date);
}

export function formatDateLong(d: string | Date | null | undefined) {
  if (!d) return "–";
  const date = typeof d === "string" ? new Date(d.length === 10 ? d + "T12:00:00" : d) : d;
  return longDateFmt.format(date);
}

export function formatDateTime(d: string | Date | null | undefined) {
  if (!d) return "–";
  return dateTimeFmt.format(typeof d === "string" ? new Date(d) : d);
}

export function formatMinutes(min: number | null | undefined) {
  if (min === null || min === undefined) return "–";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Tolkar svensk kroninmatning ("1 234,50", "1234.5") till ören. Returnerar null vid ogiltigt värde. */
export function parseSEKToOre(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") return Number.isFinite(input) ? Math.round(input * 100) : null;
  const cleaned = input.replace(/\s|kr|SEK/gi, "").replace(/ /g, "").replace(",", ".");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/** Ören → sträng för inmatningsfält, t.ex. 329000 → "3290" och 329050 → "3290,50". */
export function oreToInput(ore: number | null | undefined) {
  if (ore === null || ore === undefined) return "";
  const kr = ore / 100;
  return Number.isInteger(kr) ? String(kr) : kr.toFixed(2).replace(".", ",");
}

export function parseDecimal(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined || input === "") return null;
  if (typeof input === "number") return input;
  const n = Number(input.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
