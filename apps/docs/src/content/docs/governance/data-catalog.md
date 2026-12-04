---
title: "Tier 0–2 Source Hierarchy & Release Lags"
description: "Primary official Tier-0 agencies, Tier-1 cross-validation providers, Tier-2 secondary market feeds, historical retention rules, and publication lags."
---

ΦARK WATCH tracks **301+ live active macroeconomic, liquidity, positioning, corporate-cycle, and cross-asset series** governed by a strict Tier 0–2 source hierarchy. [Browse all 301+ live series in the ΦARK WATCH Data Catalog ↗](https://watch.srikresna.tech/?page=catalog)

## Tier-0 · Official Central Banks, Regulators & Statistical Agencies

Primary ground truth for all macro prints, sovereign yield curves, central bank balance sheets, fiscal auctions, COT positioning, Reg SHO short volume, and insider filings.

| Provider | Datasets Covered |
|---|---|
| **Federal Reserve Board (federalreserve.gov)** | EBP, GZ Spread, FCI-G 1Y/3Y, FOMC SEP/Minutes/PressConf, Beige Book, SLOOS, SCOOS, FSR |
| **Federal Reserve Bank of New York (newyorkfed.org)** | SOMA CUSIP/Agency, Desk Ops, Primary Dealers, SOFR/EFFR, ACM Term Premia, HLW/LW r*, MCT, GSCPI, HHDC, SCE, Empire Mfg |
| **FRED & ALFRED (St. Louis Fed)** | DGS2/10/30, DFII5/10/20/30, CPI/PCE, CFNAI, Sahm, ICSA/CCSA, WALCL, WRESBAL, RRP, ANFCI, H.10 FX + 9 Class-A First-Print Vintages |
| **ECB, Bank of England (IADB/GLC), BoJ/MOF Japan, BIS** | €STR, ECB 2Y DE Yield, BoE Policy & 2Y UK Gilt Curve, JGB 2Y (1974+), BoJ Policy, BIS Credit-to-GDP Gap |
| **US Treasury FiscalData, CFTC Socrata, FINRA, SEC EDGAR, SAFE (PBoC)** | TGA Daily, Treasury Auctions (1979+), COT 13 Contracts, Reg SHO Dark-Pool Short Volume, Form 4 Insiders, Official China Gold Reserves |
| **Office of Financial Research (OFR · US Treasury)** | Short-Term Funding Monitor: Cleared Bilateral DVP Repo Rate & Volume (OFR:REPO_DVP_RATE, OFR:REPO_DVP_VOL) |
| **US Treasury OFAC & CFTC Swaps Report** | OFAC SDN Sanctioned Shadow Fleet Vessels & Tanker Gross Tonnage, CFTC Weekly Corporate CDS Gross/Net Notional (HY & IG) |

## Tier-1 · Paid Providers (Cross-Validation, Failover & Unique Endpoints)

Used for cross-validation, redundant failover, and structured endpoints unavailable from free official APIs (economic/earnings calendars, weekly CMDI, curated EOD prices).

| Provider | Datasets Covered |
|---|---|
| **EODHD** | Corporate Market Distress Index (CMDI 2005+), G10 Sovereign 2Y/10Y Yields, US Treasury HQM Corporate Curve (1984+), BIS Real Property Prices YoY, Funding Stress Spreads, Baltic Dry Index, EOD Metals/FX/Crypto Prices, Daily Quota Telemetry |
| **Financial Modeling Prep (FMP)** | Economic & Earnings Calendars, US Retail Money Funds & Bank CC APR, Real & Potential GDP, 11-Sector GICS Rotation & P/E, Corporate Altman-Z / Buybacks / AI CapEx / EPS Revisions / China Revenue, Earnings Transcripts NLP, Extended SPX & NDX100 Breadth, SEC Form 13F ETF Crowding, Cross-Asset 30-ETF Flows & SPY/QQQ Concentration, Exchange Hours |

## Tier-2 · Gray-Zone & Secondary (Strictly Degradable: Never Sole Headline Basis)

Subject to bot protection or markup drift; pipelines must degrade gracefully and these feeds must never be the sole basis of any brief or verdict.

| Provider | Datasets Covered |
|---|---|
| **CME Group & QuikStrike** | Futures Settlements, VOI Totals, Per-Strike Options PCR/MaxPain, CVOL 20-Product Surface, FedWatch Cross-Check |
| **Farside Investors, CNN Fear & Greed, Yahoo Finance, LBMA/LME** | Spot BTC/ETH ETF Flows, Retail Contrarian Sentiment, MOVE Bond Vol & EOD Price Fallback, London Vault & LME Monthly Copper Stocks |
| **OKX Public Derivatives Feed** | BTC & ETH Perpetual Funding Rates, Open Interest, Mark-Index Basis, Order-Book Imbalance & Public Liquidations |
| **GDELT 2.0 Global Event & Knowledge Graph** | 15-Minute Global Geopolitical Events, Mentions & Media Tone Telemetry (Degradable Narrative Context) |

## Expanded Macro, Credit, Corporate & Flow Coverage (11 Datasets · 33 Series)

The I-092 expansion adds **11 structured analytical datasets** and **33 active macro/credit/plumbing series** across sovereign fixed income, corporate fundamentals, equity breadth, ETF concentration, and sanctions telemetry:

| # | Analytical Dataset | Coverage & Key Series | Primary Source |
|---:|---|---|---|
| 1 | **G10 Sovereign Yield Curves & Carry Spreads** | 2Y & 10Y yields across DE, JP, UK, AU, CA, CH, IT, FR (`EODHD:GBOND_DE10Y`, `GBOND_JP10Y`, `GBOND_UK10Y`, `GBOND_AU10Y`, `GBOND_AU2Y`, `GBOND_CA10Y`, `GBOND_CA2Y`, `GBOND_CH10Y`, `GBOND_IT10Y`, `GBOND_FR10Y`) + BTP−Bund, OAT−Bund, US−AU 2Y, US−CA 2Y spreads | EODHD / Official Curves |
| 2 | **BIS Real Residential Property Prices YoY** | Real housing price growth across major economies (`EODHD:RE_REAL_YOY_US`, `DE`, `UK`, `JP`, `AU`, `CA`, `FR`, `IT`, `CH`, `CN`) | BIS / EODHD |
| 3 | **US Treasury HQM Corporate Bond Curve (1984+)** | 40-year AAA–A corporate par curve (`EODHD:HQM_PAR_2Y`, `HQM_PAR_10Y`, `HQM_PAR_20Y`, `HQM_PAR_30Y`) & 10Y spread vs DGS10 | US Treasury / EODHD |
| 4 | **CFTC Swaps Report Corporate CDS Aggregates** | Weekly HY & IG gross/net notional ($B) and top referenced credit entities | CFTC Swaps Report |
| 5 | **US Retail Liquidity Plumbing & Output Gap** | Retail Money Market Funds (`FMP:RETAIL_MONEY_FUNDS`), Commercial Bank CC APR (`FMP:CC_APR_BANKS`), Quarterly Real vs Potential GDP (`FMP:US_GDP_Q`, `FMP:US_POTENTIAL_GDP_Q`) | FMP / Fed / CBO |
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
