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
          .map((s) => {
            if (/FRED & ALFRED/i.test(s.name)) {
              return {
                name: s.name,
                data: isEn
                  ? "DGS1MO/3MO/6MO/1/2/10/30, DFII5/10/20/30, CPI/PCE, CFNAI, Sahm, ICSA/CCSA, WALCL, WRESBAL, RRP, ANFCI, H.10 FX, CB Liquidity Swaps (FRED:SWPT), AFE/EME Dollar (DTWEXAFEGS, DTWEXEMEGS), Weekly Economic Index (FRED:WEI), St. Louis Fed Economic News Index (FRED:STLENI), Dallas Fed Mfg (FRED:BACTSAMFRBDAL), HY CCC & BB OAS (FRED:BAMLH0A3HYC, FRED:BAMLH0A1HYBB -> DIY:HY_CCC_BB_SPREAD 252D z-window), Industrial/Freight + 9 Class-A First-Print Vintages"
                  : "DGS1MO/3MO/6MO/1/2/10/30, DFII5/10/20/30, CPI/PCE, CFNAI, Sahm, ICSA/CCSA, WALCL, WRESBAL, RRP, ANFCI, H.10 FX, Swap Likuiditas CB (FRED:SWPT), Dolar AFE/EME (DTWEXAFEGS, DTWEXEMEGS), Weekly Economic Index (FRED:WEI), St. Louis Fed Economic News Index (FRED:STLENI), Dallas Fed Mfg (FRED:BACTSAMFRBDAL), HY CCC & BB OAS (FRED:BAMLH0A3HYC, FRED:BAMLH0A1HYBB -> DIY:HY_CCC_BB_SPREAD jendela-z 252H), Industri/Kargo + 9 Class-A First-Print Vintages",
              }
            }
            return { ...s }
          })
      : tierId === "TIER_1"
        ? baseSources.map((s) => {
            if (/^EODHD$/i.test(s.name.trim())) {
              return {
                name: s.name,
                data: isEn
                  ? "Corporate Market Distress Index (CMDI 2005+), Funding Stress Spreads, Baltic Dry Index, EOD Metals/FX/Crypto Prices, 10-Nation Sovereign CDS & Risk Premia (EODHD:SOV_CDS_*, SOV_RISK_PREM_*), 8 Extended Sovereign .GBOND 2Y/30Y Curves (CN2Y, CN30Y, CH2Y, DE2Y, IT2Y, FR2Y, UK2Y, JP2Y), 28 G8 FX Pairs & CNY Crosses, 22-Economy Multi-Country Economic Surprise Calendar (ESI:* + China NBS/Caixin PMI & TSF CAL_CN:* + Tokyo Core CPI CAL_JP:TOKYO_CORE_CPI_YOY), and 11-Sector NTM EPS Revision Breadth & Momentum"
                  : "Corporate Market Distress Index (CMDI 2005+), Spread Stres Pendanaan, Baltic Dry Index, Harga EOD Logam/FX/Kripto, CDS & Premi Risiko Sovereign 10 Negara (EODHD:SOV_CDS_*, SOV_RISK_PREM_*), 8 Kurva .GBOND 2Y/30Y Diperluas (CN2Y, CN30Y, CH2Y, DE2Y, IT2Y, FR2Y, UK2Y, JP2Y), 28 Pasangan FX G8 & Cross CNY, Kalender Kejutan Ekonomi Multi-Negara 22 Ekonomi (ESI:* + PMI/TSF Tiongkok CAL_CN:* + Tokyo Core CPI CAL_JP:TOKYO_CORE_CPI_YOY), serta Breadth & Momentum Revisi EPS NTM 11 Sektor",
              }
            }
            if (/Financial Modeling Prep/i.test(s.name)) {
              return {
                name: s.name,
                data: isEn
                  ? "Economic & Earnings Calendars, COT Cross-Validation, Recession Probabilities (Chauvet–Piger), EOD Equity/Index Prices, Top-50 S&P 500 Cap-Weighted Forward NTM P/E & Forward ERP (vs 10Y & DFII10), Sell-Side Consensus Upgrade Diffusion & Implied Upside, 44 Cross-Asset & Global/FX/EM ETF Flows (incl. 14 Global/EM ETFs: FXE, FXY, FXB, FXA, FXI, KWEB, MCHI, EEM, EZU, EWJ, EWG, EWU, EWA, EWC), and Intraday 08:30 / 14:00 ET Event Jump Decomposition"
                  : "Kalender Ekonomi & Earnings, Validasi Silang COT, Probabilitas Resesi (Chauvet–Piger), Harga EOD Ekuitas/Indeks, Forward NTM P/E & Forward ERP Top-50 S&P 500 Berbobot Kapitalisasi (vs 10Y & DFII10), Difusi Upgrade Konsensus Sell-Side & Implied Upside, Arus 44 ETF Lintas Aset & Global/FX/EM (termasuk 14 ETF Global/EM: FXE, FXY, FXB, FXA, FXI, KWEB, MCHI, EEM, EZU, EWJ, EWG, EWU, EWA, EWC), serta Dekomposisi Lompatan Event Intraday 08:30 / 14:00 ET",
              }
            }
            return { ...s }
          })
        : baseSources.map((s) => {
            if (/CME Group/i.test(s.name)) {
              return {
                name: "CME Group & QuikStrike",
                data: isEn
                  ? "Futures Settlements, VOI Totals, Per-Strike Options PCR/MaxPain, Black-76 Dealer GEX across 16 CME Products including 6 CME FX Options Surfaces (EUU/6E, JPU/6J, GBU/6B, ADU/6A, CAU/6C, CHU/6S), CVOL 20-Product Surface, and FedWatch Cross-Check"
                  : "Settlement Futures, Total VOI, PCR/MaxPain Opsi per Strike, Black-76 Dealer GEX lintas 16 Produk CME termasuk 6 Permukaan Opsi FX CME (EUU/6E, JPU/6J, GBU/6B, ADU/6A, CAU/6C, CHU/6S), Permukaan CVOL 20 Produk, serta Validasi Silang FedWatch",
              }
            }
            return { ...s }
          })

  if (tierId === "TIER_0") {
    const pushIfMissing = (pattern: RegExp, row: CatalogSourceRow) => {
      if (!sources.some((s) => pattern.test(s.name))) {
        sources.push(row)
      }
    }

    pushIfMissing(/Richmond Fed|Kansas City Fed/i, {
      name: "Regional Federal Reserve Banks (Richmond Fed & Kansas City Fed)",
      data: isEn
        ? "Monthly District Manufacturing Surveys (RICHMOND:MFG_COMPOSITE, NEW_ORDERS, SHIPMENTS, EMPLOYMENT, PRICES_PAID_NSA; KCFED:MFG_COMPOSITE, NEW_ORDERS, PRICES_PAID) unified with Empire, Philly & Dallas into the 5-District Regional Fed Manufacturing Composite (DIY:REGIONAL_FED_MFG_5)"
        : "Survei Manufaktur Distrik Bulanan (RICHMOND:MFG_COMPOSITE, NEW_ORDERS, SHIPMENTS, EMPLOYMENT, PRICES_PAID_NSA; KCFED:MFG_COMPOSITE, NEW_ORDERS, PRICES_PAID) yang digabungkan bersama Empire, Philly & Dallas menjadi Komposit Manufaktur Regional Fed 5 Distrik (DIY:REGIONAL_FED_MFG_5)",
    })

    pushIfMissing(/\bOFR\b|Office of Financial Research/i, {
      name: "Office of Financial Research (OFR · US Treasury)",
      data: isEn
        ? "Short-Term Funding Monitor Repo Trio (Cleared Bilateral DVP, GCF & Tri-Party rates/volumes), US Money Market Fund Monitor (MMF AUM & FICC sponsored repo), and 5-category additive Financial Stress Index (FSI)"
        : "Short-Term Funding Monitor Trio Repo (suku bunga/volume DVP Bilateral, GCF & Tri-Party), US Money Market Fund Monitor (AUM MMF & repo tersponsor FICC), serta Financial Stress Index (FSI) 5 kategori aditif",
    })

    pushIfMissing(/US Treasury TIC|FiscalData/i, {
      name: "US Treasury FiscalData, TIC & OFAC",
      data: isEn
        ? "TGA Daily, Treasury Auctions (1979+), Monthly Treasury Statement (MTS) Fiscal Balance, 10Y/30Y Auction Investor Class Allotments, Monthly US Treasury TIC Foreign Official vs Private UST Holdings & Net Capital Flows including Foreign Equity, Corporate & Agency Bond Flows (slt_table1), and OFAC SDN Sanctioned Shadow Fleet Vessels & Tanker Gross Tonnage"
        : "TGA Harian, Lelang Treasury (1979+), Neraca Fiskal Monthly Treasury Statement (MTS), Alokasi Kelas Investor Lelang 10Y/30Y, Kepemilikan & Arus Modal Bersih UST Asing Resmi vs Swasta US Treasury TIC Bulanan termasuk Arus Ekuitas, Obligasi Korporasi & Agensi (slt_table1), serta Kapal & Tonase Tanker Armada Bayangan Sanksi OFAC SDN",
    })

    pushIfMissing(/CFTC Socrata|FINRA/i, {
      name: "CFTC Socrata & Swaps Report, FINRA, SEC EDGAR, SAFE (PBoC)",
      data: isEn
        ? "31 Active CFTC COT Contracts (TFF & Disaggregated including Brent 06765T), CFTC Weekly Corporate CDS Gross/Net Notional (HY & IG), FINRA Reg SHO Dark-Pool Short Volume & DIY Constituent DIX, FINRA Monthly Margin Debt (1997–2026) & Short Interest, SEC Form 4 Insiders, and Official China Gold Reserves"
        : "31 Kontrak CFTC COT Aktif (TFF & Disaggregated termasuk Brent 06765T), Agregat Notional Bruto/Bersih CDS Korporasi Mingguan CFTC (HY & IG), Volume Short Dark-Pool FINRA Reg SHO & DIY DIX Konstituen, Margin Debt FINRA Bulanan (1997–2026) & Short Interest, Transaksi Insider SEC Form 4, dan Cadangan Emas Resmi Tiongkok",
    })

    pushIfMissing(/Investment Company Institute|\bICI\b/i, {
      name: "Investment Company Institute (ICI Weekly Flows)",
      data: isEn
        ? "Official Weekly Combined US Mutual Fund & ETF Long-Term Estimated Flows ($M, strictly anchored to weekly table rows): ICI:FLOW_TOTAL_M, EQ_DOM_M, EQ_WORLD_M, BOND_TAXABLE_M, BOND_MUNI_M, HYBRID_M & COMMOD_M"
        : "Estimasi Arus Dana Gabungan Mingguan Reksa Dana & ETF AS Resmi ($M, diparsing ketat pada blok mingguan): ICI:FLOW_TOTAL_M, EQ_DOM_M, EQ_WORLD_M, BOND_TAXABLE_M, BOND_MUNI_M, HYBRID_M & COMMOD_M",
    })

    pushIfMissing(/ECB Data Portal/i, {
      name: "ECB Data Portal (European Central Bank)",
      data: isEn
        ? "Full Eurosystem Excess Liquidity, AAA & Sovereign Yield Curves (Bund, BTP), Monetary Aggregate M3 YoY, Headline & Core HICP YoY, €STR, and ECB Wage Tracker (EWT: INWS, INWX, INWR) with strict Point-in-Time split separating realized history (ts <= today) from forward signed-contract guidance (ts > today)"
        : "Likuiditas Berlebih Eurosystem penuh, Kurva Yield AAA & Sovereign (Bund, BTP), Agregat Moneter M3 YoY, HICP Utama & Inti YoY, €STR, serta ECB Wage Tracker (EWT: INWS, INWX, INWR) dengan pemisahan Point-in-Time ketat antara histori terealisasi (ts <= hari ini) dan panduan kontrak ke depan (ts > hari ini)",
    })

    pushIfMissing(/BoE IADB|Japan MoF/i, {
      name: "BoE IADB, UK ONS, JSDA & Japan MoF / Bank of Japan",
      data: isEn
        ? "UK SONIA, BoE SONIA OIS Spot Curve (1M–2Y continuous log-DF SVD bootstrap), Gilt Curves, UK_BEI_10Y, Mortgage Approvals & M4; UK ONS Services CPI, Average Weekly Earnings & PSNB; JSDA Tokyo GC Repo Rate (TRR ON–1Y + specialness basis); MoF JGB 1Y–30Y Curves, Japan MoF Weekly Cross-Border Flows & FX Intervention History, BoJ Call Rate & Monetary Base YoY"
        : "SONIA, Kurva Spot BoE SONIA OIS (1B–2T bootstrap SVD log-DF kontinu), Kurva Gilt, UK_BEI_10Y, Persetujuan KPR & M4; UK ONS Inflasi Jasa, Upah Reguler & PSNB; JSDA Tokyo GC Repo Rate (TRR ON–1T + basis specialness); Kurva JGB MoF 1Y–30Y, Arus Mingguan MoF Jepang & Histori Intervensi FX, Suku Bunga Call & Basis Moneter BoJ YoY",
    })

    pushIfMissing(/Reserve Bank of Australia|Bank of Canada|Swiss National Bank|RBNZ/i, {
      name: "RBA (Australia), Bank of Canada (Valet), Swiss National Bank (SNB) & RBNZ (New Zealand)",
      data: isEn
        ? "Official G8 short-end policy, curve, Terms of Trade & intervention feeds: RBA Statistical Tables F1/F17/I2 (RBA:FIRMM*, RBA:FZCY*, RBA:ICP_*), BoC Valet (BOC:CORRA, BOC:TARGET_RATE, BOC:GOC_2Y, BOC:BCPI_*), SNB SARON overnight (H0), forward SARON H2–H5 & Weekly Sight Deposits (SNB:SIGHT_DEPOSITS_TOTAL), and RBNZ OCR, BKBM & Commodity ToT powering the unified 8-CB G8 & 39-CB Global Policy Matrix plus 13/13 official CB RSS feeds"
        : "Umpan resmi suku bunga pendek, kurva, Terms of Trade & intervensi G8: Tabel Statistik RBA F1/F17/I2 (RBA:FIRMM*, RBA:FZCY*, RBA:ICP_*), BoC Valet (BOC:CORRA, BOC:TARGET_RATE, BOC:GOC_2Y, BOC:BCPI_*), SNB SARON overnight (H0), forward SARON H2–H5 & Sight Deposits Mingguan (SNB:SIGHT_DEPOSITS_TOTAL), serta RBNZ OCR, BKBM & ToT Komoditas untuk Matriks Kebijakan 8 CB G8 & 39 CB Global plus 13/13 umpan RSS resmi bank sentral",
    })

    pushIfMissing(/BIS SDMX v2/i, {
      name: "BIS SDMX v2 & OECD SDMX (CLI)",
      data: isEn
        ? "BIS Global Liquidity Indicators (GLI USD/EUR/JPY), Real Effective Exchange Rates (REER US/EU/JP/CN/GB), Credit-to-GDP Gaps, Debt Service Ratios (DSR), Exact Biggs–Mayer–Pick (2010) China Credit Impulse combining WS_TC XDC stock (GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC) & % GDP ratio (770) into DIY:CN_CREDIT_IMPULSE_GDP_PCT, plus OECD Monthly Composite Leading Indicators (CLI) & Global Diffusion (DIY:OECD_CLI_DIFFUSION_PCT)"
        : "BIS Global Liquidity Indicators (GLI USD/EUR/JPY), Real Effective Exchange Rates (REER US/EU/JP/CN/GB), Credit-to-GDP Gaps, Debt Service Ratios (DSR), Impuls Kredit Tiongkok Biggs–Mayer–Pick (2010) eksak yang memadukan stok WS_TC XDC (GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC) & rasio % PDB (770) ke DIY:CN_CREDIT_IMPULSE_GDP_PCT, serta OECD Composite Leading Indicators (CLI) Bulanan & Difusi Global (DIY:OECD_CLI_DIFFUSION_PCT)",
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
        ? "15 live weekly petroleum, natural gas & global energy series: Commercial Crude, Cushing, Strategic Petroleum Reserve (WCSSTUS1), Gasoline, Distillates, Working Natural Gas Storage, WPSR US Output/Refinery Utilization/Exports/Demand, and STEO Global Oil Balance & OPEC Spare Capacity (strict PIT cutoff)"
        : "15 seri aktif mingguan minyak bumi, gas alam & neraca global: Minyak Mentah Komersial, Cushing, Cadangan Minyak Strategis (WCSSTUS1), Bensin, Distilat, Penyimpanan Gas Alam, Output AS/Utilisasi Kilang/Ekspor/Permintaan WPSR, serta Neraca Minyak Global & Kapasitas Cadangan OPEC STEO (batas PIT ketat)",
    })
  }

  if (tierId === "TIER_2") {
    const pushIfMissing = (pattern: RegExp, row: CatalogSourceRow) => {
      if (!sources.some((s) => pattern.test(s.name))) {
        sources.push(row)
      }
    }

    pushIfMissing(/\bCFETS\b/i, {
      name: "CFETS (China Foreign Exchange Trade System)",
      data: isEn
        ? "Daily Official USD/CNY Central Parity Fixing (CFETS:USDCNY_FIX), Fixing-vs-Spot Divergence (DIY:CNY_FIX_SPOT_DIV_PIPS), and Offshore-Onshore CNH − CNY Basis (DIY:CNH_CNY_BASIS_PIPS); strictly degradable Tier-2 telemetry"
        : "Kurs Tengah Harian Resmi USD/CNY (CFETS:USDCNY_FIX), Divergensi Fixing vs Spot (DIY:CNY_FIX_SPOT_DIV_PIPS), dan Basis CNH − CNY Lepas Pantai vs Domestik (DIY:CNH_CNY_BASIS_PIPS); telemetri Tier-2 yang wajib degradable",
    })

    pushIfMissing(/\bZillow\b/i, {
      name: "Zillow Research (US Observed Rent Index · ZORI)",
      data: isEn
        ? "Monthly National US Zillow Observed Rent Index (ZILLOW:US_ZORI, ZILLOW:US_ZORI_YOY_PCT, ZILLOW:US_ZORI_3M_ANN_PCT), serving as a verified 9–12 month leading indicator for US CPI Shelter inflation"
        : "Indeks Sewa Teramati Nasional AS Bulanan Zillow (ZILLOW:US_ZORI, ZILLOW:US_ZORI_YOY_PCT, ZILLOW:US_ZORI_3M_ANN_PCT), berfungsi sebagai indikator pendahulu 9–12 bulan bagi inflasi CPI Shelter AS",
    })

    pushIfMissing(/Deribit Public v2/i, {
      name: "Deribit Public v2",
      data: isEn
        ? "BTC & ETH Options Surface: 30D DVOL, 25-Delta Risk-Reversal Skew (7D/30D/90D), Term Slopes (30D−7D, 90D−30D), Open Interest Max Pain & Linear 30D Volatility Risk Premium (VRP)"
        : "Permukaan Opsi BTC & ETH: DVOL 30H, Skew Risk-Reversal 25-Delta (7H/30H/90H), Kemiringan Tenor (30H−7H, 90H−30H), Max Pain Open Interest & Volatility Risk Premium (VRP) Linier 30H",
    })

    pushIfMissing(/Coin Metrics Community v4/i, {
      name: "Coin Metrics Community v4",
      data: isEn
        ? "BTC & ETH On-Chain Valuation & Network Cycles: MVRV Ratio (365D Z-Score), Active Addresses, HashRate, Puell Multiple, Hash Ribbons & % Supply on Exchanges"
        : "Valuasi & Siklus Jaringan On-Chain BTC & ETH: Rasio MVRV (Z-Score 365H), Alamat Aktif, HashRate, Puell Multiple, Hash Ribbons & % Suplai di Bursa",
    })

    pushIfMissing(/COMEX Daily Stocks/i, {
      name: "COMEX Daily Stocks & Delivery Notices (CME Group)",
      data: isEn
        ? "Daily Registered vs Eligible Physical Warehouse Stocks for Gold, Silver, and Copper plus COMEX/NYMEX MTD Issues & Stops Delivery Notices"
        : "Stok Gudang Fisik Harian Registered vs Eligible Emas, Perak, dan Tembaga serta Laporan Issues & Stops Pengiriman MTD COMEX/NYMEX",
    })

    pushIfMissing(/Hyperliquid/i, {
      name: "Hyperliquid, DeFiLlama, Ultrasound, Blobscan, Mempool & Alternative.me",
      data: isEn
        ? "Multi-Venue Perpetual Funding (BinPerp, BybitPerp, HlPerp + COMPOSITE), ETH & L2 TVL/Fees/DEX/Lido stETH APR, ETH Supply Burn, L2 Blob Fees, BTC Mempool/Difficulty & Crypto Fear & Greed"
        : "Funding Perpetual Multi-Venue (BinPerp, BybitPerp, HlPerp + COMPOSITE), TVL/Biaya/DEX/APR Lido stETH ETH & L2, Pembakaran Suplai ETH, Biaya Blob L2, Mempool/Kesulitan BTC & Crypto Fear & Greed",
    })

    pushIfMissing(/Baker Hughes/i, {
      name: "Baker Hughes, Yale Shiller, TSMC, Kalshi & Polymarket",
      data: isEn
        ? "Weekly North America Oil & Gas Rig Counts, Yale Shiller CAPE & Excess CAPE Yield (1871–2026), TSMC Monthly Semiconductor Revenue YoY, and Macro Prediction-Market Event Probabilities"
        : "Jumlah Rig Mingguan Amerika Utara, Yale Shiller CAPE & Excess CAPE Yield (1871–2026), Pendapatan Semikonduktor Bulanan TSMC YoY, serta Peluang Pasar Prediksi Makro",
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
      "## Institutional Global Macro, Capital-Flow & Derivatives Expansion (1,271 Active Series · 1,200+ · 28 Raw Domains · 30+ Providers)",
      "",
      "The institutional data architecture spans **1,271 live active series (1,200+)** across **28 queryable raw institutional domains**, **5 Institutional Desks**, **39 IMPACT assets**, and **30+ official central banks, statistical agencies, and institutional market feeds** — including the full **I-101 & I-102 expansion** across 8 G8 / 39 Global central banks, 13/13 official CB RSS feeds, 16 Macro Fair-Value anchors, 7-pair XCCY CIP curves, CME FX options GEX, 22-economy multi-country surprises, corporate forward valuation, and global ETF flows:",
      "",
      "| Institutional Desk | Analytical Coverage & Canonical Mirrored Series | Primary Official / Institutional Providers |",
      "|---|---|---|",
      "| **1. Treasury Plumbing, Vol & Equity Structure** | CBOE `VVIX`, `COR1M`, `COR3M`, `RVX`, `VIX1D`, `VXD`, `DSPX` & Daily Options Put/Call; OFR STFM Repo Trio, `MMF` & `FSI`; NY Fed Primary Dealers (`PD:*`); FiscalData `MTS` & 10Y/30Y allotments; FRED `WEI`, `STLENI`, `BACTSAMFRBDAL`, `HY CCC−BB` (`BAMLH0A3HYC`/`BAMLH0A1HYBB`); **5-District Regional Fed Mfg** (`RICHMOND:*`, `KCFED:*`, `DIY:REGIONAL_FED_MFG_5`); **Zillow ZORI** (`ZILLOW:US_ZORI*`); **ICI Weekly Flows** (`ICI:FLOW_*`); FINRA Margin Debt, DIY `DIX` & Buyback Blackout; Yale Shiller CAPE/ECY; TSMC Revenue | CBOE, OFR, NY Fed, Richmond Fed, KC Fed, US Treasury FiscalData, ICI, Zillow, FINRA, Yale Shiller, FRED |",
      "| **2. Global Dollar, 7-Pair XCCY CIP & Sovereign Flows** | **7-Pair XCCY CIP Basis** (`XCCY:EURUSD_3M`, `GBPUSD_3M`, `USDJPY_3M`, `AUDUSD_3M`, `USDCAD_3M`, `USDCHF_3M`, `NZDUSD_3M`); **ECB Wage Tracker EWT** strict PIT split (`ECB:EWT_*`); **6 CME FX Options GEX surfaces** (`EUU`, `JPU`, `GBU`, `ADU`, `CAU`, `CHU`); **CFETS CNY Fix** (`CFETS:USDCNY_FIX`, `DIY:CNY_FIX_SPOT_DIV_PIPS`); **22-Economy Multi-Country ESI & Relative Spreads** (`ESI:*`, `CAL_CN:*`, `CAL_JP:TOKYO_CORE_CPI_YOY`); **10-Nation Sovereign CDS** & **8 Extended `.GBOND` 2Y/30Y**; UK ONS, Japan MoF, TIC, BIS SDMX v2, IMF `COFER`/`IRFCL` | Fed, ECB, BoE IADB, BoJ/JSDA/MoF, CME Group, CFETS, BIS SDMX v2, IMF SDMX 3.0, EODHD |",
      "| **3. G8 FX & Central Banks Desk (I-102)** | **8-CB G8 Short-End Pricing Matrix** (`CBWATCH:*`: Fed, ECB, BoE SONIA OIS log-DF SVD, BoJ JSDA TRR, RBA F1/F17, BoC Valet CORRA/2Y, SNB forward SARON H2–H5, **RBNZ OCR/BKBM**) + **39 Global CB Policy Matrix** + **13/13 official CB RSS feeds**; **16 Macro Fair-Value anchors**; 5-mode 8×8 heatmap across **28 G8 FX pairs** (`DOL`/`HML_FX` carry Z); SNB Weekly Sight Deposits (`SNB:SIGHT_DEPOSITS_TOTAL`); Commodity ToT (`RBA I2`, `BoC BCPI`, `RBNZ ToT`); Anti-Epps 10×11 spillover & `RQ-09b` Carry-Crash Veto | Fed, ECB, BoE, BoJ/MoF, RBA, BoC Valet, SNB, RBNZ, BIS SDMX v2 |",
      "| **4. Crypto Institutional (Deribit, Hyperliquid & On-Chain)** | Mirrored `DERIBIT:*` BTC/ETH `DVOL`, 25-delta skew, term slopes, OI Max Pain & 30D VRP; Hyperliquid multi-venue funding (`BinPerp`/`BybitPerp`/`HlPerp`); Mirrored `STABLE:*` Fiat Dry Powder vs `USDe`; Coin Metrics `MVRV`, `Puell Multiple`, `Hash Ribbons` & `% Supply on Exchanges`; DeFiLlama ETH/L2 TVL/Fees/DEX/Lido stETH APR; Ultrasound Burn, Blobscan, Mempool, Alternative.me F&G & DIY CME Crypto Basis vs SOFR | Deribit Public v2, Hyperliquid, DeFiLlama, Coin Metrics Community v4, Ultrasound, Blobscan, Mempool, CME, OKX |",
      "| **5. Physical Commodities, Positioning & Derivatives** | Mirrored `COT:*` across **31 active CFTC COT contracts** (incl. Brent `06765T`); Mirrored `CME:*` options `RNSK`, `20D`/`60D` Basis-Momentum & Black-76 Dealer GEX (`OG`, `SO`, `HXE`, `LO`, `ES`, `NQ`, `ZN`, `BTC`, `ETH`); `COMEX:*` Registered/Eligible stocks & MTD Deliveries; **15 EIA API v2** WPSR & STEO series (`WCSSTUS1`, US Output, Refinery Util, OPEC Spare Capacity); Baker Hughes Rigs; **Exact Biggs–Mayer–Pick China Credit Impulse** (`GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC` + `770` -> `DIY:CN_CREDIT_IMPULSE_GDP_PCT`) & **OECD CLI Diffusion** (`DIY:OECD_CLI_DIFFUSION_PCT`) | CFTC Socrata, CME Group, COMEX Daily Stocks, EIA API v2, Baker Hughes, BIS SDMX v2, OECD |",
    ].join("\n")
  }

  return [
    "## Perluasan Makro Global, Arus Modal & Derivatif Institusional (1.271 Seri Aktif · 1.200+ · 28 Domain Mentah · 30+ Penyedia)",
    "",
    "Arsitektur data institusional mencakup **1.271 seri aktif live (1.200+)** lintas **28 domain mentah institusional**, **5 Meja Institusi**, **39 aset IMPACT**, dan **30+ bank sentral resmi, badan statistik, serta umpan pasar institusional** — termasuk perluasan penuh **I-101 & I-102** lintas 8 bank sentral G8 / 39 CB global, 13/13 umpan RSS resmi CB, 16 jangkar Macro Fair-Value, kurva XCCY CIP 7-pasangan, GEX opsi FX CME, indeks kejutan multi-negara 22 ekonomi, valuasi forward korporasi, dan arus ETF global:",
    "",
    "| Meja Institusi | Cakupan Analitik & Seri Kanonik Tercermin | Penyedia Resmi / Institusional Utama |",
    "|---|---|---|",
    "| **1. Treasury Plumbing, Volatilitas & Struktur Ekuitas** | CBOE `VVIX`, `COR1M`, `COR3M`, `RVX`, `VIX1D`, `VXD`, `DSPX` & Rasio Put/Call Harian; Trio Repo OFR STFM, `MMF` & `FSI`; Primary Dealer NY Fed (`PD:*`); FiscalData `MTS` & alokasi lelang 10Y/30Y; FRED `WEI`, `STLENI`, `BACTSAMFRBDAL`, `HY CCC−BB` (`BAMLH0A3HYC`/`BAMLH0A1HYBB`); **Manufaktur Regional Fed 5 Distrik** (`RICHMOND:*`, `KCFED:*`, `DIY:REGIONAL_FED_MFG_5`); **Zillow ZORI** (`ZILLOW:US_ZORI*`); **Arus Mingguan ICI** (`ICI:FLOW_*`); Margin Debt FINRA, DIY `DIX` & Buyback Blackout; Yale Shiller CAPE/ECY; Pendapatan TSMC | CBOE, OFR, NY Fed, Richmond Fed, KC Fed, US Treasury FiscalData, ICI, Zillow, FINRA, Yale Shiller, FRED |",
    "| **2. Dolar Global, Basis XCCY CIP 7-Pasangan & Arus Sovereign** | **Basis XCCY CIP 7-Pasangan** (`XCCY:EURUSD_3M`, `GBPUSD_3M`, `USDJPY_3M`, `AUDUSD_3M`, `USDCAD_3M`, `USDCHF_3M`, `NZDUSD_3M`); **ECB Wage Tracker EWT** pemisahan PIT ketat (`ECB:EWT_*`); **6 permukaan GEX Opsi FX CME** (`EUU`, `JPU`, `GBU`, `ADU`, `CAU`, `CHU`); **CFETS CNY Fix** (`CFETS:USDCNY_FIX`, `DIY:CNY_FIX_SPOT_DIV_PIPS`); **ESI Multi-Negara 22 Ekonomi & Spread Relatif** (`ESI:*`, `CAL_CN:*`, `CAL_JP:TOKYO_CORE_CPI_YOY`); **CDS Sovereign 10 Negara** & **8 `.GBOND` 2Y/30Y Diperluas**; UK ONS, Japan MoF, TIC, BIS SDMX v2, IMF `COFER`/`IRFCL` | Fed, ECB, BoE IADB, BoJ/JSDA/MoF, CME Group, CFETS, BIS SDMX v2, IMF SDMX 3.0, EODHD |",
    "| **3. Meja FX G8 & Bank Sentral (I-102)** | **Matriks Harga 8 Bank Sentral G8** (`CBWATCH:*`: Fed, ECB, BoE SONIA OIS SVD log-DF, BoJ JSDA TRR, RBA F1/F17, BoC Valet CORRA/2Y, SNB forward SARON H2–H5, **RBNZ OCR/BKBM**) + **Matriks 39 Bank Sentral Global** + **13/13 umpan RSS resmi CB**; **16 jangkar Macro Fair-Value**; heatmap 8×8 5-mode lintas **28 pasangan FX G8** (`DOL`/`HML_FX` carry Z); SNB Weekly Sight Deposits (`SNB:SIGHT_DEPOSITS_TOTAL`); Terms of Trade komoditas (`RBA I2`, `BoC BCPI`, `RBNZ ToT`); spillover anti-Epps 10×11 & gerbang `RQ-09b` Carry-Crash | Fed, ECB, BoE, BoJ/MoF, RBA, BoC Valet, SNB, RBNZ, BIS SDMX v2 |",
    "| **4. Kripto Institusional (Deribit, Hyperliquid & On-Chain)** | Seri `DERIBIT:*` BTC/ETH `DVOL`, skew 25-delta, kemiringan tenor, Max Pain OI & VRP 30H; Funding multi-venue Hyperliquid (`BinPerp`/`BybitPerp`/`HlPerp`); Seri `STABLE:*` Fiat Dry Powder vs `USDe`; Coin Metrics `MVRV`, `Puell Multiple`, `Hash Ribbons` & `% Suplai di Bursa`; DeFiLlama ETH/L2 TVL/Biaya/DEX/APR Lido stETH; Ultrasound Burn, Blobscan, Mempool, Alternative.me F&G & DIY CME Crypto Basis vs SOFR | Deribit Public v2, Hyperliquid, DeFiLlama, Coin Metrics Community v4, Ultrasound, Blobscan, Mempool, CME, OKX |",
    "| **5. Komoditas Fisik, Positioning & Derivatif** | Seri `COT:*` lintas **31 kontrak CFTC COT aktif** (termasuk Brent `06765T`); Seri `CME:*` `RNSK`, Basis-Momentum `20H`/`60H` & Black-76 Dealer GEX (`OG`, `SO`, `HXE`, `LO`, `ES`, `NQ`, `ZN`, `BTC`, `ETH`); `COMEX:*` stok Registered/Eligible & Pengiriman MTD; **15 seri EIA API v2** WPSR & STEO (`WCSSTUS1`, Output AS, Utilisasi Kilang, Kapasitas Cadangan OPEC); Rig Baker Hughes; **Impuls Kredit Tiongkok Biggs–Mayer–Pick Eksak** (`GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC` + `770` -> `DIY:CN_CREDIT_IMPULSE_GDP_PCT`) & **Difusi OECD CLI** (`DIY:OECD_CLI_DIFFUSION_PCT`) | CFTC Socrata, CME Group, COMEX Daily Stocks, EIA API v2, Baker Hughes, BIS SDMX v2, OECD |",
  ].join("\n")
}

