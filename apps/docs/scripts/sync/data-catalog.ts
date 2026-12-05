import type { SyncBundle } from "../sync-types.ts"
import { fm, type Locale } from "./constants.ts"
import { cell, scrubPublicResearchText } from "./sanitize.ts"

interface CatalogSourceRow {
  readonly name: string
  readonly data: string
}

function buildTierSources(
  tierId: string,
  baseSources: readonly CatalogSourceRow[],
  lang: Locale
): CatalogSourceRow[] {
  const isEn = lang === "en"
  const sources: CatalogSourceRow[] =
    tierId === "TIER_0"
      ? baseSources
          .filter(
            (s) =>
              !/ECB,\s*Bank of England|US Treasury FiscalData,\s*CFTC Socrata/i.test(s.name)
          )
          .map((s) => ({ ...s }))
      : baseSources.map((s) => ({ ...s }))

  if (tierId === "TIER_0") {
    const pushIfMissing = (pattern: RegExp, row: CatalogSourceRow) => {
      if (!sources.some((s) => pattern.test(s.name))) {
        sources.push(row)
      }
    }

    pushIfMissing(/\bOFR\b|Office of Financial Research/i, {
      name: "Office of Financial Research (OFR · US Treasury)",
      data: isEn
        ? "Short-Term Funding Monitor Repo Trio (Cleared Bilateral DVP, GCF & Tri-Party rates/volumes), US Money Market Fund Monitor (MMF AUM & FICC sponsored repo), and 5-category additive Financial Stress Index (FSI)"
        : "Short-Term Funding Monitor Trio Repo (suku bunga/volume DVP Bilateral, GCF & Tri-Party), US Money Market Fund Monitor (AUM MMF & repo tersponsor FICC), serta Financial Stress Index (FSI) 5 kategori aditif",
    })

    pushIfMissing(/US Treasury TIC|FiscalData/i, {
      name: "US Treasury FiscalData, TIC & OFAC",
      data: isEn
        ? "TGA Daily, Treasury Auctions (1979+), Monthly Treasury Statement (MTS) Fiscal Balance, 10Y/30Y Auction Investor Class Allotments, Monthly US Treasury TIC Foreign Official vs Private UST Holdings & Net Capital Flows (Total, Japan, China), and OFAC SDN Sanctioned Shadow Fleet Vessels & Tanker Gross Tonnage"
        : "TGA Harian, Lelang Treasury (1979+), Neraca Fiskal Monthly Treasury Statement (MTS), Alokasi Kelas Investor Lelang 10Y/30Y, Kepemilikan & Arus Modal Bersih UST Asing Resmi vs Swasta US Treasury TIC Bulanan (Total, Jepang, Tiongkok), serta Kapal & Tonase Tanker Armada Bayangan Sanksi OFAC SDN",
    })

    pushIfMissing(/CFTC Socrata|FINRA/i, {
      name: "CFTC Socrata & Swaps Report, FINRA, SEC EDGAR, SAFE (PBoC)",
      data: isEn
        ? "30 CFTC COT Contracts (TFF & Disaggregated), CFTC Weekly Corporate CDS Gross/Net Notional (HY & IG), Reg SHO Dark-Pool Short Volume, SEC Form 4 Insiders, and Official China Gold Reserves"
        : "30 Kontrak CFTC COT (TFF & Disaggregated), Agregat Notional Bruto/Bersih CDS Korporasi Mingguan CFTC (HY & IG), Volume Short Dark-Pool Reg SHO, Transaksi Insider SEC Form 4, dan Cadangan Emas Resmi Tiongkok",
    })

    pushIfMissing(/ECB Data Portal/i, {
      name: "ECB Data Portal (European Central Bank)",
      data: isEn
        ? "Full Eurosystem Excess Liquidity, AAA & Sovereign Yield Curves (Bund, BTP), Monetary Aggregate M3 YoY, Headline & Core HICP YoY, and €STR"
        : "Likuiditas Berlebih Eurosystem penuh, Kurva Yield AAA & Sovereign (Bund, BTP), Agregat Moneter M3 YoY, HICP Utama & Inti YoY, serta €STR",
    })

    pushIfMissing(/BoE IADB|Japan MoF/i, {
      name: "BoE IADB, JSDA & Japan MoF / Bank of Japan",
      data: isEn
        ? "UK SONIA, BoE SONIA OIS Spot Curve (1M–2Y continuous compounding) & Gilt 2Y/5Y/10Y/20Y Curves; JSDA Tokyo GC Repo Rate (TRR ON–1Y); MoF JGB 1Y/2Y/5Y/10Y/20Y/30Y Curves, Japan MoF Weekly Cross-Border Securities Flows (Outward & Inward Bonds/Equities), BoJ Call Rate & Monetary Base YoY"
        : "SONIA, Kurva Spot BoE SONIA OIS (1B–2T majemuk kontinu) & Kurva Gilt 2Y/5Y/10Y/20Y Inggris; JSDA Tokyo GC Repo Rate (TRR ON–1T); Kurva JGB 1Y/2Y/5Y/10Y/20Y/30Y, Arus Sekuritas Lintas Batas Mingguan MoF Jepang (Obligasi & Ekuitas Outward/Inward), Suku Bunga Call & Basis Moneter BoJ YoY",
    })

    pushIfMissing(/BIS SDMX v2/i, {
      name: "BIS SDMX v2 (Bank for International Settlements)",
      data: isEn
        ? "Global Liquidity Indicators (GLI USD/EUR/JPY), Real Effective Exchange Rates (REER US/EU/JP/CN), Credit-to-GDP Gaps, Debt Service Ratios (DSR), Policy Rates (RBA, BoC, SNB, PBoC), and Real Residential Property Prices"
        : "Global Liquidity Indicators (GLI USD/EUR/JPY), Real Effective Exchange Rates (REER US/EU/JP/CN), Credit-to-GDP Gaps, Debt Service Ratios (DSR), Suku Bunga Kebijakan (RBA, BoC, SNB, PBoC), dan Harga Properti Riil",
    })

    pushIfMissing(/IMF SDMX 3\.0/i, {
      name: "IMF SDMX 3.0 (International Monetary Fund)",
      data: isEn
        ? "Quarterly COFER Global FX Reserve Shares (USD, EUR, JPY, GBP, CNY) and Monthly IRFCL Official Central Bank Gold Reserves (Metric Tonnes)"
        : "Porsi Cadangan Devisa Global COFER Kuartalan (USD, EUR, JPY, GBP, CNY) dan Cadangan Emas Fisik Bank Sentral Resmi IRFCL Bulanan (Metrik Ton)",
    })

    pushIfMissing(/\bEIA\b/i, {
      name: "US Energy Information Administration (EIA API v2)",
      data: isEn
        ? "6 live weekly petroleum & natural gas series (Commercial Crude, Cushing, Strategic Petroleum Reserve SPR WCSSTUS1, Gasoline, Distillates & Working Natural Gas Storage) with 5-year seasonal percentile bands"
        : "6 seri aktif mingguan minyak bumi & gas alam (Minyak Mentah Komersial, Cushing, Cadangan Minyak Strategis SPR WCSSTUS1, Bensin, Distilat & Penyimpanan Gas Alam) beserta pita persentil musiman 5 tahun",
    })
  }

  if (tierId === "TIER_2") {
    const pushIfMissing = (pattern: RegExp, row: CatalogSourceRow) => {
      if (!sources.some((s) => pattern.test(s.name))) {
        sources.push(row)
      }
    }

    pushIfMissing(/Deribit Public v2/i, {
      name: "Deribit Public v2",
      data: isEn
        ? "BTC & ETH Options Surface: 30D DVOL, 25-Delta Risk-Reversal Skew (7D/30D/90D), Term Slopes (30D−7D, 90D−30D), Open Interest Max Pain & Linear 30D Volatility Risk Premium (VRP)"
        : "Permukaan Opsi BTC & ETH: DVOL 30H, Skew Risk-Reversal 25-Delta (7H/30H/90H), Kemiringan Tenor (30H−7H, 90H−30H), Max Pain Open Interest & Volatility Risk Premium (VRP) Linier 30H",
    })

    pushIfMissing(/Coin Metrics Community v4/i, {
      name: "Coin Metrics Community v4",
      data: isEn
        ? "BTC & ETH On-Chain Valuation & Network Flows: MVRV Ratio (365D Rolling Z-Score & Percentile), Active Addresses & Exchange Netflows"
        : "Valuasi & Arus Jaringan On-Chain BTC & ETH: Rasio MVRV (Z-Score & Persentil Bergulir 365H), Alamat Aktif & Arus Bersih Bursa",
    })

    pushIfMissing(/COMEX Daily Stocks/i, {
      name: "COMEX Daily Stocks (CME Group)",
      data: isEn
        ? "Daily Registered vs Eligible Physical Warehouse Stocks & Daily Net Changes for Gold, Silver, and Copper"
        : "Stok Gudang Fisik Harian Registered vs Eligible serta Perubahan Bersih Harian untuk Emas, Perak, dan Tembaga",
    })

    pushIfMissing(/\bOKX\b/i, {
      name: "OKX Public Derivatives Feed",
      data: isEn
        ? "BTC & ETH Perpetual Funding Rates, Open Interest, Mark-Index Basis, Order-Book Imbalance & Public Liquidations"
        : "Funding Rate Perpetual BTC & ETH, Open Interest, Basis Mark-Index, Ketidakseimbangan Order-Book & Likuidasi Publik",
    })

    pushIfMissing(/\bGDELT\b/i, {
      name: "GDELT 2.0 Global Event & Knowledge Graph",
      data: isEn
        ? "15-Minute Global Geopolitical Events, Mentions & Media Tone Telemetry (Degradable Narrative Context)"
        : "Telemetri Peristiwa Geopolitik Global 15-Menit, Frekuensi Sebutan & Nada Media (Konteks Naratif Degradable)",
    })
  }

  return sources
}

