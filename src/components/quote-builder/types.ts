export interface Contact { id: string; name: string; title: string | null; email: string | null; is_primary: boolean }
export interface CustomerOpt {
  id: string; name: string; customer_type: string; default_discount_percent: number; org_number: string | null; email: string | null; phone: string | null;
  address: string | null; postal_code: string | null; city: string | null; customer_contacts: Contact[];
}
export interface VariantOpt { id: string; name: string; body_type: string | null }
export interface GenOpt { id: string; name: string; year_from: number | null; year_to: number | null; image_url: string | null; vehicle_variants: VariantOpt[] }
export interface ModelOpt { id: string; name: string; vehicle_type: string | null; image_url: string | null; vehicle_generations: GenOpt[] }
export interface BrandOpt { id: string; name: string; vehicle_models: ModelOpt[] }
export interface CategoryOpt { id: string; name: string; parent_id: string | null }
export interface Settings {
  labor_rate_ore: number; labor_cost_ore: number; quote_validity_days: number; default_vat_rate: number;
  payment_terms: string; delivery_terms: string; other_terms: string | null;
  company_name: string; org_number: string | null; address: string | null; postal_code: string | null; city: string | null;
  phone: string | null; email: string | null; website: string | null; bankgiro: string | null; logo_url: string | null;
  primary_color: string; accent_color: string; quote_intro: string | null; quote_footer: string | null; vat_number: string | null;
  show_product_images: boolean; show_vehicle_image: boolean;
}

export type LineType = "article" | "labor" | "custom" | "text";
export interface Line {
  key: string;
  item_type: LineType;
  article_id: string | null;
  article_number: string | null;
  name: string;
  description: string | null;
  image_url: string | null;
  unit: string;
  quantity: number;
  unit_price_ore: number;
  discount_percent: number;
  vat_rate: number;
  unit_minutes: number;
  unit_cost_ore: number | null;
  source_item_id: string | null;
  save_to_register?: boolean;
  register_article_number?: string;
  price_note?: string | null;
}

export interface QuoteHeader {
  quote_id: string | null; title: string; customer_id: string | null; contact_id: string | null;
  brand_id: string | null; model_id: string | null; generation_id: string | null; variant_id: string | null;
  model_year: string; registration_number: string; vin: string;
}

export interface QuoteMeta {
  price_display: "itemized" | "package"; discount_type: "none" | "percent" | "amount"; discount_value: string; package_price: string;
  valid_until: string; customer_message: string; internal_notes: string; payment_terms: string; delivery_terms: string; other_terms: string;
}

export interface ArticleHit {
  id: string; article_number: string; name: string; description: string | null; sale_price_ore: number; unit: string; vat_rate: number;
  est_install_minutes: number; image_url: string | null; is_universal: boolean; is_labor: boolean; category_id: string | null;
  article_costs: { purchase_price_ore: number } | null;
}

export const newKey = () => Math.random().toString(36).slice(2, 10);
