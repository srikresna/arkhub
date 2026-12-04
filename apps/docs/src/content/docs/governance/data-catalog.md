---
title: "Tier 0–2 Source Hierarchy & Release Lags"
description: "Primary official Tier-0 agencies, Tier-1 cross-validation providers, Tier-2 secondary market feeds, historical retention rules, and publication lags."
---

ΦARK WATCH tracks **268+ live active macroeconomic, liquidity, positioning, and cross-asset series** governed by a strict Tier 0–2 source hierarchy. [Browse all 268+ live series in the ΦARK WATCH Data Catalog ↗](https://watch.srikresna.tech/?page=catalog)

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
| **OKX Public Derivatives Feed** | BTC & ETH Perpetual Funding Rates, Open Interest, Mark-Index Basis, Order-Book Imbalance & Public Liquidations |
| **GDELT 2.0 Global Event & Knowledge Graph** | 15-Minute Global Geopolitical Events, Mentions & Media Tone Telemetry (Degradable Narrative Context) |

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
