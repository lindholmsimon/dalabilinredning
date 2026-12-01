// Gemensam kolumndefinition för export och import av artiklar (svenska rubriker).
export const ARTICLE_COLUMNS = [
  { key: "article_number", header: "Artikelnummer", aliases: ["artnr", "artikelnr", "article_number", "sku"] },
  { key: "name", header: "Artikelnamn", aliases: ["namn", "benämning", "name"] },
  { key: "supplier_article_number", header: "Leverantörens artikelnummer", aliases: ["lev artnr", "leverantörsartikelnummer", "lev.artnr", "supplier_article_number"] },
  { key: "category", header: "Kategori", aliases: ["category"] },
  { key: "subcategory", header: "Underkategori", aliases: ["subcategory"] },
  { key: "supplier", header: "Leverantör", aliases: ["supplier"] },
  { key: "purchase_price", header: "Inköpspris exkl moms", aliases: ["inköpspris", "inpris", "purchase_price"] },
  { key: "sale_price", header: "Försäljningspris exkl moms", aliases: ["försäljningspris", "pris", "utpris", "sale_price"] },
  { key: "vat_rate", header: "Moms %", aliases: ["moms", "momssats", "vat"] },
  { key: "unit", header: "Enhet", aliases: ["unit"] },
  { key: "est_install_minutes", header: "Monteringstid (min)", aliases: ["monteringstid", "minuter", "install_minutes"] },
  { key: "description", header: "Beskrivning", aliases: ["produktbeskrivning", "description"] },
  { key: "product_url", header: "Produktlänk", aliases: ["länk", "url", "product_url"] },
  { key: "is_universal", header: "Universell", aliases: ["universal"] },
  { key: "archived", header: "Arkiverad", aliases: ["archived"] },
] as const;

export type ArticleColumnKey = (typeof ARTICLE_COLUMNS)[number]["key"];

const norm = (s: string) => s.toLowerCase().replace(/[^a-zåäö0-9]/g, "");

export function mapHeader(header: string): ArticleColumnKey | null {
  const h = norm(header);
  for (const c of ARTICLE_COLUMNS) {
    if (norm(c.header) === h || c.aliases.some((a) => norm(a) === h)) return c.key;
  }
  return null;
}

export function parseBool(v: unknown): boolean | null {
  if (v === null || v === undefined || v === "") return null;
  const s = String(v).trim().toLowerCase();
  if (["ja", "j", "yes", "y", "true", "1", "x"].includes(s)) return true;
  if (["nej", "n", "no", "false", "0"].includes(s)) return false;
  return null;
}
