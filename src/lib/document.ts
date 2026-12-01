// Kundsynligt offertdokument – exakt den form som returneras av private.quote_document / private.standard_document.
// Innehåller aldrig inköpspriser, marginaler eller interna anteckningar.
export interface DocCompany {
  name?: string; org_number?: string | null; vat_number?: string | null; address?: string | null; postal_code?: string | null; city?: string | null;
  phone?: string | null; email?: string | null; website?: string | null; bankgiro?: string | null; logo_url?: string | null;
  primary_color?: string; accent_color?: string; intro?: string | null; footer?: string | null;
  show_product_images?: boolean; show_vehicle_image?: boolean;
}
export interface DocItem {
  type: "article" | "labor" | "custom" | "text"; name: string; description?: string; article_number?: string; image_url?: string;
  unit?: string; quantity?: number; unit_price_ore?: number; discount_percent?: number; line_total_ore?: number;
}
export interface QuoteDocument {
  kind: "quote" | "standard_quote";
  number: string; version_no: number; title?: string | null; description?: string | null; status?: string; locked?: boolean;
  date: string; valid_until?: string | null;
  company: DocCompany;
  customer: { name?: string; org_number?: string | null; email?: string | null; phone?: string | null; address?: string | null; postal_code?: string | null; city?: string | null; contact?: { name?: string; title?: string | null; email?: string | null; phone?: string | null } | null };
  vehicle: { brand?: string; model?: string; generation?: string; years?: string; variant?: string; body_type?: string; model_year?: number; registration_number?: string; vin?: string; image_url?: string };
  images?: string[];
  price_display: "itemized" | "package";
  message?: string | null;
  items: DocItem[];
  totals: { material_ore?: number; labor_ore?: number; subtotal_ore?: number; discount_ore?: number; net_ore: number; vat_ore: number; total_ore: number };
  terms: { payment?: string; delivery?: string; other?: string };
  shared_at?: string; expires_at?: string | null;
}

export function vehicleLabel(v: QuoteDocument["vehicle"]) {
  return [v.brand, v.model, v.generation, v.variant].filter(Boolean).join(" ");
}
