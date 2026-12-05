---
title: "Tier 0–2 Source Hierarchy & Release Lags"
description: "Primary official Tier-0 agencies across 23+ providers, Tier-1 cross-validation feeds, Tier-2 secondary market telemetry, 600+ active series across 20 raw domains, and publication lags."
---

ΦARK WATCH tracks **600+ live active macroeconomic, liquidity, global capital-flow, positioning, crypto-derivatives, physical-commodity, and corporate-cycle series** (690+ including mirrored institutional derivatives and 20 raw domains) across **23+ free official and institutional providers**, governed by a strict Tier 0–2 source hierarchy. [Browse all 600+ live series in the ΦARK WATCH Data Catalog ↗](https://watch.srikresna.tech/?page=catalog)

## Tier-0 · Official Central Banks, Regulators & Statistical Agencies

Primary ground truth for all macro prints, sovereign yield curves, central bank balance sheets, fiscal auctions, COT positioning, Reg SHO short volume, and insider filings.

| Provider | Datasets Covered |
|---|---|
| **Federal Reserve Board (federalreserve.gov)** | EBP, GZ Spread, FCI-G 1Y/3Y, FOMC SEP/Minutes/PressConf, Beige Book, SLOOS, SCOOS, FSR |
| **Federal Reserve Bank of New York (newyorkfed.org)** | SOMA CUSIP/Agency, Desk Ops, Primary Dealers, SOFR/EFFR, ACM Term Premia, HLW/LW r*, MCT, GSCPI, HHDC, SCE, Empire Mfg |
| **FRED & ALFRED (St. Louis Fed)** | DGS2/10/30, DFII5/10/20/30, CPI/PCE, CFNAI, Sahm, ICSA/CCSA, WALCL, WRESBAL, RRP, ANFCI, H.10 FX + 9 Class-A First-Print Vintages |
| **Office of Financial Research (OFR · US Treasury)** | Short-Term Funding Monitor Repo Trio (Cleared Bilateral DVP, GCF & Tri-Party rates/volumes), US Money Market Fund Monitor (MMF AUM & FICC sponsored repo), and 5-category additive Financial Stress Index (FSI) |
| **US Treasury FiscalData, TIC & OFAC** | TGA Daily, Treasury Auctions (1979+), Monthly Treasury Statement (MTS) Fiscal Balance, 10Y/30Y Auction Investor Class Allotments, Monthly US Treasury TIC Foreign Official vs Private UST Holdings & Net Capital Flows (Total, Japan, China), and OFAC SDN Sanctioned Shadow Fleet Vessels & Tanker Gross Tonnage |
| **CFTC Socrata & Swaps Report, FINRA, SEC EDGAR, SAFE (PBoC)** | 30 CFTC COT Contracts (TFF & Disaggregated), CFTC Weekly Corporate CDS Gross/Net Notional (HY & IG), Reg SHO Dark-Pool Short Volume, SEC Form 4 Insiders, and Official China Gold Reserves |
| **ECB Data Portal (European Central Bank)** | Full Eurosystem Excess Liquidity, AAA & Sovereign Yield Curves (Bund, BTP), Monetary Aggregate M3 YoY, Headline & Core HICP YoY, and €STR |
| **BoE IADB, JSDA & Japan MoF / Bank of Japan** | UK SONIA, BoE SONIA OIS Spot Curve (1M–2Y continuous compounding) & Gilt 2Y/5Y/10Y/20Y Curves; JSDA Tokyo GC Repo Rate (TRR ON–1Y); MoF JGB 1Y/2Y/5Y/10Y/20Y/30Y Curves, Japan MoF Weekly Cross-Border Securities Flows (Outward & Inward Bonds/Equities), BoJ Call Rate & Monetary Base YoY |
| **BIS SDMX v2 (Bank for International Settlements)** | Global Liquidity Indicators (GLI USD/EUR/JPY), Real Effective Exchange Rates (REER US/EU/JP/CN), Credit-to-GDP Gaps, Debt Service Ratios (DSR), Policy Rates (RBA, BoC, SNB, PBoC), and Real Residential Property Prices |
| **IMF SDMX 3.0 (International Monetary Fund)** | Quarterly COFER Global FX Reserve Shares (USD, EUR, JPY, GBP, CNY) and Monthly IRFCL Official Central Bank Gold Reserves (Metric Tonnes) |
| **US Energy Information Administration (EIA API v2)** | 6 live weekly petroleum & natural gas series (Commercial Crude, Cushing, Strategic Petroleum Reserve SPR WCSSTUS1, Gasoline, Distillates & Working Natural Gas Storage) with 5-year seasonal percentile bands |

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
| **Coin Metrics Community v4** | BTC & ETH On-Chain Valuation & Network Flows: MVRV Ratio (365D Rolling Z-Score & Percentile), Active Addresses & Exchange Netflows |
| **COMEX Daily Stocks (CME Group)** | Daily Registered vs Eligible Physical Warehouse Stocks & Daily Net Changes for Gold, Silver, and Copper |
| **OKX Public Derivatives Feed** | BTC & ETH Perpetual Funding Rates, Open Interest, Mark-Index Basis, Order-Book Imbalance & Public Liquidations |
| **GDELT 2.0 Global Event & Knowledge Graph** | 15-Minute Global Geopolitical Events, Mentions & Media Tone Telemetry (Degradable Narrative Context) |

## Institutional Global Macro, Capital-Flow & Derivatives Expansion (600+ Series · 20 Raw Domains · 23+ Providers)

The institutional data architecture spans **690+ active series** across **20 queryable raw institutional domains** and **23+ free official central banks, statistical agencies, and institutional market feeds**, extending coverage across four dedicated desks:

| Institutional Desk | Analytical Coverage & Canonical Mirrored Series | Primary Official / Institutional Providers |
|---|---|---|
| **1. Treasury Plumbing, Vol & Fiscal Supply** | CBOE `VVIX`, `COR1M`, `COR3M`, `RVX`, `VIX1D`; OFR STFM Repo Trio (`DVP`, `GCF`, `Tri-Party`), `MMF` & `FSI` 5 additive categories; NY Fed Primary Dealer mirrored series (`PD:UST_TOTAL_M`, `PD:UST_COUPONS_M`, `PD:FAILS_DELIVER_M`); US Treasury FiscalData `MTS` & 10Y/30Y auction allotments; Cleveland Fed inflation nowcast (`CLEVE:NOWCAST`); FRED 30Y credit (`DBAA−DAAA`) & bank credit (`BUSLOANS`, `CREACBW027SBOG`) | CBOE, OFR, NY Fed, US Treasury FiscalData, Cleveland Fed, FRED |
| **2. Global Dollar & Sovereign Capital Flows** | ECB Data Portal (Excess Liquidity, `Bund`/`BTP` curves, `M3 YoY`, `HICP`); BoE SONIA OIS Spot Curve (`GLOBAL:OIS_1M_UK`..`2Y_UK`, continuous compounding) & UK Gilts; JSDA Tokyo GC Repo (`GLOBAL:JSDA_TRR_ON_JP`..`1Y_JP`) & MoF 1Y–30Y JGBs; Japan MoF Weekly Flows & BoJ Monetary Base; BIS SDMX v2 (`GLI`, `REER`, Credit Gaps, `DSR`); US Treasury `TIC` Official vs Private flows; IMF `COFER` & `IRFCL` gold reserves (same-month MTM basis including `RBI_90PCT` & `HIST_COST`); Mirrored `XCCY:*` 3M/1Y CIP basis | BIS SDMX v2, ECB, BoE IADB, JSDA, Japan MoF / BoJ, US Treasury TIC, IMF SDMX 3.0 |
| **3. Crypto Institutional (Deribit, Stablecoins & On-Chain)** | Mirrored `DERIBIT:*` BTC/ETH `DVOL`, 25-delta skew (`7D`/`30D`/`90D`), term slopes, OI Max Pain & 30D VRP; Mirrored `STABLE:*` separating fiat dry powder (`STABLE:FIAT_USD_B` = `USDT+USDC`) from synthetic yield (`STABLE:USDE_SHARE_PCT`) & per-coin peg bps; Mirrored `ONCHAIN:*` Coin Metrics `MVRV` 365D Z-score, Active Addresses & Exchange Netflows | Deribit Public v2, DeFiLlama, Coin Metrics Community v4, OKX |
| **4. Physical Commodities, Positioning & Derivatives** | Mirrored `COT:*` across **30 active CFTC COT contracts** (`Z3Y`, `NET`, `PCT_OI`); Mirrored `CME:*` options Risk-Neutral Skewness (`RNSK`), 25-delta skew, ATM IV & `20D`/`60D` Futures Basis-Momentum; Mirrored `COMEX:*` Registered vs Eligible warehouse ratios (`GC`, `SI`, `HG`); Mirrored `EIA:*` weekly petroleum (converted `M bbl`, including SPR `WCSSTUS1`) & natural gas storage with 5Y seasonal bands | CFTC Socrata, CME Group, COMEX Daily Stocks, EIA API v2 |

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
