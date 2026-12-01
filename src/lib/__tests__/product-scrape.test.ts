import { describe, expect, it } from "vitest";
import { parseProductHtml, decodeEntities } from "../product-scrape";

describe("parseProductHtml", () => {
  it("läser JSON-LD Product (även i @graph)", () => {
    const html = `<html><head><title>Butik</title>
      <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":"Product","name":"LED-ramp 22&quot; 120 W","description":"<p>Kombinerad fjärr/bred.</p>","sku":"LR-22","brand":{"@type":"Brand","name":"Ljusmärket"},"image":["/img/ramp.jpg"],"offers":{"@type":"Offer","price":"2 790,00","priceCurrency":"SEK"}}]}</script>
      <meta property="og:title" content="Fel titel"></head></html>`;
    const p = parseProductHtml(html, "https://shop.example/produkt/1");
    expect(p.name).toBe('LED-ramp 22" 120 W');
    expect(p.description).toBe("Kombinerad fjärr/bred.");
    expect(p.image).toBe("https://shop.example/img/ramp.jpg");
    expect(p.sku).toBe("LR-22");
    expect(p.brand).toBe("Ljusmärket");
    expect(p.price).toBe(2790);
    expect(p.currency).toBe("SEK");
  });
  it("faller tillbaka på Open Graph och meta description", () => {
    const html = `<head><meta content="Extraljus 9&quot; rund" property="og:title"><meta name="description" content="Rund LED-lampa, E-m&auml;rkt."><meta property="og:image" content="//cdn.example/a.png"><meta property="product:price:amount" content="3290"></head>`;
    const p = parseProductHtml(html, "https://shop.example/x");
    expect(p.name).toBe('Extraljus 9" rund');
    expect(p.description).toBe("Rund LED-lampa, E-märkt.");
    expect(p.image).toBe("https://cdn.example/a.png");
    expect(p.price).toBe(3290);
  });
  it("tål trasig JSON-LD och tomma sidor", () => {
    const p = parseProductHtml(`<script type="application/ld+json">{trasig</script><title> Bara titel </title>`, "https://a.example");
    expect(p.name).toBe("Bara titel");
    expect(p.image).toBeNull();
    expect(decodeEntities("&#229;&#xE4;&ouml;")).toBe("åäö");
  });
  it("ignorerar javascript:-bildlänkar", () => {
    const p = parseProductHtml(`<meta property="og:image" content="javascript:alert(1)">`, "https://a.example");
    expect(p.image).toBeNull();
  });
});
