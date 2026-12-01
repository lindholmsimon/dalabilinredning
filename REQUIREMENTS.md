# REQUIREMENTS – Dalabilinredning offert- och fordonsplattform

Sammanfattning av kravspecifikationen (originalet levererades i chatt 2026-12-01). Används som checklista.
Status: ✅ klart · 🟡 delvis · ⬜ ej påbörjat · 🔮 framtida (ska ej implementeras i v1)

## Mål
- Vanlig offert skapas på < 60 s. Standardoffert förbereds för återförsäljare på < 15 s.
- Central kunskapsbank för fordonsbyggnationer.

## Moduler
| # | Modul | Kärnkrav |
|---|-------|----------|
| 1 | Navigation | Sidomeny: Dashboard, Skapa offert, Offerter, Standardofferter, Fordonsdatabas, Byggnationer, Artikelregister, Kunder & återförsäljare, Leverantörer, Inställningar |
| 2 | Dashboard | KPI: aktiva/accepterade offerter, totalt offertvärde, pågående/slutförda byggnationer, antal artiklar, aktiva standardofferter. Listor: senaste aktivitet, senaste byggnationer, vanligaste modeller, mest använda artiklar. Snabbknappar. |
| 3 | Fordonsdatabas | Märke → Modell → Generation → Årsmodell → Variant (+karosstyp). Admin CRUD + arkivering. Modellsida: bild, byggnationer, offerter, standardofferter, monterade artiklar (historik), vanligaste artiklar, monteringsbilder, anvisningar, anteckningar, monteringstider, kända problem & lösningar. Filter på generation/årsmodell. Ny offert från byggnation. |
| 4 | Artikelregister | Alla fält enligt spec (namn, nr, lev.nr, kategori/underkategori, leverantör, inköp/försäljning ex moms, moms, enhet, monteringstid, bild, beskrivning, interna anteckningar, länk, dokument, kompatibilitet, aktiv/arkiverad). Egna kategorier. Universell/modellspecifik. Kompatibilitet: bekräftad / ej kompatibel / okänd – historik ≠ bekräftad. Auto TB, marginal, påslag. Sök, filter, duplicering, import/export Excel+CSV med förhandsgranskning. |
| 5 | Offertverktyg | Flöde kund → fordon → artiklar → montering → justering → förhandsgranskning → spara/exportera/dela. Regnr/VIN valfria. Fordonskontext: tidigare byggnationer, monterade artiklar, modellspecifika artiklar, vanliga kombinationer, standardofferter, monteringstid. Tillfälliga artiklar/fritext, valfritt spara till register. Sammanställning: material, montering, inköp, försäljning, rabatt, TB, marginal, ex/ink moms. Visningsläge: artikelpriser eller paketpris. Interna data visas aldrig för kund. Tre kolumner på stor skärm. |
| 6 | Standardofferter | Låsta paket med version, status Utkast/Publicerad/Arkiverad. Publicering låser innehåll. Ändringar i artikelregistret påverkar ej publicerad version. Ny version utan att ändra tidigare. Flera mottagare, kundkopia, PDF, säker skrivskyddad länk, kopiera länk, mottagarhistorik per version, duplicera, arkivera. Mottagare utan konto, ser aldrig interna data. |
| 7 | Byggnationer | Skapas manuellt, från byggnation, från accepterad offert, från standardoffert. Fält enligt spec. Planerade + faktiskt monterade artiklar. Färdig ⇒ monterade artiklar blir sökbara i modellhistorik. Ny offert från byggnation med val historiska/aktuella priser. Historik oföränderlig mot registerändringar. Status Planerad/Pågående/Färdig/Arkiverad. |
| 8 | Kunder | Privat/företag/återförsäljare, orgnr, kontaktpersoner (flera), e-post, telefon, adress, standardrabatt, anteckningar. Kundsida: offerter (alla/aktiva/accepterade), byggnationer, delade standardofferter, kontakter, kundspecifika priser. |
| 9 | Leverantörer | Namn, kontakt, uppgifter, hemsida, kundnummer, anteckningar, kopplade artiklar. |
| 10 | Offertdokument | Logotyp, företags-/kunduppgifter, nummer, datum, giltighet, fordon + bild, produktbilder, beskrivningar, antal, priser, montering, summa, moms, villkor, kontakt. Konfigurerbart. PDF + responsiv webbvy från samma sparade version. |
| 11 | Offerthantering | Status Utkast/Skickad/Accepterad/Nekad/Utgången/Arkiverad. Automatisk unik numrering. Sök, filter, duplicera, arkivera. Skickad ⇒ oföränderlig ögonblicksbild, ändringar i ny version. Accepterad ⇒ byggnation. |
| 12 | Behörigheter | Roller Administratör, Säljare, Montör. Separat behörighet för inköpspriser/marginaler. Aktivitetslogg. Kontroll i server + databas (RLS). |
| 13 | Design | Modern SaaS, sidomeny, ikoner, responsiva tabeller, statusbadges, sök, filter, bilder, snabbkommandon (⌘K), ljust/mörkt läge, mobil. Allt på svenska, SEK, svenska datum/tal. |
| 14 | Teknik | Next.js App Router, TS, Tailwind, shadcn/ui-mönster, Lucide, Supabase (Postgres/Auth/Storage), PWA. Migrationer, index, RLS. Delningslänkar med hashade tokens, återkallningsbara. Ören som heltal. Ögonblicksbilder på rader. Arkivering i stället för radering. |
| 15 | Integrationer 🔮 | Fortnox, regnr-uppslag, leverantörsregister, prisuppdateringar, Outlook, AI-förslag, lager, tidrapport – endast förberedd arkitektur. |
| 16 | Testdata | ≥50 artiklar, 8 modeller, 10 byggnationer, 5 standardofferter, 5 återförsäljare, 10 offerter. Märkt `is_test_data`, raderbar via funktion. Kompatibilitet i testdata ej "bekräftad" som sanning. |

## Acceptanskriterier (måste verifieras)
1. Snabb offert med egna (tillfälliga) artiklar.
2. Välj fordonsmodell → se tidigare faktiskt monterad utrustning.
3. Tidigare byggnation → ny offert.
4. Publicerad standardoffert oförändrad när artikelpris ändras.
5. Samma standardoffert delas med flera återförsäljare.
6. Externa mottagare ser aldrig interna kalkyler.
7. Historiska byggnationer och skickade offerter behåller originalinformation.
