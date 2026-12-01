// E2E-acceptanstester för kravspecifikationens kritiska flöden.
// Kör mot en startad app: E2E_BASE_URL, E2E_ADMIN="epost:lösenord", E2E_MECHANIC="epost:lösenord"
// node e2e/acceptance.mjs   (kräver playwright installerat globalt eller i projektet)
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH || "/opt/node22/lib/node_modules/playwright"); }
const { chromium } = pw;

const BASE = process.env.E2E_BASE_URL || "http://localhost:3000";
const [ADMIN_EMAIL, ADMIN_PW] = (process.env.E2E_ADMIN || "").split(/:(.*)/s);
const [MECH_EMAIL, MECH_PW] = (process.env.E2E_MECHANIC || "").split(/:(.*)/s);
const SHOTS = process.env.E2E_SHOTS;
const results = [];
const ok = (name, detail = "") => { results.push(["✔", name, detail]); console.log("✔", name, detail); };
const bad = (name, e) => { results.push(["✘", name, String(e)]); console.log("✘", name, String(e).slice(0, 400)); };

async function login(page, email, pw) {
  await page.goto(BASE + "/login");
  await page.fill("#email", email);
  await page.fill("#password", pw);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 60000 }), page.click("button[type=submit]")]);
}
const shot = async (page, n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: false }); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await ctx.newPage();
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(e.message));
let shareToken = null;