function buildCorporateCreditBlock(lang: Locale): string {
  const isEn = lang === "en"
  if (isEn) {
    return [
      "## Structured Sovereign, Credit, Corporate & Global Flow Datasets (14 Datasets)",
      "",
      "Complementary structured analytical datasets covering sovereign fixed income, sovereign CDS, forward corporate valuation, 11-sector EPS revisions, multi-country surprises, 44-ETF global flows, and sanctions telemetry:",
      "",
      "| # | Analytical Dataset | Coverage & Key Series | Primary Source |",
      "|---:|---|---|---|",
      "| 1 | **Extended G10 & China Sovereign Yield Curves (20 Series)** | 2Y, 10Y & 30Y yields across DE, JP, UK, AU, CA, CH, IT, FR & CN including 8 extended short/long nodes (`EODHD:GBOND_CN2Y`, `CN30Y`, `CH2Y`, `DE2Y`, `IT2Y`, `FR2Y`, `UK2Y`, `JP2Y`) + full 2s10s slopes & 6 FX crosses (`USDCNY`, `USDCNH`, `EURGBP`, `AUDJPY`, `USDCAD`, `USDCHF`) | EODHD / Official Curves |",
      "| 2 | **10-Nation Sovereign CDS Spreads & Risk Premia** | Sovereign credit default spreads (bps), country risk premia (%) & ratings across US, DE, IT, FR, GB, JP, CN, AU, CA, CH (`EODHD:SOV_CDS_*`, `EODHD:SOV_RISK_PREM_*`) plus `IT−DE`, `FR−DE`, `CN−US` CDS spreads | EODHD |",
      "| 3 | **BIS Real Residential Property Prices YoY** | Real housing price growth across major economies (`EODHD:RE_REAL_YOY_US`, `DE`, `UK`, `JP`, `AU`, `CA`, `FR`, `IT`, `CH`, `CN`) | BIS / EODHD |",
      "| 4 | **US Treasury HQM Corporate Bond Curve (1984+)** | 40-year AAA–A corporate par curve (`EODHD:HQM_PAR_2Y`, `HQM_PAR_10Y`, `HQM_PAR_20Y`, `HQM_PAR_30Y`) & 10Y spread vs DGS10 | US Treasury / EODHD |",
      "| 5 | **CFTC Swaps Report Corporate CDS Aggregates** | Weekly HY & IG gross/net notional ($B) and top referenced credit entities | CFTC Swaps Report |",
      "| 6 | **US Retail Liquidity Plumbing & Output Gap** | Retail Money Market Funds (`FMP:RETAIL_MONEY_FUNDS`), Commercial Bank CC APR (`FMP:CC_APR_BANKS`), Nominal vs Potential GDP (`FMP:NOMINAL_GDP`, `FMP:NOMINAL_POTENTIAL_GDP`) | FMP / Fed / CBO |",
      "| 7 | **Top-50 Forward NTM ERP & Sell-Side Consensus** | Cap-weighted S&P 500 Top-50 Forward NTM P/E, Forward ERP vs 10Y & DFII10, EPS analyst dispersion, sell-side upgrade diffusion, and implied price-target upside | FMP |",
      "| 8 | **11-Sector GICS Rotation & NTM EPS Revisions** | Daily 1D/5D/20D returns, P/E multiples, Cyclical-vs-Defensive 20D z-score, plus 11-sector (`XLK..XLC`) 30D EPS revision breadth & 30D/90D momentum | FMP / EODHD |",
      "| 9 | **Corporate Solvency, Buybacks & AI CapEx** | Non-financial Altman Z-Score distress share, S&P 500 TTM buybacks, Hyperscaler AI CapEx TTM & YoY growth, and S&P 500 Greater China geographic revenue exposure | FMP |",
      "| 10 | **Bellwether Earnings-Call Transcripts NLP** | Quarterly management tone score, hawkish/dovish balance, and theme frequencies (tariffs, AI CapEx, margins, recession, pricing power) | FMP |",
      "| 11 | **Extended Equity Breadth (SPX vs NDX100 & Bulk)** | S&P 500 vs Nasdaq-100 `% >50/200 DMA`, 52W Highs/Lows, Top-10 market-cap share, and consolidated US exchange bulk breadth | FMP |",
      "| 12 | **Multi-Country ESI (22 Economies) & China/Tokyo Mirrors** | Country-partitioned Economic Surprise Indices across **22 economies** (`ESI:US`, `EU`, `GB`, `JP`, `AU`, `CN`, `CA`, `CH`, `NZ`, plus major EM/DM calendars), relative spreads (`ESI_US − ESI_X`), China NBS/Caixin PMI & TSF (`CAL_CN:*`), Tokyo Core CPI (`CAL_JP:TOKYO_CORE_CPI_YOY`), and intraday `08:30/14:00 ET` jump stats | EODHD / FMP |",
      "| 13 | **44-ETF Global/EM Flow Tracker & ICI Weekly Flows** | Cross-asset 30 core ETFs + **14 Global/FX/EM ETFs** (`FXE`, `FXY`, `FXB`, `FXA`, `FXI`, `KWEB`, `MCHI`, `EEM`, `EZU`, `EWJ`, `EWG`, `EWU`, `EWA`, `EWC`) paired with official ICI Weekly Combined Mutual Fund & ETF Flows (`ICI:FLOW_*`) | FMP / ICI |",
      "| 14 | **Form 13F Crowding, SLV Calibration & OFAC Shadow Fleet** | SPY/QQQ Top-10 concentration, 14-day SLV shadow calibration, SEC Form 13F ETF Put/Call crowding, OFAC SDN sanctioned tankers & gross tonnage, quota & exchange hours | FMP / SEC / OFAC / EODHD |",
    ].join("\n")
  }

  return [
    "## Dataset Terstruktur Sovereign, Kredit, Korporasi & Arus Global (14 Dataset)",
    "",
    "Dataset analitik terstruktur pelengkap lintas obligasi pemerintah G10/Tiongkok, CDS kedaulatan, valuasi forward korporasi, revisi EPS 11 sektor, kejutan multi-negara, arus 44 ETF global, dan telemetri sanksi:",
    "",
    "| # | Dataset Analitik | Cakupan & Seri Utama | Sumber Utama |",
    "|---:|---|---|---|",
    "| 1 | **Kurva Yield Sovereign G10 & Tiongkok Diperluas (20 Seri)** | Yield 2Y, 10Y & 30Y lintas DE, JP, UK, AU, CA, CH, IT, FR & CN termasuk 8 simpul 2Y/30Y baru (`EODHD:GBOND_CN2Y`, `CN30Y`, `CH2Y`, `DE2Y`, `IT2Y`, `FR2Y`, `UK2Y`, `JP2Y`) + kemiringan 2s10s & 6 cross FX (`USDCNY`, `USDCNH`, `EURGBP`, `AUDJPY`, `USDCAD`, `USDCHF`) | EODHD / Kurva Resmi |",
    "| 2 | **CDS Sovereign 10 Negara & Premi Risiko** | Spread CDS pemerintah (bps), premi risiko negara (%) & peringkat lintas US, DE, IT, FR, GB, JP, CN, AU, CA, CH (`EODHD:SOV_CDS_*`, `EODHD:SOV_RISK_PREM_*`) serta spread `IT−DE`, `FR−DE`, `CN−US` | EODHD |",
    "| 3 | **Harga Properti Riil BIS YoY** | Pertumbuhan harga properti riil lintas ekonomi utama (`EODHD:RE_REAL_YOY_US`, `DE`, `UK`, `JP`, `AU`, `CA`, `FR`, `IT`, `CH`, `CN`) | BIS / EODHD |",
    "| 4 | **Kurva Obligasi Korporasi HQM US Treasury (1984+)** | Kurva par korporasi AAA–A 40 tahun (`EODHD:HQM_PAR_2Y`, `HQM_PAR_10Y`, `HQM_PAR_20Y`, `HQM_PAR_30Y`) & spread 10Y terhadap DGS10 | US Treasury / EODHD |",
    "| 5 | **Agregat CDS Korporasi CFTC Swaps Report** | Notional bruto & bersih mingguan HY & IG ($B) serta entitas acuan kredit terbesar | CFTC Swaps Report |",
    "| 6 | **Pipa Likuiditas Ritel AS & Output Gap PDB** | Retail Money Market Funds (`FMP:RETAIL_MONEY_FUNDS`), Bunga Kartu Kredit Bank (`FMP:CC_APR_BANKS`), PDB Nominal vs Potensial (`FMP:NOMINAL_GDP`, `FMP:NOMINAL_POTENTIAL_GDP`) | FMP / Fed / CBO |",
    "| 7 | **Forward NTM ERP Top-50 & Konsensus Sell-Side** | Forward NTM P/E Top-50 S&P 500 berbobot kapitalisasi, Forward ERP terhadap 10Y & DFII10, dispersi estimasi analis EPS, difusi upgrade sell-side, dan implied upside target harga | FMP |",
    "| 8 | **Rotasi 11 Sektor GICS & Revisi EPS NTM** | Kinerja 1D/5D/20D, rasio P/E, z-score Siklikal vs Defensif 20D, plus breadth revisi EPS 30H & momentum 30H/90H lintas 11 sektor (`XLK..XLC`) | FMP / EODHD |",
    "| 9 | **Solvabilitas Korporasi, Buyback & AI CapEx** | Porsi stres non-keuangan Altman Z-Score, buyback TTM S&P 500, belanja modal AI hyperscaler TTM & YoY, serta eksposur pendapatan geografis Tiongkok Raya | FMP |",
    "| 10 | **NLP Transkrip Earnings Bellwether** | Skor nada manajemen kuartalan, rasio hawkish/dovish, dan frekuensi tema makro (tarif, AI CapEx, margin, resesi, pricing power) | FMP |",
    "| 11 | **Breadth Ekuitas Diperluas (SPX vs NDX100 & Bursa AS)** | `% >50/200 DMA` S&P 500 vs Nasdaq-100, 52W Highs/Lows, porsi kapitalisasi Top-10, dan agregat breadth bursa AS | FMP |",
    "| 12 | **ESI Multi-Negara (22 Ekonomi) & Cermin Tiongkok/Tokyo** | Indeks Kejutan Ekonomi terpartisi per negara lintas **22 ekonomi** (`ESI:US`, `EU`, `GB`, `JP`, `AU`, `CN`, `CA`, `CH`, `NZ`, serta kalender utama DM/EM), spread relatif (`ESI_US − ESI_X`), PMI NBS/Caixin & TSF Tiongkok (`CAL_CN:*`), Tokyo Core CPI (`CAL_JP:TOKYO_CORE_CPI_YOY`), serta statistik lompatan intraday `08:30/14:00 ET` | EODHD / FMP |",
    "| 13 | **Pelacak 44 ETF Global/EM & Arus Mingguan ICI** | 30 ETF inti lintas aset + **14 ETF Global/FX/EM** (`FXE`, `FXY`, `FXB`, `FXA`, `FXI`, `KWEB`, `MCHI`, `EEM`, `EZU`, `EWJ`, `EWG`, `EWU`, `EWA`, `EWC`) dipadukan dengan Arus Gabungan Mingguan Reksa Dana & ETF Resmi ICI (`ICI:FLOW_*`) | FMP / ICI |",
    "| 14 | **Form 13F Crowding, Kalibrasi SLV & Armada Sanksi OFAC** | Konsentrasi Top-10 SPY/QQQ, kalibrasi bayangan SLV 14-hari, kepadatan Put/Call SEC Form 13F, kapal tanker sanksi OFAC SDN, kuota & jam bursa | FMP / SEC / OFAC / EODHD |",
  ].join("\n")
}