function buildInstitutionalExpansionBlock(lang: Locale): string {
  const isEn = lang === "en"
  if (isEn) {
    return [
      "## Institutional Global Macro, Capital-Flow & Derivatives Expansion (600+ Series · 20 Raw Domains · 23+ Providers)",
      "",
      "The institutional data architecture spans **690+ active series** across **20 queryable raw institutional domains** and **23+ free official central banks, statistical agencies, and institutional market feeds**, extending coverage across four dedicated desks:",
      "",
      "| Institutional Desk | Analytical Coverage & Canonical Mirrored Series | Primary Official / Institutional Providers |",
      "|---|---|---|",
      "| **1. Treasury Plumbing, Vol & Fiscal Supply** | CBOE `VVIX`, `COR1M`, `COR3M`, `RVX`, `VIX1D`; OFR STFM Repo Trio (`DVP`, `GCF`, `Tri-Party`), `MMF` & `FSI` 5 additive categories; NY Fed Primary Dealer mirrored series (`PD:UST_TOTAL_M`, `PD:UST_COUPONS_M`, `PD:FAILS_DELIVER_M`); US Treasury FiscalData `MTS` & 10Y/30Y auction allotments; Cleveland Fed inflation nowcast (`CLEVE:NOWCAST`); FRED 30Y credit (`DBAA−DAAA`) & bank credit (`BUSLOANS`, `CREACBW027SBOG`) | CBOE, OFR, NY Fed, US Treasury FiscalData, Cleveland Fed, FRED |",
      "| **2. Global Dollar & Sovereign Capital Flows** | ECB Data Portal (Excess Liquidity, `Bund`/`BTP` curves, `M3 YoY`, `HICP`); BoE SONIA OIS Spot Curve (`GLOBAL:OIS_1M_UK`..`2Y_UK`, continuous compounding) & UK Gilts; JSDA Tokyo GC Repo (`GLOBAL:JSDA_TRR_ON_JP`..`1Y_JP`) & MoF 1Y–30Y JGBs; Japan MoF Weekly Flows & BoJ Monetary Base; BIS SDMX v2 (`GLI`, `REER`, Credit Gaps, `DSR`); US Treasury `TIC` Official vs Private flows; IMF `COFER` & `IRFCL` gold reserves (same-month MTM basis including `RBI_90PCT` & `HIST_COST`); Mirrored `XCCY:*` 3M/1Y CIP basis | BIS SDMX v2, ECB, BoE IADB, JSDA, Japan MoF / BoJ, US Treasury TIC, IMF SDMX 3.0 |",
      "| **3. Crypto Institutional (Deribit, Stablecoins & On-Chain)** | Mirrored `DERIBIT:*` BTC/ETH `DVOL`, 25-delta skew (`7D`/`30D`/`90D`), term slopes, OI Max Pain & 30D VRP; Mirrored `STABLE:*` separating fiat dry powder (`STABLE:FIAT_USD_B` = `USDT+USDC`) from synthetic yield (`STABLE:USDE_SHARE_PCT`) & per-coin peg bps; Mirrored `ONCHAIN:*` Coin Metrics `MVRV` 365D Z-score, Active Addresses & Exchange Netflows | Deribit Public v2, DeFiLlama, Coin Metrics Community v4, OKX |",
      "| **4. Physical Commodities, Positioning & Derivatives** | Mirrored `COT:*` across **30 active CFTC COT contracts** (`Z3Y`, `NET`, `PCT_OI`); Mirrored `CME:*` options Risk-Neutral Skewness (`RNSK`), 25-delta skew, ATM IV & `20D`/`60D` Futures Basis-Momentum; Mirrored `COMEX:*` Registered vs Eligible warehouse ratios (`GC`, `SI`, `HG`); Mirrored `EIA:*` weekly petroleum (converted `M bbl`, including SPR `WCSSTUS1`) & natural gas storage with 5Y seasonal bands | CFTC Socrata, CME Group, COMEX Daily Stocks, EIA API v2 |",
    ].join("\n")
  }

  return [
    "## Perluasan Makro Global, Arus Modal & Derivatif Institusional (600+ Seri · 20 Domain Mentah · 23+ Penyedia)",
    "",
    "Arsitektur data institusional mencakup **690+ seri aktif** lintas **20 domain mentah institusional** dan **23+ bank sentral resmi gratis, badan statistik, serta umpan pasar institusional**, yang dipetakan ke empat meja riset khusus:",
    "",
    "| Meja Institusi | Cakupan Analitik & Seri Kanonik Tercermin | Penyedia Resmi / Institusional Utama |",
    "|---|---|---|",
    "| **1. Treasury Plumbing, Volatilitas & Fiskal** | CBOE `VVIX`, `COR1M`, `COR3M`, `RVX`, `VIX1D`; Trio Repo OFR STFM (`DVP`, `GCF`, `Tri-Party`), `MMF` & `FSI` 5 kategori aditif; seri Primary Dealer NY Fed (`PD:UST_TOTAL_M`, `PD:UST_COUPONS_M`, `PD:FAILS_DELIVER_M`); FiscalData `MTS` & alokasi lelang 10Y/30Y; nowcast inflasi Cleveland Fed (`CLEVE:NOWCAST`); kredit 30Y FRED (`DBAA−DAAA`) & kredit perbankan (`BUSLOANS`, `CREACBW027SBOG`) | CBOE, OFR, NY Fed, US Treasury FiscalData, Cleveland Fed, FRED |",
    "| **2. Dolar Global & Arus Modal Kedaulatan** | ECB Data Portal (Likuiditas Berlebih, kurva `Bund`/`BTP`, `M3 YoY`, `HICP`); Kurva Spot BoE SONIA OIS (`GLOBAL:OIS_1M_UK`..`2Y_UK`, majemuk kontinu) & Gilt Inggris; JSDA Tokyo GC Repo (`GLOBAL:JSDA_TRR_ON_JP`..`1Y_JP`) & JGB MoF 1Y–30Y; Arus Mingguan MoF Jepang & Basis Moneter BoJ; BIS SDMX v2 (`GLI`, `REER`, Credit Gap, `DSR`); arus UST Asing Resmi vs Swasta `TIC`; IMF `COFER` & emas `IRFCL` (basis MTM bulan-sama termasuk `RBI_90PCT` & `HIST_COST`); basis CIP `XCCY:*` 3B/1T | BIS SDMX v2, ECB, BoE IADB, JSDA, Japan MoF / BoJ, US Treasury TIC, IMF SDMX 3.0 |",
    "| **3. Kripto Institusional (Deribit, Stablecoin & On-Chain)** | Seri `DERIBIT:*` BTC/ETH `DVOL`, skew 25-delta (`7H`/`30H`/`90H`), kemiringan tenor, Max Pain OI & VRP 30H; Seri `STABLE:*` yang memisahkan dry powder fiat (`STABLE:FIAT_USD_B` = `USDT+USDC`) dari stablecoin sintetis (`STABLE:USDE_SHARE_PCT`) & deviasi peg bps; Seri `ONCHAIN:*` Coin Metrics `MVRV` Z-score 365H, Alamat Aktif & Arus Bersih Bursa | Deribit Public v2, DeFiLlama, Coin Metrics Community v4, OKX |",
    "| **4. Komoditas Fisik, Positioning & Derivatif** | Seri `COT:*` lintas **30 kontrak CFTC COT aktif** (`Z3Y`, `NET`, `PCT_OI`); Seri `CME:*` Risk-Neutral Skewness (`RNSK`), skew 25-delta, ATM IV & Basis-Momentum Futures `20H`/`60H`; Seri `COMEX:*` rasio stok gudang Registered vs Eligible (`GC`, `SI`, `HG`); Seri `EIA:*` mingguan minyak bumi (satuan `M bbl`, termasuk SPR `WCSSTUS1`) & gas alam dengan pita musiman 5T | CFTC Socrata, CME Group, COMEX Daily Stocks, EIA API v2 |",
  ].join("\n")
}