try {
  await login(page, ADMIN_EMAIL, ADMIN_PW);
  ok("Inloggning som administratör");

  // 1. Snabb offert med egna artiklar (< 60 s)
  try {
    await page.goto(BASE + "/offerter/ny");
    await page.waitForSelector("text=1. Kund");
    const t0 = Date.now();
    await page.getByRole("button", { name: /Välj kund eller återförsäljare/ }).click();
    await page.keyboard.type("Bilhallen");
    await page.keyboard.press("Enter");
    await page.getByLabel("Fordonsmärke").selectOption({ label: "Volkswagen" });
    await page.getByLabel("Fordonsmodell").selectOption({ label: "Amarok" });
    await page.getByLabel("Generation").selectOption({ index: 1 });
    await page.waitForSelector("text=tidigare byggnationer", { timeout: 20000 });
    const search = page.getByPlaceholder(/Sök artikel/);
    await search.fill("9\" rund");
    await page.waitForSelector("li button:has-text('Extraljus LED 9')", { timeout: 15000 });
    await search.press("Enter");
    await page.locator("button:has(svg.lucide-hammer)").first().click();
    await page.getByRole("button", { name: /Tillfällig artikel/ }).click();
    await page.getByPlaceholder("Benämning").last().fill("Specialfäste svetsat E2E");
    await page.getByLabel("À-pris").last().fill("750");
    await page.getByRole("button", { name: /Spara utkast/ }).click();
    await page.waitForURL(/\/offerter\/[0-9a-f-]{36}$/, { timeout: 30000 });
    const secs = (Date.now() - t0) / 1000;
    await page.waitForSelector("text=Specialfäste svetsat E2E");
    if (!(await page.locator("article >> text=Montering").count())) throw new Error("monteringsrad saknas i dokumentet");
    await shot(page, "1-offert");
    if (secs > 60) throw new Error(`tog ${secs} s`);
    ok("Offert med egen tillfällig artikel skapad", `${secs.toFixed(1)} s (inkl. sidladdningar)`);

    // Skicka (lås) och skapa delningslänk
    await page.getByRole("button", { name: /Lås & markera skickad/ }).click();
    await page.waitForSelector("text=Skickad", { timeout: 20000 });
    ok("Offert låst som oföränderlig ögonblicksbild");
  } catch (e) { bad("Snabb offert", e); await shot(page, "1-fel"); }

  // 2. Fordonsmodell visar faktiskt monterad utrustning
  try {
    await page.goto(BASE + "/fordon");
    await page.getByRole("link", { name: /Volkswagen Amarok/ }).first().click();
    await page.waitForSelector("text=Faktiskt monterade artiklar");
    await page.waitForSelector("td >> text=Extraljus LED 9", { timeout: 15000 });
    const hasDeviation = await page.locator("td >> text=Blixtljus LED gult").count();
    await shot(page, "2-fordon");
    ok("Fordonsmodell visar faktiskt monterad utrustning", hasDeviation ? "inkl. avvikelse som monterades på plats" : "");
  } catch (e) { bad("Fordonshistorik", e); }

  // 3. Tidigare byggnation återanvänds som ny offert (historiska priser)
  try {
    await page.goto(BASE + "/byggnationer?status=completed&q=Amarok%20extraljus%20basic");
    await page.getByRole("link", { name: "Amarok extraljus basic" }).first().click();
    await page.waitForSelector("text=Faktiskt monterat");
    await page.getByRole("button", { name: "Ny offert" }).first().click();
    await page.getByText("Tidigare priser").click();
    await page.getByRole("button", { name: "Skapa offert" }).click();
    await page.waitForURL(/\/offerter\/.+\/redigera/, { timeout: 30000 });
    await page.waitForSelector("text=Extraljus LED 9");
    ok("Byggnation återanvänd som ny offert");
  } catch (e) { bad("Byggnation → offert", e); }

  // 4. Standardoffert förbereds för flera återförsäljare (< 15 s)
  try {
    await page.goto(BASE + "/standardofferter");
    await page.getByRole("link", { name: /Extraljuspaket Basic/ }).first().click();
    await page.waitForSelector("text=Förbered för återförsäljare");
    const t0 = Date.now();
    await page.getByRole("button", { name: /Välj mottagare/ }).click();
    const boxes = page.getByRole("dialog").getByRole("checkbox");
    await boxes.nth(0).click();
    await boxes.nth(1).click();
    await page.getByRole("button", { name: /Skapa 2 länkar/ }).click();
    await page.waitForSelector("text=Länkar skapade", { timeout: 20000 });
    const secs = (Date.now() - t0) / 1000;
    await page.getByRole("button", { name: "Kopiera" }).first().click();
    shareToken = (await page.evaluate(() => navigator.clipboard.readText())).split("/dela/")[1];
    await shot(page, "4-delning");
    if (secs > 15) throw new Error(`tog ${secs} s`);
    ok("Samma standardoffert delad med flera återförsäljare", `${secs.toFixed(1)} s`);
    await page.getByRole("button", { name: "Klar" }).click();
  } catch (e) { bad("Delning av standardoffert", e); await shot(page, "4-fel"); }

  // 5. Extern mottagare ser aldrig interna kalkyler
  try {
    if (!shareToken) throw new Error("ingen token");
    const anon = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p2 = await anon.newPage();
    const res = await p2.goto(`${BASE}/dela/${shareToken}`);
    if (res.status() !== 200) throw new Error("status " + res.status());
    await p2.waitForSelector("text=Att betala inkl. moms");
    const html = await p2.content();
    const forbidden = ["Inköp", "Täckningsbidrag", "Marginal", "Intern", "Ramavtal", "purchase", "unit_cost", "internal_notes", "Testdata"];
    const leaks = forbidden.filter((w) => html.includes(w));
    if (leaks.length) throw new Error("läcker: " + leaks.join(", "));
    const scroll = await p2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    if (SHOTS) await p2.screenshot({ path: `${SHOTS}/5-delad-mobil.png` });
    const pdf = await p2.request.get(`${BASE}/api/dela/${shareToken}/pdf`);
    if (pdf.headers()["content-type"] !== "application/pdf") throw new Error("PDF saknas");
    const bogus = await p2.goto(`${BASE}/dela/${"x".repeat(43)}`);
    if (!(await p2.content()).includes("inte längre giltig")) throw new Error("ogiltig token visade innehåll");
    const api = await p2.request.get(`${BASE}/offerter`);
    if (!api.url().includes("/login")) throw new Error("anonym kom åt /offerter");
    await anon.close();
    ok("Extern mottagare ser inga interna uppgifter", `${scroll ? "OBS horisontell scroll på mobil" : "mobilvy OK"}, PDF OK, ogiltig länk avvisas`);
    void bogus;
  } catch (e) { bad("Publik delningsvy", e); }

  // 6. Intern PDF
  try {
    await page.goto(BASE + "/offerter?status=alla");
    await page.locator("tbody a").first().click();
    const href = await page.getByRole("link", { name: "PDF" }).getAttribute("href");
    const r = await page.request.get(BASE + href);
    const buf = await r.body();
    if (r.status() !== 200 || buf.subarray(0, 4).toString() !== "%PDF") throw new Error("ingen PDF");
    ok("PDF genereras från sparad version", `${Math.round(buf.length / 1024)} kB`);
  } catch (e) { bad("Intern PDF", e); }

  // 7. Alla huvudsidor laddar utan fel
  for (const path of ["/", "/offerter", "/standardofferter", "/fordon", "/byggnationer", "/artiklar", "/kunder", "/leverantorer", "/installningar", "/byggnationer/ny", "/standardofferter/ny", "/artiklar/import"]) {
    try {
      const r = await page.goto(BASE + path);
      if (!r || r.status() >= 400) throw new Error("status " + r?.status());
      if (await page.locator("text=/Application error|Unhandled Runtime Error/").count()) throw new Error("runtime-fel");
      ok("Sidan laddar: " + path);
    } catch (e) { bad("Sida " + path, e); }
  }
  // 7a. Skapa artikel (server action)
  try {
    await page.goto(BASE + "/artiklar/ny");
    const num = "E2E-" + Date.now().toString(36).toUpperCase();
    await page.locator("input[required]").first().fill("E2E-testartikel");
    await page.locator("input.font-mono").first().fill(num);
    await page.getByPlaceholder("0,00").nth(1).fill("1234,50");
    await page.getByRole("button", { name: /Skapa artikel/ }).click();
    await page.waitForURL(/\/artiklar\/[0-9a-f-]{36}$/, { timeout: 30000 });
    if (await page.locator("text=/Application error/").count()) throw new Error("artikelsidan kraschade");
    ok("Artikel skapad och öppnad", num);
  } catch (e) { bad("Skapa artikel", e); }

  // 7b. Detaljsidor från varje lista (fångar fel som listorna inte visar)
  try {
    const visited = await crawlDetails(page, ["/artiklar", "/kunder", "/leverantorer", "/fordon", "/byggnationer?status=alla", "/offerter?status=alla", "/standardofferter"]);
    ok("Detaljsidor (admin) utan fel", `${visited} sidor`);
  } catch (e) { bad("Detaljsidor (admin)", e); }
} finally {
  await ctx.close();
}

