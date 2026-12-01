// Prisberäkning i ören. MÅSTE matcha SQL: private.line_total och private.recalc_quote_version.

export type ItemType = "article" | "labor" | "custom" | "text";

export interface PricedLine {
  item_type: ItemType;
  quantity: number;
  unit_price_ore: number;
  discount_percent?: number;
  vat_rate?: number;
  unit_cost_ore?: number | null;
  install_minutes?: number;
}

export type DiscountType = "none" | "percent" | "amount";

export interface QuoteTotalsInput {
  items: PricedLine[];
  discount_type?: DiscountType;
  /** procent eller kronor beroende på discount_type */
  discount_value?: number;
  package_price_ore?: number | null;
  default_vat_rate?: number;
}

export interface QuoteTotals {
  material_ore: number;
  labor_ore: number;
  subtotal_ore: number;
  discount_ore: number;
  net_ore: number;
  vat_ore: number;
  total_ore: number;
  cost_ore: number;
  material_cost_ore: number;
  labor_cost_ore: number;
  contribution_ore: number;
  margin_percent: number | null;
  markup_percent: number | null;
  labor_minutes: number;
}

/** Avrundning som Postgres round(numeric): halva bort från noll. */
export function roundOre(x: number): number {
  const r = Math.round(Math.abs(x) + Number.EPSILON * Math.abs(x));
  return x < 0 ? -r : r;
}

export function lineGross(qty: number, unit: number) {
  return roundOre((qty || 0) * (unit || 0));
}

export function lineTotal(line: Pick<PricedLine, "item_type" | "quantity" | "unit_price_ore" | "discount_percent">) {
  if (line.item_type === "text") return 0;
  const gross = lineGross(line.quantity, line.unit_price_ore);
  return gross - roundOre((gross * (line.discount_percent || 0)) / 100);
}

export function calcQuoteTotals(input: QuoteTotalsInput): QuoteTotals {
  let material = 0, labor = 0, vatBase = 0, minutes = 0, cost = 0, materialCost = 0, laborCost = 0;
  for (const it of input.items) {
    if (it.item_type === "text") continue;
    const lt = lineTotal(it);
    if (it.item_type === "labor") labor += lt; else material += lt;
    vatBase += (lt * (it.vat_rate ?? 25)) / 100;
    minutes += it.install_minutes || 0;
    const c = roundOre((it.quantity || 0) * (it.unit_cost_ore || 0));
    cost += c;
    if (it.item_type === "labor") laborCost += c; else materialCost += c;
  }
  const subtotal = material + labor;
  let net: number, discount: number;
  if (input.package_price_ore !== null && input.package_price_ore !== undefined) {
    net = input.package_price_ore;
    discount = subtotal - net;
  } else {
    const dv = input.discount_value || 0;
    discount =
      input.discount_type === "percent" ? roundOre((subtotal * Math.min(dv, 100)) / 100)
      : input.discount_type === "amount" ? Math.min(roundOre(dv * 100), subtotal)
      : 0;
    net = subtotal - discount;
  }
  const vat = subtotal > 0 ? roundOre((vatBase * net) / subtotal) : roundOre((net * (input.default_vat_rate ?? 25)) / 100);
  const contribution = net - cost;
  return {
    material_ore: material,
    labor_ore: labor,
    subtotal_ore: subtotal,
    discount_ore: discount,
    net_ore: net,
    vat_ore: vat,
    total_ore: net + vat,
    cost_ore: cost,
    material_cost_ore: materialCost,
    labor_cost_ore: laborCost,
    contribution_ore: contribution,
    margin_percent: net > 0 ? (contribution / net) * 100 : null,
    markup_percent: cost > 0 ? (contribution / cost) * 100 : null,
    labor_minutes: minutes,
  };
}

/** Täckningsbidrag, marginal och påslag för en artikel. */
export function articleProfit(sale_ore: number, cost_ore: number | null | undefined) {
  if (cost_ore === null || cost_ore === undefined) return null;
  const tb = sale_ore - cost_ore;
  return {
    contribution_ore: tb,
    margin_percent: sale_ore > 0 ? (tb / sale_ore) * 100 : null,
    markup_percent: cost_ore > 0 ? (tb / cost_ore) * 100 : null,
  };
}
