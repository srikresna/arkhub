---
title: "Tier 0–2 Source Hierarchy & Release Lags"
description: "Primary official Tier-0 agencies across 30+ providers, Tier-1 cross-validation feeds, Tier-2 secondary market telemetry, 900+ live active series across 25 raw domains, and publication lags."
---

ΦARK WATCH tracks **900+ live active macroeconomic, liquidity, global capital-flow, positioning, crypto-derivatives, physical-commodity, equity-structure, and corporate-cycle series** across **25 raw institutional domains** and **30+ free official and institutional providers** (I-098 cross-asset expansion), governed by a strict Tier 0–2 source hierarchy. [Browse all 900+ live series in the ΦARK WATCH Data Catalog ↗](https://watch.srikresna.tech/?page=catalog)

## Tier-0 · Official Central Banks, Regulators & Statistical Agencies

Primary ground truth for all macro prints, sovereign yield curves, central bank balance sheets, fiscal auctions, COT positioning, Reg SHO short volume, and insider filings.

| Provider | Datasets Covered |
|---|---|
| **Federal Reserve Board (federalreserve.gov)** | EBP, GZ Spread, FCI-G 1Y/3Y, FOMC SEP/Minutes/PressConf, Beige Book, SLOOS, SCOOS, FSR |
| **Federal Reserve Bank of New York (newyorkfed.org)** | SOMA CUSIP/Agency, Desk Ops, Primary Dealers, SOFR/EFFR, ACM Term Premia, HLW/LW r*, MCT, GSCPI, HHDC, SCE, Empire Mfg |
| **FRED & ALFRED (St. Louis Fed)** | DGS2/10/30, DFII5/10/20/30, CPI/PCE, CFNAI, Sahm, ICSA/CCSA, WALCL, WRESBAL, RRP, ANFCI, H.10 FX, CB Liquidity Swaps (`FRED:SWPT`), AFE/EME Dollar (`DTWEXAFEGS`, `DTWEXEMEGS`), Industrial/Freight (`IPG3344S`, `TSIFRGHT`, `RAILFRTCARLOADS`, `TCU`, `ISRATIO`) + 9 Class-A First-Print Vintages |
| **Office of Financial Research (OFR · US Treasury)** | Short-Term Funding Monitor Repo Trio (Cleared Bilateral DVP, GCF & Tri-Party rates/volumes), US Money Market Fund Monitor (MMF AUM & FICC sponsored repo), and 5-category additive Financial Stress Index (FSI) |
| **US Treasury FiscalData, TIC & OFAC** | TGA Daily, Treasury Auctions (1979+), Monthly Treasury Statement (MTS) Fiscal Balance, 10Y/30Y Auction Investor Class Allotments, Monthly US Treasury TIC Foreign Official vs Private UST Holdings & Net Capital Flows including Foreign Equity, Corporate & Agency Bond Flows (`slt_table1`), and OFAC SDN Sanctioned Shadow Fleet Vessels & Tanker Gross Tonnage |
| **CFTC Socrata & Swaps Report, FINRA, SEC EDGAR, SAFE (PBoC)** | 31 Active CFTC COT Contracts (TFF & Disaggregated including Brent `06765T`), CFTC Weekly Corporate CDS Gross/Net Notional (HY & IG), FINRA Reg SHO Dark-Pool Short Volume & DIY Constituent DIX, FINRA Monthly Margin Debt (1997–2026) & Short Interest, SEC Form 4 Insiders, and Official China Gold Reserves |
| **ECB Data Portal (European Central Bank)** | Full Eurosystem Excess Liquidity, AAA & Sovereign Yield Curves (Bund, BTP), Monetary Aggregate M3 YoY, Headline & Core HICP YoY, and €STR |
| **BoE IADB, UK ONS, JSDA & Japan MoF / Bank of Japan** | UK SONIA, BoE SONIA OIS Spot Curve (1M–2Y continuous compounding), Gilt Curves, `UK_BEI_10Y`, Mortgage Approvals & M4 Broad Money; UK ONS Services CPI, Average Weekly Earnings & PSNB; JSDA Tokyo GC Repo Rate (TRR ON–1Y); MoF JGB 1Y–30Y Curves, Japan MoF Weekly Cross-Border Securities Flows & Historical FX Intervention Operations, BoJ Call Rate & Monetary Base YoY |
| **BIS SDMX v2 & OECD SDMX (CLI)** | BIS Global Liquidity Indicators (GLI USD/EUR/JPY), Real Effective Exchange Rates (REER US/EU/JP/CN/GB), Credit-to-GDP Gaps, China Private Non-Financial Credit-to-GDP (`WS_TC` v2.0 Credit Impulse), Debt Service Ratios (DSR), Policy Rates, and OECD Monthly Composite Leading Indicators (`CLI` for USA, CHN, GBR, JPN, G20, G4E) |
| **IMF SDMX 3.0 (International Monetary Fund)** | Quarterly COFER Global FX Reserve Shares (USD, EUR, JPY, GBP, CNY) and Monthly IRFCL Official Central Bank Gold Reserves (Metric Tonnes) |
| **US Energy Information Administration (EIA API v2)** | 15 live weekly petroleum, natural gas & global energy series: Commercial Crude, Cushing, Strategic Petroleum Reserve (`WCSSTUS1`), Gasoline, Distillates, Working Natural Gas Storage, WPSR US Output/Refinery Utilization/Exports/Demand, and STEO Global Oil Balance & OPEC Spare Capacity (strict PIT cutoff) |

## Tier-1 · Paid Providers (Cross-Validation, Failover & Unique Endpoints)

Used for cross-validation, redundant failover, and structured endpoints unavailable from free official APIs (economic/earnings calendars, weekly CMDI, curated EOD prices).

| Provider | Datasets Covered |
|---|---|
| **EODHD** | Corporate Market Distress Index (CMDI 2005+), Funding Stress Spreads, Baltic Dry Index, EOD Metals/FX/Crypto Prices |
| **Financial Modeling Prep (FMP)** | Economic & Earnings Calendars, COT Cross-Validation, Recession Probabilities (Chauvet–Piger), EOD Equity/Index Prices |

## Tier-2 · Gray-Zone & Secondary (Strictly Degradable: Never Sole Headline Basis)

Subject to bot protection or markup drift; pipelines must degrade gracefully and these feeds must never be the sole basis of any brief or verdict.

| Provider | Datasets Covered |
|---|---|
| **CME Group & QuikStrike** | Futures Settlements, VOI Totals, Per-Strike Options PCR/MaxPain, CVOL 20-Product Surface, FedWatch Cross-Check |
| **Farside Investors, CNN Fear & Greed, Yahoo Finance, LBMA/LME** | Spot BTC/ETH ETF Flows, Retail Contrarian Sentiment, MOVE Bond Vol & EOD Price Fallback, London Vault & LME Monthly Copper Stocks |
| **Deribit Public v2** | BTC & ETH Options Surface: 30D DVOL, 25-Delta Risk-Reversal Skew (7D/30D/90D), Term Slopes (30D−7D, 90D−30D), Open Interest Max Pain & Linear 30D Volatility Risk Premium (VRP) |
| **Coin Metrics Community v4** | BTC & ETH On-Chain Valuation & Network Cycles: MVRV Ratio (365D Z-Score), Active Addresses, HashRate, Puell Multiple, Hash Ribbons & % Supply on Exchanges |
| **COMEX Daily Stocks & Delivery Notices (CME Group)** | Daily Registered vs Eligible Physical Warehouse Stocks for Gold, Silver, and Copper plus COMEX/NYMEX MTD Issues & Stops Delivery Notices |
| **Hyperliquid, DeFiLlama, Ultrasound, Blobscan, Mempool & Alternative.me** | Multi-Venue Perpetual Funding (`BinPerp`, `BybitPerp`, `HlPerp` + `COMPOSITE`), ETH & L2 TVL/Fees/DEX/Lido stETH APR, ETH Supply Burn, L2 Blob Fees, BTC Mempool/Difficulty & Crypto Fear & Greed |
| **Baker Hughes, Yale Shiller, TSMC, Kalshi & Polymarket** | Weekly North America Oil & Gas Rig Counts, Yale Shiller CAPE & Excess CAPE Yield (1871–2026), TSMC Monthly Semiconductor Revenue YoY, and Macro Prediction-Market Event Probabilities |
| **OKX Public Derivatives Feed** | BTC & ETH Perpetual Funding Rates, Open Interest, Mark-Index Basis, Order-Book Imbalance & Public Liquidations |
| **GDELT 2.0 Global Event & Knowledge Graph** | 15-Minute Global Geopolitical Events, Mentions & Media Tone Telemetry (Degradable Narrative Context) |

## Institutional Global Macro, Capital-Flow & Derivatives Expansion (I-098: 900+ Series · 25 Raw Domains · 30+ Providers)

The institutional data architecture spans **900+ live active series** across **25 queryable raw institutional domains** (adding `hyperliquid_perps`, `crypto_fundamentals`, `prediction_markets`, `equity_alt`, and `comex_deliveries`) and **30+ free official central banks, statistical agencies, and institutional market feeds**, extending coverage across four dedicated desks:

| Institutional Desk | Analytical Coverage & Canonical Mirrored Series | Primary Official / Institutional Providers |
|---|---|---|
| **1. Treasury Plumbing, Vol & Equity Structure** | CBOE `VVIX`, `COR1M`, `COR3M`, `RVX`, `VIX1D`, `VXD`, `DSPX` & Daily Options Put/Call (`PC_TOTAL`, `PC_EQUITY`, `PC_INDEX`, `PC_SPX`, `PC_DJX`, `PC_VIX`); OFR STFM Repo Trio, `MMF` & `FSI`; NY Fed Primary Dealers (`PD:*`); FiscalData `MTS` & 10Y/30Y allotments; FINRA Margin Debt (1997–2026), Short Interest, DIY Constituent `DIX` & Rule 10b-18 Buyback Blackout %; Yale Shiller CAPE & ECY; TSMC Monthly Revenue | CBOE, OFR, NY Fed, US Treasury FiscalData, FINRA, Yale Shiller, TSMC, FRED |
| **2. Global Dollar & Sovereign Capital Flows** | ECB Data Portal (Excess Liquidity, `Bund`/`BTP`, `M3`, `HICP`); BoE SONIA OIS Spot Curve, Gilts, `UK_BEI_10Y`, Mortgages & M4; UK ONS Services CPI, Wages & PSNB; JSDA Tokyo GC Repo & MoF 1Y–30Y JGBs; Japan MoF Weekly Flows, FX Intervention History & BoJ Monetary Base; `FRED:SWPT` CB Swaps; BIS SDMX v2 (`GLI`, `REER` incl. `GB`, Credit Gaps, `DSR`); US Treasury `TIC` UST, Equity, Corporate & Agency flows; IMF `COFER` & `IRFCL`; Kalshi/Polymarket macro event odds; `XCCY:*` CIP basis | BIS SDMX v2, ECB, BoE IADB, UK ONS, JSDA, Japan MoF / BoJ, US Treasury TIC, IMF SDMX 3.0, Kalshi, Polymarket |
| **3. Crypto Institutional (Deribit, Hyperliquid & On-Chain)** | Mirrored `DERIBIT:*` BTC/ETH `DVOL`, 25-delta skew, term slopes, OI Max Pain & 30D VRP; Hyperliquid multi-venue funding (`BinPerp`/`BybitPerp`/`HlPerp`); Mirrored `STABLE:*` Fiat Dry Powder vs `USDe`; Coin Metrics `MVRV`, `Puell Multiple`, `Hash Ribbons` & `% Supply on Exchanges`; DeFiLlama ETH/L2 TVL/Fees/DEX/Lido stETH APR; Ultrasound Burn, Blobscan, Mempool, Alternative.me F&G & DIY CME Crypto Basis vs SOFR | Deribit Public v2, Hyperliquid, DeFiLlama, Coin Metrics Community v4, Ultrasound, Blobscan, Mempool, CME, OKX |
| **4. Physical Commodities, Positioning & Derivatives** | Mirrored `COT:*` across **31 active CFTC COT contracts** (incl. Brent `06765T`); Mirrored `CME:*` options `RNSK` (`OG`, `SO`, `HXE`, `LO`, `ETH`) & `20D`/`60D` Basis-Momentum (`GC`, `SI`, `HG`, `CL`, `BZ`); `COMEX:*` Registered/Eligible stocks & MTD Delivery Notices; DIY Implied Metals Lease Rate & Gold–Silver Ratio; **15 EIA API v2** WPSR & STEO series (`WCSSTUS1`, US Output, Refinery Util, OPEC Spare Capacity); Baker Hughes NA Weekly Rigs; BIS China Credit Impulse (`WS_TC`) & OECD `CLI` | CFTC Socrata, CME Group, COMEX Daily Stocks, EIA API v2, Baker Hughes, BIS SDMX v2, OECD |

## Structured Sovereign, Credit, Corporate & Flow Datasets (11 Datasets)

Complementary structured analytical datasets covering sovereign fixed income, corporate solvency, equity breadth, ETF concentration, and sanctions telemetry:

| # | Analytical Dataset | Coverage & Key Series | Primary Source |
|---:|---|---|---|
| 1 | **G10 Sovereign Yield Curves & Carry Spreads** | 2Y & 10Y yields across DE, JP, UK, AU, CA, CH, IT, FR (`EODHD:GBOND_DE10Y`, `GBOND_JP10Y`, `GBOND_UK10Y`, `GBOND_AU10Y`, `GBOND_AU2Y`, `GBOND_CA10Y`, `GBOND_CA2Y`, `GBOND_CH10Y`, `GBOND_IT10Y`, `GBOND_FR10Y`) + BTP−Bund, OAT−Bund, US−AU 2Y, US−CA 2Y spreads | EODHD / Official Curves |
| 2 | **BIS Real Residential Property Prices YoY** | Real housing price growth across major economies (`EODHD:RE_REAL_YOY_US`, `DE`, `UK`, `JP`, `AU`, `CA`, `FR`, `IT`, `CH`, `CN`) | BIS / EODHD |
| 3 | **US Treasury HQM Corporate Bond Curve (1984+)** | 40-year AAA–A corporate par curve (`EODHD:HQM_PAR_2Y`, `HQM_PAR_10Y`, `HQM_PAR_20Y`, `HQM_PAR_30Y`) & 10Y spread vs DGS10 | US Treasury / EODHD |
| 4 | **CFTC Swaps Report Corporate CDS Aggregates** | Weekly HY & IG gross/net notional ($B) and top referenced credit entities | CFTC Swaps Report |
| 5 | **US Retail Liquidity Plumbing & Output Gap** | Retail Money Market Funds (`FMP:RETAIL_MONEY_FUNDS`), Commercial Bank CC APR (`FMP:CC_APR_BANKS`), Nominal vs Potential GDP (`FMP:NOMINAL_GDP`, `FMP:NOMINAL_POTENTIAL_GDP`) | FMP / Fed / CBO |
| 6 | **11-Sector GICS Rotation & Valuation** | Daily 1D/5D/20D returns, P/E multiples, industry breadth, Cyclical-vs-Defensive 20D z-score, Tech-vs-Value P/E spread, SPX ERP vs DFII10 | FMP |
| 7 | **Corporate Solvency, Buybacks & AI CapEx** | Non-financial Altman Z-Score distress share, S&P 500 TTM buybacks, Hyperscaler AI CapEx TTM & YoY growth | FMP |
| 8 | **EPS Revision Diffusion & Geographic Revenue** | Analyst upward/downward EPS revision diffusion and S&P 500 Greater China / foreign revenue exposure | FMP |
| 9 | **Bellwether Earnings-Call Transcripts NLP** | Quarterly management tone score, hawkish/dovish balance, and theme frequencies (tariffs, AI CapEx, margins, recession, pricing power) | FMP |
| 10 | **Extended Equity Breadth (SPX vs NDX100 & Bulk)** | S&P 500 vs Nasdaq-100 `% >50/200 DMA`, 52W Highs/Lows, Top-10 market-cap share, and consolidated US exchange bulk breadth | FMP |
| 11 | **30-ETF Flow Tracker, Form 13F Crowding & OFAC Shadow Fleet** | Cross-asset 30-ETF AUM & 1D/5D flows, SPY/QQQ Top-10 concentration, 14-day SLV shadow calibration, SEC Form 13F ETF Put/Call crowding, OFAC SDN sanctioned tankers & gross tonnage, EODHD quota & exchange hours | FMP / SEC / OFAC / EODHD |

## Historical Data Governance Policy

- **Permanent Historical Analytical Records**: Official macro observations, end-of-day instrument prices, scheduled economic releases, derived regime scores, and curated asset intelligence are preserved permanently in append-only fashion so every historical reading remains reproducible.
- **High-Frequency Raw Feed Rotation**: High-churn intraday orderbook snapshots, global event firehoses, and raw news envelopes rotate on short retention windows once distilled into structured indicators.

## Official Publication Lag Schedule

| Series ID | Lag |
|---|---:|
| `GLOBAL:BIS_CREDIT_GAP_US` | 240 days |
| `NYFED:HLW_RSTAR` | 150 days |
| `FRED:DRTSCILM` | 135 days |
| `FRED:GDPNOW` | 120 days |
| `FRED:CFNAIMA3` | 60 days |
| `FRED:DALLAS_TRIM_12M` | 60 days |
| `FRED:PCEPILFE` | 60 days |
| `FRED:NEWORDER` | 56 days |
| `FEDBOARD:EBP` | 45 days |
| `FEDBOARD:EBP_RECPROB` | 45 days |
| `FEDBOARD:GZ_SPREAD` | 45 days |
| `FRED:CPIAUCSL` | 45 days |
| `FRED:SAHMREALTIME` | 37 days |
| `CLEVE:EXPINF_1Y` | 35 days |
| `FRED:JPNASSETS` | 35 days |
| `NYFED:MCT` | 35 days |
| `EODHD:CMDI` | 21 days |
| `FEDBOARD:FCIG_1YR` | 20 days |
| `FEDBOARD:FCIG_3YR` | 20 days |
| `FRED:CCSA` | 12 days |
| `FRED:TOTBKCR` | 8 days |
| `FRED:TOTLL` | 8 days |
| `FRED:DEXJPUS` | 7 days |
| `FRED:DEXUSEU` | 7 days |
| `GEO:GPRD` | 7 days |
| `FRED:ANFCI` | 5 days |
| `FRED:ICSA` | 5 days |
| `FRED:ECBASSETSW` | 4 days |
| `FRED:DEXCHUS` | 3 days |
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
| `FRED:DFF` | 1 day |
| `FRED:DTWEXBGS` | 1 day |
| `FRED:RRPONTSYD` | 1 day |
| `FRED:SOFR` | 1 day |
| `FRED:WALCL` | 1 day |
| `FRED:WRESBAL` | 1 day |
| `GLOBAL:POLICY_BOJ` | 1 day |
| `GLOBAL:YIELD_2Y_DE` | 1 day |
| `GLOBAL:YIELD_2Y_UK` | 1 day |
| `NYFED:ACMTP10` | 1 day |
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