async function crawlDetails(pg, lists, perList = 4) {
  let n = 0;
  for (const list of lists) {
    await pg.goto(BASE + list);
    const base = list.split("?")[0];
    const hrefs = [...new Set(await pg.locator(`main a[href^="${base}/"]`).evaluateAll((els) => els.map((e) => e.getAttribute("href"))))]
      .filter((h) => /\/[0-9a-f-]{36}(\?.*)?$/.test(h)).slice(0, perList);
    for (const h of hrefs) {
      const r = await pg.goto(BASE + h);
      if (!r || r.status() >= 400 || (await pg.locator("text=/Application error|server-side exception/").count())) throw new Error(`fel på ${h} (status ${r?.status()})`);
      n++;
      if (list === "/offerter?status=alla" && n % 2 === 0) {
        const e = await pg.locator('a[href$="/redigera"]').first();
        if (await e.count()) { const rr = await pg.goto(BASE + (await e.getAttribute("href"))); if (rr.status() >= 400 || (await pg.locator("text=/Application error/").count())) throw new Error("fel på redigera"); n++; }
      }
    }
  }
  return n;
}

// 7c. Säljare: detaljsidor
if (process.env.E2E_SELLER) {
  const [se, sp] = process.env.E2E_SELLER.split(/:(.*)/s);
  const sctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const spg = await sctx.newPage();
  try { await login(spg, se, sp); const n = await crawlDetails(spg, ["/artiklar", "/kunder", "/byggnationer?status=alla", "/offerter?status=alla", "/standardofferter"], 2); ok("Detaljsidor (säljare) utan fel", `${n} sidor`); }
  catch (e) { bad("Detaljsidor (säljare)", e); }
  await sctx.close();
}

// 8. Montör: begränsad åtkomst
if (MECH_EMAIL) {
  const mctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const mp = await mctx.newPage();
  try {
    await login(mp, MECH_EMAIL, MECH_PW);
    await mp.goto(BASE + "/offerter");
    if (!mp.url().includes("saknar=")) throw new Error("montör kom åt offerter");
    await mp.goto(BASE + "/byggnationer?mina=1");
    await mp.waitForSelector("text=Hilux ramp och extraljus");
    const r = await mp.request.get(BASE + "/api/artiklar/export?format=csv");
    const csv = await r.text();
    if (csv.includes("Inköpspris")) throw new Error("montör fick inköpspriser i export");
    const n = await crawlDetails(mp, ["/byggnationer?status=alla", "/artiklar", "/fordon"], 3);
    ok("Montör ser tilldelade byggnationer men inga offerter eller inköpspriser", `${n} detaljsidor utan fel`);
  } catch (e) { bad("Montörsbehörighet", e); }
  await mctx.close();
}

await browser.close();
if (pageErrors.length) console.log("Sidfel i webbläsaren:", [...new Set(pageErrors)].slice(0, 5));
const failed = results.filter((r) => r[0] === "✘").length;
console.log(`\n${results.length - failed}/${results.length} godkända`);
process.exit(failed ? 1 : 0);
