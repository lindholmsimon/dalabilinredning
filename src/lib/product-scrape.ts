// Läser produktinformation (namn, beskrivning, bild, artikelnummer, pris) från en produktsida.
// Källor i prioritetsordning: JSON-LD Product (schema.org) → Open Graph/Twitter → <meta>/<title>.

export interface ScrapedProduct {
  name: string | null;
  description: string | null;
  image: string | null;
  sku: string | null;
  brand: string | null;
  price: number | null;
  currency: string | null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", aring: "å", Aring: "Å", auml: "ä", Auml: "Ä", ouml: "ö", Ouml: "Ö", eacute: "é", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", deg: "°", times: "×" };

export function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e] ?? m;
  });
}

function clean(s: unknown, max = 2000): string | null {
  if (typeof s !== "string") return null;
  const t = decodeEntities(s.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
}

function meta(html: string, key: string): string | null {
  // Matchar <meta property|name="key" content="..."> oavsett attributordning
  const re = new RegExp(`<meta\\b[^>]*(?:property|name|itemprop)\\s*=\\s*["']${key.replace(/[.:]/g, "\\$&")}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  if (!tag) return null;
  return tag.match(/content\s*=\s*"([^"]*)"/i)?.[1] ?? tag.match(/content\s*=\s*'([^']*)'/i)?.[1] ?? null;
}

type Json = Record<string, unknown>;
function findProduct(node: unknown): Json | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) { for (const n of node) { const p = findProduct(n); if (p) return p; } return null; }
  const o = node as Json;
  const t = o["@type"];
  if (t === "Product" || (Array.isArray(t) && t.includes("Product"))) return o;
  for (const k of ["@graph", "mainEntity", "itemListElement", "item"]) { const p = findProduct(o[k]); if (p) return p; }
  return null;
}

function firstImage(img: unknown): string | null {
  if (!img) return null;
  if (typeof img === "string") return img;
  if (Array.isArray(img)) return firstImage(img[0]);
  if (typeof img === "object") return firstImage((img as Json).url ?? (img as Json).contentUrl);
  return null;
}

function absolute(u: string | null, base: string): string | null {
  if (!u) return null;
  try { const url = new URL(decodeEntities(u.trim()), base); return /^https?:$/.test(url.protocol) ? url.toString() : null; } catch { return null; }
}

function num(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const n = Number(v.replace(/\s/g, "").replace(/,(\d{1,2})$/, ".$1").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function parseProductHtml(html: string, baseUrl: string): ScrapedProduct {
  let product: Json | null = null;
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { product = findProduct(JSON.parse(m[1].trim())); } catch { /* ogiltig JSON-LD ignoreras */ }
    if (product) break;
  }
  const offersRaw = product?.offers;
  const offer = (Array.isArray(offersRaw) ? offersRaw[0] : offersRaw) as Json | undefined;
  const brand = product?.brand;
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];

  return {
    name: clean(product?.name, 200) ?? clean(meta(html, "og:title"), 200) ?? clean(meta(html, "twitter:title"), 200) ?? clean(title, 200),
    description: clean(product?.description) ?? clean(meta(html, "og:description")) ?? clean(meta(html, "description")) ?? clean(meta(html, "twitter:description")),
    image: absolute(firstImage(product?.image), baseUrl) ?? absolute(meta(html, "og:image:secure_url"), baseUrl) ?? absolute(meta(html, "og:image"), baseUrl) ?? absolute(meta(html, "twitter:image"), baseUrl),
    sku: clean((product?.sku ?? product?.mpn ?? product?.productID) as string, 64) ?? clean(meta(html, "product:retailer_item_id"), 64),
    brand: clean(typeof brand === "object" && brand ? (brand as Json).name : brand, 100),
    price: num(offer?.price ?? offer?.lowPrice ?? (offer?.priceSpecification as Json | undefined)?.price) ?? num(meta(html, "product:price:amount")) ?? num(meta(html, "og:price:amount")),
    currency: clean((offer?.priceCurrency as string) ?? meta(html, "product:price:currency"), 8),
  };
}