export function buildDataCatalogPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Tier 0–2 Source Hierarchy & Release Lags" : "Hierarki Sumber Tier 0–2 & Jeda Publikasi",
    description: isEn
      ? "Primary official Tier-0 agencies across 30+ providers, Tier-1 cross-validation feeds, Tier-2 secondary market telemetry, 1,271 live active series (1,200+) across 28 raw domains, and publication lags."
      : "Sumber resmi primer Tier-0 lintas 30+ penyedia, validasi silang Tier-1, telemetri pasar sekunder Tier-2, 1.271 seri aktif live (1.200+) lintas 28 domain mentah, dan jeda publikasi.",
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
    ? "ΦARK WATCH tracks **1,271 live active macroeconomic, liquidity, global central-bank (8 G8 / 39 Global CBs + 13/13 official CB RSS feeds), capital-flow, positioning, options-GEX, crypto-derivatives, physical-commodity, equity-structure, and corporate-cycle series (1,200+)** across **28 raw institutional domains** and **30+ official and institutional providers**, governed by a strict Tier 0–2 source hierarchy. [Browse all 1,271 live series in the ΦARK WATCH Data Catalog ↗](https://watch.srikresna.tech/?page=catalog)"
    : "ΦARK WATCH memantau **1.271 seri aktif live makroekonomi, likuiditas, bank sentral global (8 CB G8 / 39 CB Global + 13/13 umpan RSS resmi CB), arus modal, positioning, GEX opsi, derivatif kripto, komoditas fisik, struktur ekuitas, dan siklus korporasi (1.200+)** lintas **28 domain mentah institusional** dan **30+ penyedia resmi dan institusional**, diatur dalam hierarki sumber Tier 0–2 secara ketat. [Telusuri seluruh 1.271 seri live pada Katalog Data ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)"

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
