---
title: "Tier 0–2 Source Hierarchy & Release Lags"
description: "Primary official Tier-0 agencies across 30+ providers, Tier-1 cross-validation feeds, Tier-2 secondary market telemetry, 1,271 live active series (1,200+) across 28 raw domains, and publication lags."
---

ΦARK WATCH tracks **1,271 live active macroeconomic, liquidity, global central-bank (8 G8 / 39 Global CBs + 13/13 official CB RSS feeds), capital-flow, positioning, options-GEX, crypto-derivatives, physical-commodity, equity-structure, and corporate-cycle series (1,200+)** across **28 raw institutional domains** and **30+ official and institutional providers**, governed by a strict Tier 0–2 source hierarchy. [Browse all 1,271 live series in the ΦARK WATCH Data Catalog ↗](https://watch.srikresna.tech/?page=catalog)

## Tier-0 · Official Central Banks, Regulators & Statistical Agencies

Primary ground truth for all macro prints, sovereign yield curves, central bank balance sheets, fiscal auctions, COT positioning, Reg SHO short volume, and insider filings.

| Provider | Datasets Covered |
|---|---|
| **Federal Reserve Board (federalreserve.gov)** | EBP, GZ Spread, FCI-G 1Y/3Y, FOMC SEP/Minutes/PressConf, Beige Book, SLOOS, SCOOS, FSR |
| **Federal Reserve Bank of New York (newyorkfed.org)** | SOMA CUSIP/Agency, Desk Ops, Primary Dealers, SOFR/EFFR, ACM Term Premia, HLW/LW r*, MCT, GSCPI, HHDC, SCE, Empire Mfg |
| **FRED & ALFRED (St. Louis Fed)** | DGS1MO/3MO/6MO/1/2/10/30, DFII5/10/20/30, CPI/PCE, CFNAI, Sahm, ICSA/CCSA, WALCL, WRESBAL, RRP, ANFCI, H.10 FX, CB Liquidity Swaps (FRED:SWPT), AFE/EME Dollar (DTWEXAFEGS, DTWEXEMEGS), Weekly Economic Index (FRED:WEI), St. Louis Fed Economic News Index (FRED:STLENI), Dallas Fed Mfg (FRED:BACTSAMFRBDAL), HY CCC & BB OAS (FRED:BAMLH0A3HYC, FRED:BAMLH0A1HYBB -> DIY:HY_CCC_BB_SPREAD 252D z-window), Industrial/Freight + 9 Class-A First-Print Vintages |
| **Regional Federal Reserve Banks (Richmond Fed & Kansas City Fed)** | Monthly District Manufacturing Surveys (RICHMOND:MFG_COMPOSITE, NEW_ORDERS, SHIPMENTS, EMPLOYMENT, PRICES_PAID_NSA; KCFED:MFG_COMPOSITE, NEW_ORDERS, PRICES_PAID) unified with Empire, Philly & Dallas into the 5-District Regional Fed Manufacturing Composite (DIY:REGIONAL_FED_MFG_5) |
| **Office of Financial Research (OFR · US Treasury)** | Short-Term Funding Monitor Repo Trio (Cleared Bilateral DVP, GCF & Tri-Party rates/volumes), US Money Market Fund Monitor (MMF AUM & FICC sponsored repo), and 5-category additive Financial Stress Index (FSI) |
| **US Treasury FiscalData, TIC & OFAC** | TGA Daily, Treasury Auctions (1979+), Monthly Treasury Statement (MTS) Fiscal Balance, 10Y/30Y Auction Investor Class Allotments, Monthly US Treasury TIC Foreign Official vs Private UST Holdings & Net Capital Flows including Foreign Equity, Corporate & Agency Bond Flows (slt_table1), and OFAC SDN Sanctioned Shadow Fleet Vessels & Tanker Gross Tonnage |
| **CFTC Socrata & Swaps Report, FINRA, SEC EDGAR, SAFE (PBoC)** | 31 Active CFTC COT Contracts (TFF & Disaggregated including Brent 06765T), CFTC Weekly Corporate CDS Gross/Net Notional (HY & IG), FINRA Reg SHO Dark-Pool Short Volume & DIY Constituent DIX, FINRA Monthly Margin Debt (1997–2026) & Short Interest, SEC Form 4 Insiders, and Official China Gold Reserves |
| **Investment Company Institute (ICI Weekly Flows)** | Official Weekly Combined US Mutual Fund & ETF Long-Term Estimated Flows ($M, strictly anchored to weekly table rows): ICI:FLOW_TOTAL_M, EQ_DOM_M, EQ_WORLD_M, BOND_TAXABLE_M, BOND_MUNI_M, HYBRID_M & COMMOD_M |
| **ECB Data Portal (European Central Bank)** | Full Eurosystem Excess Liquidity, AAA & Sovereign Yield Curves (Bund, BTP), Monetary Aggregate M3 YoY, Headline & Core HICP YoY, €STR, and ECB Wage Tracker (EWT: INWS, INWX, INWR) with strict Point-in-Time split separating realized history (ts <= today) from forward signed-contract guidance (ts > today) |
| **BoE IADB, UK ONS, JSDA & Japan MoF / Bank of Japan** | UK SONIA, BoE SONIA OIS Spot Curve (1M–2Y continuous log-DF SVD bootstrap), Gilt Curves, UK_BEI_10Y, Mortgage Approvals & M4; UK ONS Services CPI, Average Weekly Earnings & PSNB; JSDA Tokyo GC Repo Rate (TRR ON–1Y + specialness basis); MoF JGB 1Y–30Y Curves, Japan MoF Weekly Cross-Border Flows & FX Intervention History, BoJ Call Rate & Monetary Base YoY |
| **RBA (Australia), Bank of Canada (Valet), Swiss National Bank (SNB) & RBNZ (New Zealand)** | Official G8 short-end policy, curve, Terms of Trade & intervention feeds: RBA Statistical Tables F1/F17/I2 (RBA:FIRMM*, RBA:FZCY*, RBA:ICP_*), BoC Valet (BOC:CORRA, BOC:TARGET_RATE, BOC:GOC_2Y, BOC:BCPI_*), SNB SARON overnight (H0), forward SARON H2–H5 & Weekly Sight Deposits (SNB:SIGHT_DEPOSITS_TOTAL), and RBNZ OCR, BKBM & Commodity ToT powering the unified 8-CB G8 & 39-CB Global Policy Matrix plus 13/13 official CB RSS feeds |
| **BIS SDMX v2 & OECD SDMX (terminal inspection tool)** | BIS Global Liquidity Indicators (GLI USD/EUR/JPY), Real Effective Exchange Rates (REER US/EU/JP/CN/GB), Credit-to-GDP Gaps, Debt Service Ratios (DSR), Exact Biggs–Mayer–Pick (2010) China Credit Impulse combining WS_TC XDC stock (GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC) & % GDP ratio (770) into DIY:CN_CREDIT_IMPULSE_GDP_PCT, plus OECD Monthly Composite Leading Indicators (terminal inspection tool) & Global Diffusion (DIY:OECD_CLI_DIFFUSION_PCT) |
| **IMF SDMX 3.0 (International Monetary Fund)** | Quarterly COFER Global FX Reserve Shares (USD, EUR, JPY, GBP, CNY) and Monthly IRFCL Official Central Bank Gold Reserves (Metric Tonnes) |
| **US Energy Information Administration (EIA API v2)** | 15 live weekly petroleum, natural gas & global energy series: Commercial Crude, Cushing, Strategic Petroleum Reserve (WCSSTUS1), Gasoline, Distillates, Working Natural Gas Storage, WPSR US Output/Refinery Utilization/Exports/Demand, and STEO Global Oil Balance & OPEC Spare Capacity (strict PIT cutoff) |

## Tier-1 · Paid Providers (Cross-Validation, Failover & Unique Endpoints)

Used for cross-validation, redundant failover, and structured endpoints unavailable from free official APIs (economic/earnings calendars, weekly CMDI, curated EOD prices).

| Provider | Datasets Covered |
|---|---|
| **EODHD** | Corporate Market Distress Index (CMDI 2005+), Funding Stress Spreads, Baltic Dry Index, EOD Metals/FX/Crypto Prices, 10-Nation Sovereign CDS & Risk Premia (EODHD:SOV_CDS_*, SOV_RISK_PREM_*), 8 Extended Sovereign.GBOND 2Y/30Y Curves (CN2Y, CN30Y, CH2Y, DE2Y, IT2Y, FR2Y, UK2Y, JP2Y), 28 G8 FX Pairs & CNY Crosses, 22-Economy Multi-Country Economic Surprise Calendar (ESI:* + China NBS/Caixin PMI & TSF CAL_CN:* + Tokyo Core CPI CAL_JP:TOKYO_CORE_CPI_YOY), and 11-Sector NTM EPS Revision Breadth & Momentum |
| **Financial Modeling Prep (FMP)** | Economic & Earnings Calendars, COT Cross-Validation, Recession Probabilities (Chauvet–Piger), EOD Equity/Index Prices, Top-50 S&P 500 Cap-Weighted Forward NTM P/E & Forward ERP (vs 10Y & DFII10), Sell-Side Consensus Upgrade Diffusion & Implied Upside, 44 Cross-Asset & Global/FX/EM ETF Flows (incl. 14 Global/EM ETFs: FXE, FXY, FXB, FXA, FXI, KWEB, MCHI, EEM, EZU, EWJ, EWG, EWU, EWA, EWC), and Intraday 08:30 / 14:00 ET Event Jump Decomposition |

## Tier-2 · Gray-Zone & Secondary (Strictly Degradable: Never Sole Headline Basis)

Subject to bot protection or markup drift; pipelines must degrade gracefully and these feeds must never be the sole basis of any brief or verdict.

| Provider | Datasets Covered |
|---|---|
| **CME Group & QuikStrike** | Futures Settlements, VOI Totals, Per-Strike Options PCR/MaxPain, Black-76 Dealer GEX across 16 CME Products including 6 CME FX Options Surfaces (EUU/6E, JPU/6J, GBU/6B, ADU/6A, CAU/6C, CHU/6S), CVOL 20-Product Surface, and FedWatch Cross-Check |
| **Farside Investors, CNN Fear & Greed, Yahoo Finance, LBMA/LME** | Spot BTC/ETH ETF Flows, Retail Contrarian Sentiment, MOVE Bond Vol & EOD Price Fallback, London Vault & LME Monthly Copper Stocks |
| **CFETS (China Foreign Exchange Trade System)** | Daily Official USD/CNY Central Parity Fixing (CFETS:USDCNY_FIX), Fixing-vs-Spot Divergence (DIY:CNY_FIX_SPOT_DIV_PIPS), and Offshore-Onshore CNH − CNY Basis (DIY:CNH_CNY_BASIS_PIPS); strictly degradable Tier-2 telemetry |
| **Zillow Research (US Observed Rent Index · ZORI)** | Monthly National US Zillow Observed Rent Index (ZILLOW:US_ZORI, ZILLOW:US_ZORI_YOY_PCT, ZILLOW:US_ZORI_3M_ANN_PCT), serving as a verified 9–12 month leading indicator for US CPI Shelter inflation |
| **Deribit Public v2** | BTC & ETH Options Surface: 30D DVOL, 25-Delta Risk-Reversal Skew (7D/30D/90D), Term Slopes (30D−7D, 90D−30D), Open Interest Max Pain & Linear 30D Volatility Risk Premium (VRP) |
| **Coin Metrics Community v4** | BTC & ETH On-Chain Valuation & Network Cycles: MVRV Ratio (365D Z-Score), Active Addresses, HashRate, Puell Multiple, Hash Ribbons & % Supply on Exchanges |
| **COMEX Daily Stocks & Delivery Notices (CME Group)** | Daily Registered vs Eligible Physical Warehouse Stocks for Gold, Silver, and Copper plus COMEX/NYMEX MTD Issues & Stops Delivery Notices |
| **Hyperliquid, DeFiLlama, Ultrasound, Blobscan, Mempool & Alternative.me** | Multi-Venue Perpetual Funding (BinPerp, BybitPerp, HlPerp + COMPOSITE), ETH & L2 TVL/Fees/DEX/Lido stETH APR, ETH Supply Burn, L2 Blob Fees, BTC Mempool/Difficulty & Crypto Fear & Greed |
| **Baker Hughes, Yale Shiller, TSMC, Kalshi & Polymarket** | Weekly North America Oil & Gas Rig Counts, Yale Shiller CAPE & Excess CAPE Yield (1871–2026), TSMC Monthly Semiconductor Revenue YoY, and Macro Prediction-Market Event Probabilities |
| **OKX Public Derivatives Feed** | BTC & ETH Perpetual Funding Rates, Open Interest, Mark-Index Basis, Order-Book Imbalance & Public Liquidations |
| **GDELT 2.0 Global Event & Knowledge Graph** | 15-Minute Global Geopolitical Events, Mentions & Media Tone Telemetry (Degradable Narrative Context) |

## Institutional Global Macro, Capital-Flow & Derivatives Expansion (1,271 Active Series · 1,200+ · 28 Raw Domains · 30+ Providers)

The institutional data architecture spans **1,271 live active series (1,200+)** across **28 queryable raw institutional domains**, **5 Institutional Desks**, **39 IMPACT assets**, and **30+ official central banks, statistical agencies, and institutional market feeds** — including the full **I-101 & I-102 expansion** across 8 G8 / 39 Global central banks, 13/13 official CB RSS feeds, 16 Macro Fair-Value anchors, 7-pair XCCY CIP curves, CME FX options GEX, 22-economy multi-country surprises, corporate forward valuation, and global ETF flows:

| Institutional Desk | Analytical Coverage & Canonical Mirrored Series | Primary Official / Institutional Providers |
|---|---|---|
| **1. Treasury Plumbing, Vol & Equity Structure** | CBOE `VVIX`, `COR1M`, `COR3M`, `RVX`, `VIX1D`, `VXD`, `DSPX` & Daily Options Put/Call; OFR STFM Repo Trio, `MMF` & `FSI`; NY Fed Primary Dealers (`PD:*`); FiscalData `MTS` & 10Y/30Y allotments; FRED `WEI`, `STLENI`, `BACTSAMFRBDAL`, `HY CCC−BB` (`BAMLH0A3HYC`/`BAMLH0A1HYBB`); **5-District Regional Fed Mfg** (`RICHMOND:*`, `KCFED:*`, `DIY:REGIONAL_FED_MFG_5`); **Zillow ZORI** (`ZILLOW:US_ZORI*`); **ICI Weekly Flows** (`ICI:FLOW_*`); FINRA Margin Debt, DIY `DIX` & Buyback Blackout; Yale Shiller CAPE/ECY; TSMC Revenue | CBOE, OFR, NY Fed, Richmond Fed, KC Fed, US Treasury FiscalData, ICI, Zillow, FINRA, Yale Shiller, FRED |
| **2. Global Dollar, 7-Pair XCCY CIP & Sovereign Flows** | **7-Pair XCCY CIP Basis** (`XCCY:EURUSD_3M`, `GBPUSD_3M`, `USDJPY_3M`, `AUDUSD_3M`, `USDCAD_3M`, `USDCHF_3M`, `NZDUSD_3M`); **ECB Wage Tracker EWT** strict PIT split (`ECB:EWT_*`); **6 CME FX Options GEX surfaces** (`EUU`, `JPU`, `GBU`, `ADU`, `CAU`, `CHU`); **CFETS CNY Fix** (`CFETS:USDCNY_FIX`, `DIY:CNY_FIX_SPOT_DIV_PIPS`); **22-Economy Multi-Country ESI & Relative Spreads** (`ESI:*`, `CAL_CN:*`, `CAL_JP:TOKYO_CORE_CPI_YOY`); **10-Nation Sovereign CDS** & **8 Extended `.GBOND` 2Y/30Y**; UK ONS, Japan MoF, TIC, BIS SDMX v2, IMF `COFER`/`IRFCL` | Fed, ECB, BoE IADB, BoJ/JSDA/MoF, CME Group, CFETS, BIS SDMX v2, IMF SDMX 3.0, EODHD |
| **3. G8 FX & Central Banks Desk (I-102)** | **8-CB G8 Short-End Pricing Matrix** (`CBWATCH:*`: Fed, ECB, BoE SONIA OIS log-DF SVD, BoJ JSDA TRR, RBA F1/F17, BoC Valet CORRA/2Y, SNB forward SARON H2–H5, **RBNZ OCR/BKBM**) + **39 Global CB Policy Matrix** + **13/13 official CB RSS feeds**; **16 Macro Fair-Value anchors**; 5-mode 8×8 heatmap across **28 G8 FX pairs** (`DOL`/`HML_FX` carry Z); SNB Weekly Sight Deposits (`SNB:SIGHT_DEPOSITS_TOTAL`); Commodity ToT (`RBA I2`, `BoC BCPI`, `RBNZ ToT`); Anti-Epps 10×11 spillover & `RQ-09b` Carry-Crash Veto | Fed, ECB, BoE, BoJ/MoF, RBA, BoC Valet, SNB, RBNZ, BIS SDMX v2 |
| **4. Crypto Institutional (Deribit, Hyperliquid & On-Chain)** | Mirrored `DERIBIT:*` BTC/ETH `DVOL`, 25-delta skew, term slopes, OI Max Pain & 30D VRP; Hyperliquid multi-venue funding (`BinPerp`/`BybitPerp`/`HlPerp`); Mirrored `STABLE:*` Fiat Dry Powder vs `USDe`; Coin Metrics `MVRV`, `Puell Multiple`, `Hash Ribbons` & `% Supply on Exchanges`; DeFiLlama ETH/L2 TVL/Fees/DEX/Lido stETH APR; Ultrasound Burn, Blobscan, Mempool, Alternative.me F&G & DIY CME Crypto Basis vs SOFR | Deribit Public v2, Hyperliquid, DeFiLlama, Coin Metrics Community v4, Ultrasound, Blobscan, Mempool, CME, OKX |
| **5. Physical Commodities, Positioning & Derivatives** | Mirrored `COT:*` across **31 active CFTC COT contracts** (incl. Brent `06765T`); Mirrored `CME:*` options `RNSK`, `20D`/`60D` Basis-Momentum & Black-76 Dealer GEX (`OG`, `SO`, `HXE`, `LO`, `ES`, `NQ`, `ZN`, `BTC`, `ETH`); `COMEX:*` Registered/Eligible stocks & MTD Deliveries; **15 EIA API v2** WPSR & STEO series (`WCSSTUS1`, US Output, Refinery Util, OPEC Spare Capacity); Baker Hughes Rigs; **Exact Biggs–Mayer–Pick China Credit Impulse** (`GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC` + `770` -> `DIY:CN_CREDIT_IMPULSE_GDP_PCT`) & **OECD CLI Diffusion** (`DIY:OECD_CLI_DIFFUSION_PCT`) | CFTC Socrata, CME Group, COMEX Daily Stocks, EIA API v2, Baker Hughes, BIS SDMX v2, OECD |

## Structured Sovereign, Credit, Corporate & Global Flow Datasets (14 Datasets)

Complementary structured analytical datasets covering sovereign fixed income, sovereign CDS, forward corporate valuation, 11-sector EPS revisions, multi-country surprises, 44-ETF global flows, and sanctions telemetry:

| # | Analytical Dataset | Coverage & Key Series | Primary Source |
|---:|---|---|---|
| 1 | **Extended G10 & China Sovereign Yield Curves (20 Series)** | 2Y, 10Y & 30Y yields across DE, JP, UK, AU, CA, CH, IT, FR & CN including 8 extended short/long nodes (`EODHD:GBOND_CN2Y`, `CN30Y`, `CH2Y`, `DE2Y`, `IT2Y`, `FR2Y`, `UK2Y`, `JP2Y`) + full 2s10s slopes & 6 FX crosses (`USDCNY`, `USDCNH`, `EURGBP`, `AUDJPY`, `USDCAD`, `USDCHF`) | EODHD / Official Curves |
| 2 | **10-Nation Sovereign CDS Spreads & Risk Premia** | Sovereign credit default spreads (bps), country risk premia (%) & ratings across US, DE, IT, FR, GB, JP, CN, AU, CA, CH (`EODHD:SOV_CDS_*`, `EODHD:SOV_RISK_PREM_*`) plus `IT−DE`, `FR−DE`, `CN−US` CDS spreads | EODHD |
| 3 | **BIS Real Residential Property Prices YoY** | Real housing price growth across major economies (`EODHD:RE_REAL_YOY_US`, `DE`, `UK`, `JP`, `AU`, `CA`, `FR`, `IT`, `CH`, `CN`) | BIS / EODHD |
| 4 | **US Treasury HQM Corporate Bond Curve (1984+)** | 40-year AAA–A corporate par curve (`EODHD:HQM_PAR_2Y`, `HQM_PAR_10Y`, `HQM_PAR_20Y`, `HQM_PAR_30Y`) & 10Y spread vs DGS10 | US Treasury / EODHD |
| 5 | **CFTC Swaps Report Corporate CDS Aggregates** | Weekly HY & IG gross/net notional ($B) and top referenced credit entities | CFTC Swaps Report |
| 6 | **US Retail Liquidity Plumbing & Output Gap** | Retail Money Market Funds (`FMP:RETAIL_MONEY_FUNDS`), Commercial Bank CC APR (`FMP:CC_APR_BANKS`), Nominal vs Potential GDP (`FMP:NOMINAL_GDP`, `FMP:NOMINAL_POTENTIAL_GDP`) | FMP / Fed / CBO |
| 7 | **Top-50 Forward NTM ERP & Sell-Side Consensus** | Cap-weighted S&P 500 Top-50 Forward NTM P/E, Forward ERP vs 10Y & DFII10, EPS analyst dispersion, sell-side upgrade diffusion, and implied price-target upside | FMP |
| 8 | **11-Sector GICS Rotation & NTM EPS Revisions** | Daily 1D/5D/20D returns, P/E multiples, Cyclical-vs-Defensive 20D z-score, plus 11-sector (`XLK..XLC`) 30D EPS revision breadth & 30D/90D momentum | FMP / EODHD |
| 9 | **Corporate Solvency, Buybacks & AI CapEx** | Non-financial Altman Z-Score distress share, S&P 500 TTM buybacks, Hyperscaler AI CapEx TTM & YoY growth, and S&P 500 Greater China geographic revenue exposure | FMP |
| 10 | **Bellwether Earnings-Call Transcripts NLP** | Quarterly management tone score, hawkish/dovish balance, and theme frequencies (tariffs, AI CapEx, margins, recession, pricing power) | FMP |
| 11 | **Extended Equity Breadth (SPX vs NDX100 & Bulk)** | S&P 500 vs Nasdaq-100 `% >50/200 DMA`, 52W Highs/Lows, Top-10 market-cap share, and consolidated US exchange bulk breadth | FMP |
| 12 | **Multi-Country ESI (22 Economies) & China/Tokyo Mirrors** | Country-partitioned Economic Surprise Indices across **22 economies** (`ESI:US`, `EU`, `GB`, `JP`, `AU`, `CN`, `CA`, `CH`, `NZ`, plus major EM/DM calendars), relative spreads (`ESI_US − ESI_X`), China NBS/Caixin PMI & TSF (`CAL_CN:*`), Tokyo Core CPI (`CAL_JP:TOKYO_CORE_CPI_YOY`), and intraday `08:30/14:00 ET` jump stats | EODHD / FMP |
| 13 | **44-ETF Global/EM Flow Tracker & ICI Weekly Flows** | Cross-asset 30 core ETFs + **14 Global/FX/EM ETFs** (`FXE`, `FXY`, `FXB`, `FXA`, `FXI`, `KWEB`, `MCHI`, `EEM`, `EZU`, `EWJ`, `EWG`, `EWU`, `EWA`, `EWC`) paired with official ICI Weekly Combined Mutual Fund & ETF Flows (`ICI:FLOW_*`) | FMP / ICI |
| 14 | **Form 13F Crowding, SLV Calibration & OFAC Shadow Fleet** | SPY/QQQ Top-10 concentration, 14-day SLV shadow calibration, SEC Form 13F ETF Put/Call crowding, OFAC SDN sanctioned tankers & gross tonnage, quota & exchange hours | FMP / SEC / OFAC / EODHD |

## Historical Data Governance Policy

- **Permanent Historical Analytical Records**: Official macro observations, end-of-day instrument prices, scheduled economic releases, derived regime scores, and curated asset intelligence are preserved permanently in append-only fashion so every historical reading remains reproducible.
- **High-Frequency Raw Feed Rotation**: High-churn intraday orderbook snapshots, global event firehoses, and raw news envelopes rotate on short retention windows once distilled into structured indicators.

## Official Publication Lag Schedule

| Series ID | Lag |
|---|---:|
| `GLOBAL:BIS_CREDIT_GAP_US` | 240 days |
| `GLOBAL:BIS_CREDIT_GAP_AU` | 180 days |
| `GLOBAL:BIS_CREDIT_GAP_CA` | 180 days |
| `GLOBAL:BIS_CREDIT_GAP_CH` | 180 days |
| `GLOBAL:BIS_CREDIT_GAP_GB` | 180 days |
| `NYFED:HLW_RSTAR` | 150 days |
| `FRED:DRTSCILM` | 135 days |
| `FRED:GDPNOW` | 120 days |
| `BOC:BOS_INDICATOR` | 90 days |
| `SNB:FX_INTERVENTION_QTR_CHF` | 90 days |
| `FRED:CFNAIMA3` | 60 days |
| `FRED:DALLAS_TRIM_12M` | 60 days |
| `FRED:PCEPILFE` | 60 days |
| `FRED:NEWORDER` | 56 days |
| `ECB:BLS_CORP_TIGHTENING` | 45 days |
| `FEDBOARD:EBP` | 45 days |
| `FEDBOARD:EBP_RECPROB` | 45 days |
| `FEDBOARD:GZ_SPREAD` | 45 days |
| `FRED:CPIAUCSL` | 45 days |
| `RBNZ:COMMODITY_TOT_IDX` | 45 days |
| `FRED:SAHMREALTIME` | 37 days |
| `CLEVE:EXPINF_1Y` | 35 days |
| `FRED:JPNASSETS` | 35 days |
| `NYFED:MCT` | 35 days |
| `RBA:CPI_TRIMMED_MEAN_YOY` | 35 days |
| `RBA:CPI_WEIGHTED_MEDIAN_YOY` | 35 days |
| `RBA:CPI_YOY` | 35 days |
| `RBA:WPI_YOY` | 35 days |
| `RBNZ:CPI_NONTRADABLE_YOY` | 35 days |
| `RBNZ:CPI_YOY` | 35 days |
| `RBNZ:INFL_EXP_2Y` | 35 days |
| `ECB:EUROSTAT_UNEMP` | 32 days |
| `ECB:CES_INFL_1Y` | 30 days |
| `ECB:CES_INFL_3Y` | 30 days |
| `GLOBAL:BIS_REER_AU` | 30 days |
| `GLOBAL:BIS_REER_CA` | 30 days |
| `GLOBAL:BIS_REER_CH` | 30 days |
| `GLOBAL:BIS_REER_NZ` | 30 days |
| `RBNZ:BALANCE_SHEET_TOTAL` | 25 days |
| `RBNZ:FX_RESERVES_NZD` | 25 days |
| `SNB:BALANCE_SHEET_TOTAL` | 25 days |
| `SNB:FX_RESERVES_CHF` | 25 days |
| `BOC:BCPI_ENERGY` | 21 days |
| `BOC:BCPI_EX_ENERGY` | 21 days |
| `BOC:BCPI_TOTAL` | 21 days |
| `BOC:CPI_COMMON` | 21 days |
| `BOC:CPI_HEADLINE` | 21 days |
| `BOC:CPI_MEDIAN` | 21 days |
| `BOC:CPI_TRIM` | 21 days |
| `EODHD:CMDI` | 21 days |
| `ABS:AU_UNEMP_RATE` | 20 days |
| `FEDBOARD:FCIG_1YR` | 20 days |
| `FEDBOARD:FCIG_3YR` | 20 days |
| `MOF_BOJ:BOJ_JGB_HOLDINGS` | 15 days |
| `MOF_BOJ:TANKAN_LARGE_MFG_DI` | 15 days |
| `MOF_BOJ:TANKAN_LARGE_NONMFG_DI` | 15 days |
| `RBA:ICP_BASE_USD` | 15 days |
| `RBA:ICP_BULK_USD` | 15 days |
| `RBA:ICP_RURAL_USD` | 15 days |
| `RBA:ICP_TOTAL_USD` | 15 days |
| `FRED:CCSA` | 12 days |
| `FRED:TOTBKCR` | 8 days |
| `FRED:TOTLL` | 8 days |
| `FRED:DEXJPUS` | 7 days |
| `FRED:DEXUSEU` | 7 days |
| `GEO:GPRD` | 7 days |
| `FRED:ANFCI` | 5 days |
| `FRED:ICSA` | 5 days |
| `FRED:ECBASSETSW` | 4 days |
| `BOC:BALANCE_SHEET_TOTAL` | 3 days |
| `FRED:DEXCHUS` | 3 days |
| `GLOBAL:BOE_APF_GILTS` | 3 days |
| `RBA:BALANCE_SHEET_TOTAL` | 3 days |
| `RBA:ES_BALANCES` | 3 days |
| `SNB:SIGHT_DEPOSITS_DOMESTIC` | 3 days |
| `SNB:SIGHT_DEPOSITS_TOTAL` | 3 days |
| `BOC:GOC_10Y` | 1 day |
| `BOC:GOC_2Y` | 1 day |
| `BOC:GOC_3Y` | 1 day |
| `BOC:GOC_5Y` | 1 day |
| `BOC:GOC_7Y` | 1 day |
| `BOC:GOC_LONG` | 1 day |
| `EODHD:FS_EFFR_SOFR` | 1 day |
| `EODHD:FS_EFFR_TARGET_MID` | 1 day |
| `EODHD:FS_OBFR_EFFR` | 1 day |
| `EODHD:FS_SOFR_TARGET_LOWER` | 1 day |
| `EODHD:FS_TARGET_UPPER_SOFR` | 1 day |
| `EODHD:FS_TGCR_BGCR` | 1 day |
| `FISCAL:TGA_DAILY` | 1 day |
| `FRED:BAMLH0A0HYM2` | 1 day |
| `FRED:COMPOUT` | 1 day |
| `FRED:DCPF3M` | 1 day |
| `FRED:DEXCAUS` | 1 day |
| `FRED:DEXSZUS` | 1 day |
| `FRED:DEXUSAL` | 1 day |
| `FRED:DEXUSNZ` | 1 day |
| `FRED:DFF` | 1 day |
| `FRED:DTWEXBGS` | 1 day |
| `FRED:RRPONTSYD` | 1 day |
| `FRED:SOFR` | 1 day |
| `FRED:WALCL` | 1 day |
| `FRED:WRESBAL` | 1 day |
| `GLOBAL:POLICY_BOC` | 1 day |
| `GLOBAL:POLICY_BOJ` | 1 day |
| `GLOBAL:POLICY_RBA` | 1 day |
| `GLOBAL:POLICY_RBNZ` | 1 day |
| `GLOBAL:POLICY_SNB` | 1 day |
| `GLOBAL:UK_BEI_5Y` | 1 day |
| `GLOBAL:YIELD_2Y_DE` | 1 day |
| `GLOBAL:YIELD_2Y_UK` | 1 day |
| `NYFED:ACMTP10` | 1 day |
| `OFR:FSI_TOTAL` | 1 day |
| `RBA:ACGB_10Y` | 1 day |
| `RBA:ACGB_2Y` | 1 day |
| `RBA:ACGB_3Y` | 1 day |
| `RBA:ACGB_5Y` | 1 day |
| `RBA:INDEXED_10Y` | 1 day |
| `RBA:TWI` | 1 day |
| `RBNZ:BKBM_30D` | 1 day |
| `RBNZ:BKBM_60D` | 1 day |
| `RBNZ:BKBM_90D` | 1 day |
| `RBNZ:NZGB_10Y` | 1 day |
| `RBNZ:NZGB_1Y` | 1 day |
| `RBNZ:NZGB_2Y` | 1 day |
| `RBNZ:NZGB_5Y` | 1 day |
| `RBNZ:OCR` | 1 day |
| `RBNZ:ON_CASH_RATE` | 1 day |
| `RBNZ:SWAP_10Y` | 1 day |
| `RBNZ:SWAP_1Y` | 1 day |
| `RBNZ:SWAP_2Y` | 1 day |
| `RBNZ:SWAP_5Y` | 1 day |
| `SNB:CONFED_10Y` | 1 day |
| `SNB:CONFED_1Y` | 1 day |
| `SNB:CONFED_20Y` | 1 day |
| `SNB:CONFED_2Y` | 1 day |
| `SNB:CONFED_30Y` | 1 day |
| `SNB:CONFED_5Y` | 1 day |
| `CBOE:SKEW` | 0 days |
| `CBOE:VIX6M` | 0 days |
| `CBOE:VIX9D` | 0 days |
| `FRED:DFII10` | 0 days |
| `FRED:DGS10` | 0 days |
| `FRED:DGS2` | 0 days |
| `FRED:DPCREDIT` | 0 days |
| `FRED:ECBDFR` | 0 days |
| `FRED:GVZCLS` | 0 days |
| `FRED:IORB` | 0 days |
| `FRED:OVXCLS` | 0 days |
| `FRED:T10Y3M` | 0 days |
| `FRED:VIXCLS` | 0 days |
| `FRED:VXNCLS` | 0 days |
| `FRED:VXVCLS` | 0 days |
| `GLOBAL:POLICY_BOE` | 0 days |
| `GLOBAL:YIELD_2Y_JP` | 0 days |
| `NYFED:SRF_TOTAL` | 0 days |
| `YAHOO:MOVE` | 0 days |