function buildCorporateCreditBlock(lang: Locale): string {
  const isEn = lang === "en"
  if (isEn) {
    return [
      "## Structured Sovereign, Credit, Corporate & Flow Datasets (11 Datasets)",
      "",
      "Complementary structured analytical datasets covering sovereign fixed income, corporate solvency, equity breadth, ETF concentration, and sanctions telemetry:",
      "",
      "| # | Analytical Dataset | Coverage & Key Series | Primary Source |",
      "|---:|---|---|---|",
      "| 1 | **G10 Sovereign Yield Curves & Carry Spreads** | 2Y & 10Y yields across DE, JP, UK, AU, CA, CH, IT, FR (`EODHD:GBOND_DE10Y`, `GBOND_JP10Y`, `GBOND_UK10Y`, `GBOND_AU10Y`, `GBOND_AU2Y`, `GBOND_CA10Y`, `GBOND_CA2Y`, `GBOND_CH10Y`, `GBOND_IT10Y`, `GBOND_FR10Y`) + BTP−Bund, OAT−Bund, US−AU 2Y, US−CA 2Y spreads | EODHD / Official Curves |",
      "| 2 | **BIS Real Residential Property Prices YoY** | Real housing price growth across major economies (`EODHD:RE_REAL_YOY_US`, `DE`, `UK`, `JP`, `AU`, `CA`, `FR`, `IT`, `CH`, `CN`) | BIS / EODHD |",
      "| 3 | **US Treasury HQM Corporate Bond Curve (1984+)** | 40-year AAA–A corporate par curve (`EODHD:HQM_PAR_2Y`, `HQM_PAR_10Y`, `HQM_PAR_20Y`, `HQM_PAR_30Y`) & 10Y spread vs DGS10 | US Treasury / EODHD |",
      "| 4 | **CFTC Swaps Report Corporate CDS Aggregates** | Weekly HY & IG gross/net notional ($B) and top referenced credit entities | CFTC Swaps Report |",
      "| 5 | **US Retail Liquidity Plumbing & Output Gap** | Retail Money Market Funds (`FMP:RETAIL_MONEY_FUNDS`), Commercial Bank CC APR (`FMP:CC_APR_BANKS`), Nominal vs Potential GDP (`FMP:NOMINAL_GDP`, `FMP:NOMINAL_POTENTIAL_GDP`) | FMP / Fed / CBO |",
      "| 6 | **11-Sector GICS Rotation & Valuation** | Daily 1D/5D/20D returns, P/E multiples, industry breadth, Cyclical-vs-Defensive 20D z-score, Tech-vs-Value P/E spread, SPX ERP vs DFII10 | FMP |",
      "| 7 | **Corporate Solvency, Buybacks & AI CapEx** | Non-financial Altman Z-Score distress share, S&P 500 TTM buybacks, Hyperscaler AI CapEx TTM & YoY growth | FMP |",
      "| 8 | **EPS Revision Diffusion & Geographic Revenue** | Analyst upward/downward EPS revision diffusion and S&P 500 Greater China / foreign revenue exposure | FMP |",
      "| 9 | **Bellwether Earnings-Call Transcripts NLP** | Quarterly management tone score, hawkish/dovish balance, and theme frequencies (tariffs, AI CapEx, margins, recession, pricing power) | FMP |",
      "| 10 | **Extended Equity Breadth (SPX vs NDX100 & Bulk)** | S&P 500 vs Nasdaq-100 `% >50/200 DMA`, 52W Highs/Lows, Top-10 market-cap share, and consolidated US exchange bulk breadth | FMP |",
      "| 11 | **30-ETF Flow Tracker, Form 13F Crowding & OFAC Shadow Fleet** | Cross-asset 30-ETF AUM & 1D/5D flows, SPY/QQQ Top-10 concentration, 14-day SLV shadow calibration, SEC Form 13F ETF Put/Call crowding, OFAC SDN sanctioned tankers & gross tonnage, EODHD quota & exchange hours | FMP / SEC / OFAC / EODHD |",
    ].join("\n")
  }

  return [
    "## Dataset Terstruktur Sovereign, Kredit, Korporasi & Arus Dana (11 Dataset)",
    "",
    "Dataset analitik terstruktur pelengkap lintas obligasi pemerintah G10, solvabilitas korporasi, breadth ekuitas, konsentrasi ETF, dan telemetri sanksi:",
    "",
    "| # | Dataset Analitik | Cakupan & Seri Utama | Sumber Utama |",
    "|---:|---|---|---|",
    "| 1 | **Kurva Yield Sovereign G10 & Spread Carry** | Yield 2Y & 10Y untuk DE, JP, UK, AU, CA, CH, IT, FR (`EODHD:GBOND_DE10Y`, `GBOND_JP10Y`, `GBOND_UK10Y`, `GBOND_AU10Y`, `GBOND_AU2Y`, `GBOND_CA10Y`, `GBOND_CA2Y`, `GBOND_CH10Y`, `GBOND_IT10Y`, `GBOND_FR10Y`) + spread BTP−Bund, OAT−Bund, US−AU 2Y, US−CA 2Y | EODHD / Kurva Resmi |",
    "| 2 | **Harga Properti Riil BIS YoY** | Pertumbuhan harga properti riil lintas ekonomi utama (`EODHD:RE_REAL_YOY_US`, `DE`, `UK`, `JP`, `AU`, `CA`, `FR`, `IT`, `CH`, `CN`) | BIS / EODHD |",
    "| 3 | **Kurva Obligasi Korporasi HQM US Treasury (1984+)** | Kurva par korporasi AAA–A 40 tahun (`EODHD:HQM_PAR_2Y`, `HQM_PAR_10Y`, `HQM_PAR_20Y`, `HQM_PAR_30Y`) & spread 10Y terhadap DGS10 | US Treasury / EODHD |",
    "| 4 | **Agregat CDS Korporasi CFTC Swaps Report** | Notional bruto & bersih mingguan HY & IG ($B) serta entitas acuan kredit terbesar | CFTC Swaps Report |",
    "| 5 | **Pipa Likuiditas Ritel AS & Output Gap PDB** | Retail Money Market Funds (`FMP:RETAIL_MONEY_FUNDS`), Bunga Kartu Kredit Bank (`FMP:CC_APR_BANKS`), PDB Nominal vs Potensial (`FMP:NOMINAL_GDP`, `FMP:NOMINAL_POTENTIAL_GDP`) | FMP / Fed / CBO |",
    "| 6 | **Rotasi 11 Sektor GICS & Valuasi P/E** | Kinerja 1D/5D/20D, rasio P/E, breadth industri, z-score Siklikal vs Defensif 20D, selisih P/E Tech vs Value, SPX ERP vs DFII10 | FMP |",
    "| 7 | **Solvabilitas Korporasi, Buyback & AI CapEx** | Porsi stres non-keuangan Altman Z-Score, buyback TTM S&P 500, belanja modal AI hyperscaler TTM & YoY | FMP |",
    "| 8 | **Difusi Revisi EPS & Eksposur Pendapatan Geografis** | Difusi revisi EPS naik/turun analis dan eksposur pendapatan Tiongkok Raya / luar negeri emiten S&P 500 | FMP |",
    "| 9 | **NLP Transkrip Earnings Bellwether** | Skor nada manajemen kuartalan, rasio hawkish/dovish, dan frekuensi tema makro (tarif, AI CapEx, margin, resesi, pricing power) | FMP |",
    "| 10 | **Breadth Ekuitas Diperluas (SPX vs NDX100 & Bursa AS)** | `% >50/200 DMA` S&P 500 vs Nasdaq-100, 52W Highs/Lows, porsi kapitalisasi Top-10, dan agregat breadth bursa AS | FMP |",
    "| 11 | **Pelacak 30 ETF, Form 13F Crowding & Armada Sanksi OFAC** | AUM & arus 1D/5D 30 ETF lintas aset, konsentrasi Top-10 SPY/QQQ, kalibrasi bayangan SLV 14-hari, kepadatan Put/Call SEC Form 13F, kapal tanker sanksi OFAC SDN, kuota EODHD & jam bursa | FMP / SEC / OFAC / EODHD |",
  ].join("\n")
}

