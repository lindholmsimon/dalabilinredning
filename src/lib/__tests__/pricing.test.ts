import { describe, expect, it } from "vitest";
import { calcQuoteTotals, lineTotal, roundOre, articleProfit } from "../pricing";
import { parseSEKToOre, formatSEK, oreToInput } from "../format";

describe("pricing", () => {
  it("matchar SQL-testet i test_acceptance.sql", () => {
    const t = calcQuoteTotals({
      items: [
        { item_type: "article", quantity: 1, unit_price_ore: 329000, vat_rate: 25, unit_cost_ore: 189000 },
        { item_type: "custom", quantity: 2, unit_price_ore: 50050, vat_rate: 25, unit_cost_ore: 20000 },
        { item_type: "labor", quantity: 1.5, unit_price_ore: 85000, vat_rate: 25, unit_cost_ore: 45000 },
        { item_type: "text", quantity: 0, unit_price_ore: 0 },
      ],
    });
    expect(t.subtotal_ore).toBe(556600);
    expect(t.vat_ore).toBe(139150);
    expect(t.total_ore).toBe(695750);
    expect(t.material_ore).toBe(429100);
    expect(t.labor_ore).toBe(127500);
    expect(t.cost_ore).toBe(189000 + 40000 + 67500);
  });
  it("radrabatt avrundas som Postgres", () => {
    expect(lineTotal({ item_type: "article", quantity: 3, unit_price_ore: 3333, discount_percent: 7.5 })).toBe(9999 - 750);
    expect(roundOre(2.5)).toBe(3);
    expect(roundOre(-2.5)).toBe(-3);
  });
  it("procentrabatt och belopp", () => {
    const items = [{ item_type: "article" as const, quantity: 1, unit_price_ore: 100000, vat_rate: 25 }];
    expect(calcQuoteTotals({ items, discount_type: "percent", discount_value: 8 }).net_ore).toBe(92000);
    expect(calcQuoteTotals({ items, discount_type: "amount", discount_value: 150 }).net_ore).toBe(85000);
    expect(calcQuoteTotals({ items, discount_type: "amount", discount_value: 5000 }).net_ore).toBe(0);
  });
  it("paketpris styr netto och moms proportioneras", () => {
    const t = calcQuoteTotals({
      items: [{ item_type: "article", quantity: 1, unit_price_ore: 600000, vat_rate: 25, unit_cost_ore: 300000 }],
      package_price_ore: 549000,
    });
    expect(t.net_ore).toBe(549000);
    expect(t.discount_ore).toBe(51000);
    expect(t.vat_ore).toBe(137250);
    expect(t.contribution_ore).toBe(249000);
    expect(t.margin_percent).toBeCloseTo(45.355, 2);
  });
  it("artikelns TB, marginal och påslag", () => {
    const p = articleProfit(329000, 189000)!;
    expect(p.contribution_ore).toBe(140000);
    expect(p.margin_percent).toBeCloseTo(42.55, 1);
    expect(p.markup_percent).toBeCloseTo(74.07, 1);
    expect(articleProfit(1000, null)).toBeNull();
  });
});

describe("format", () => {
  it("tolkar svensk inmatning", () => {
    expect(parseSEKToOre("1 234,50")).toBe(123450);
    expect(parseSEKToOre("3290")).toBe(329000);
    expect(parseSEKToOre("abc")).toBeNull();
    expect(oreToInput(329050)).toBe("3290,50");
  });
  it("formaterar kronor", () => {
    expect(formatSEK(329000).replace(/\s/g, " ")).toBe("3 290,00 kr");
  });
});