export function buildDataCatalogPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Tier 0–2 Source Hierarchy & Release Lags" : "Hierarki Sumber Tier 0–2 & Jeda Publikasi",
    description: isEn
      ? "Primary official Tier-0 agencies across 23+ providers, Tier-1 cross-validation feeds, Tier-2 secondary market telemetry, 600+ active series across 20 raw domains, and publication lags."
      : "Sumber resmi primer Tier-0 lintas 23+ penyedia, validasi silang Tier-1, telemetri pasar sekunder Tier-2, 600+ seri aktif lintas 20 domain mentah, dan jeda publikasi.",
  })

  const tierBlocks = bundle.decisions.source_hierarchy
    .map((tier) => {
      const label = scrubPublicResearchText(isEn ? tier.label_en : tier.label_id, lang)
      const policy = scrubPublicResearchText(isEn ? tier.policy_en : tier.policy_id, lang)
      const sources = buildTierSources(tier.tier, tier.sources, lang)
      const rows = sources
        .map((s) => `| **${cell(s.name, lang)}** | ${cell(s.data, lang)} |`)
        .join("\n")
      return [
        `## ${label}`,
        "",
        policy,
        "",
        `| ${isEn ? "Provider" : "Penyedia"} | ${isEn ? "Datasets Covered" : "Cakupan Dataset"} |`,
        "|---|---|",
        rows,
      ].join("\n")
    })
    .join("\n\n")

  const lagRows = Object.entries(bundle.publicationLags)
    .filter(([sid]) => sid !== "EODHD:POLICY_BOE")
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([sid, days]) => `| \`${sid}\` | ${days} ${isEn ? (days === 1 ? "day" : "days") : "hari"} |`)
    .join("\n")

  const intro = isEn
    ? "ΦARK WATCH tracks **600+ live active macroeconomic, liquidity, global capital-flow, positioning, crypto-derivatives, physical-commodity, and corporate-cycle series** (690+ including mirrored institutional derivatives and 20 raw domains) across **23+ free official and institutional providers**, governed by a strict Tier 0–2 source hierarchy. [Browse all 600+ live series in the ΦARK WATCH Data Catalog ↗](https://watch.srikresna.tech/?page=catalog)"
    : "ΦARK WATCH memantau **600+ seri aktif makroekonomi, likuiditas, arus modal global, positioning, derivatif kripto, komoditas fisik, dan siklus korporasi** (690+ termasuk seri derivatif institusional tercemin dan 20 domain mentah) lintas **23+ penyedia resmi gratis dan institusional**, diatur dalam hierarki sumber Tier 0–2 secara ketat. [Telusuri seluruh 600+ seri live pada Katalog Data ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)"

  return [
    header,
    intro,
    "",
    tierBlocks,
    "",
    buildInstitutionalExpansionBlock(lang),
    "",
    buildCorporateCreditBlock(lang),
    "",
    `## ${isEn ? "Historical Data Governance Policy" : "Kebijakan Tata Kelola Data Historis"}`,
    "",
    isEn
      ? "- **Permanent Historical Analytical Records**: Official macro observations, end-of-day instrument prices, scheduled economic releases, derived regime scores, and curated asset intelligence are preserved permanently in append-only fashion so every historical reading remains reproducible.\n- **High-Frequency Raw Feed Rotation**: High-churn intraday orderbook snapshots, global event firehoses, and raw news envelopes rotate on short retention windows once distilled into structured indicators."
      : "- **Catatan Analitik Historis Permanen**: Observasi makro resmi, harga penutupan instrumen, jadwal rilis ekonomi, skor rezim terhitung, dan intelijen aset terkurasi disimpan permanen secara append-only agar setiap pembacaan historis selalu dapat direproduksi.\n- **Rotasi Umpan Berfrekuensi Tinggi**: Data mentah bervolume tinggi seperti umpan peristiwa global dan cuplikan orderbook harian dirotasi secara berkala setelah diringkas ke indikator terstruktur.",
    "",
    `## ${isEn ? "Official Publication Lag Schedule" : "Jadwal Jeda Publikasi Resmi"}`,
    "",
    `| ${isEn ? "Series ID" : "ID Seri"} | ${isEn ? "Lag" : "Jeda"} |`,
    "|---|---:|",
    lagRows,
    "",
  ].join("\n")
}
