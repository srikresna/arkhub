---
title: "Hierarki Sumber Tier 0–2 & Jeda Publikasi"
description: "Sumber resmi primer Tier-0, provider validasi berbayar Tier-1, feed degradable Tier-2, aturan penyimpanan append-only, dan jeda publikasi."
---

## Tier-0 · Resmi Bank Sentral, Regulator & Lembaga Statistik

Sumber kebenaran primer untuk seluruh angka makro, kurva obligasi, neraca bank sentral, lelang fiskal, positioning COT, short volume Reg SHO, dan transaksi insider.

| Penyedia | Dataset yang Dipanen |
|---|---|
| **Federal Reserve Board (federalreserve.gov)** | EBP, GZ Spread, FCI-G 1Y/3Y, FOMC SEP/Minutes/PressConf, Beige Book, SLOOS, SCOOS, FSR |
| **Federal Reserve Bank of New York (newyorkfed.org)** | SOMA CUSIP/Agency, Desk Ops, Primary Dealers, SOFR/EFFR, ACM Term Premia, HLW/LW r*, MCT, GSCPI, HHDC, SCE, Empire Mfg |
| **FRED & ALFRED (St. Louis Fed)** | DGS2/10/30, DFII5/10/20/30, CPI/PCE, CFNAI, Sahm, ICSA/CCSA, WALCL, WRESBAL, RRP, ANFCI, H.10 FX + 9 Class-A First-Print Vintages |
| **ECB, Bank of England (IADB/GLC), BoJ/MOF Japan, BIS** | €STR, ECB 2Y DE Yield, BoE Policy & 2Y UK Gilt Curve, JGB 2Y (1974+), BoJ Policy, BIS Credit-to-GDP Gap |
| **US Treasury FiscalData, CFTC Socrata, FINRA, SEC EDGAR, SAFE (PBoC)** | TGA Daily, Treasury Auctions (1979+), COT 13 Contracts, Reg SHO Dark-Pool Short Volume, Form 4 Insiders, Official China Gold Reserves |

## Tier-1 · Provider Berbayar (Cross-Validation, Failover & Endpoint Unik)

Digunakan untuk validasi silang harga/yield, failover redundan, dan endpoint yang tidak tersedia gratis secara terstruktur (kalender ekonomi/earnings, CMDI mingguan, harga EOD terkurasi).

| Penyedia | Dataset yang Dipanen |
|---|---|
| **EODHD** | Corporate Market Distress Index (CMDI 2005+), Funding Stress Spreads, Baltic Dry Index, EOD Metals/FX/Crypto Prices |
| **Financial Modeling Prep (FMP)** | Economic & Earnings Calendars, COT Cross-Validation, Recession Probabilities (Chauvet–Piger), EOD Equity/Index Prices |

## Tier-2 · Gray-Zone & Sekunder (Wajib Degradable — Tidak Pernah Jadi Basis Tunggal)

Dapat berhenti sementara akibat proteksi bot atau perubahan markup; seluruh pipeline wajib degradable tanpa menjatuhkan sistem dan tidak pernah dijadikan satu-satunya landasan keputusan.

| Penyedia | Dataset yang Dipanen |
|---|---|
| **CME Group & QuikStrike (Impersonating Client)** | Futures Settlements, VOI Totals, Per-Strike Options PCR/MaxPain, CVOL 20-Product Surface, FedWatch Cross-Check |
| **Farside Investors, CNN Fear & Greed, Yahoo Finance, LBMA/LME** | Spot BTC/ETH ETF Flows, Retail Contrarian Sentiment, MOVE Bond Vol & EOD Price Fallback, London Vault & LME Monthly Copper Stocks |

## Kebijakan Penyimpanan: Substrate Append-Only vs Retensi Payload

- **Substrate Analitik Append-Only Permanen**: `raw_observations`, `instrument_prices`, `events`, `computed_signals`, dan `news_intelligence` tidak pernah dihapus oleh retensi.
- **Tabel Payload High-Churn**: `gdelt_*` (diisolasi di `data/gdelt.db`, retensi 1 hari), `market_news_payloads`, `fetch_log`, serta payload trade/orderbook kripto dirotasi terjadwal dengan opsi arsip Parquet (`ARKWATCH_COLD_STORE=1`).

## Daftar Jeda Publikasi (`PUBLICATION_LAG_DAYS`)

| ID Seri | Jeda |
|---|---:|
| `GLOBAL:BIS_CREDIT_GAP_US` | 240 hari |
| `NYFED:HLW_RSTAR` | 150 hari |
| `FRED:DRTSCILM` | 135 hari |
| `FRED:GDPNOW` | 120 hari |
| `FRED:CFNAIMA3` | 60 hari |
| `FRED:DALLAS_TRIM_12M` | 60 hari |
| `FRED:PCEPILFE` | 60 hari |
| `FRED:NEWORDER` | 56 hari |
| `FEDBOARD:EBP` | 45 hari |
| `FEDBOARD:EBP_RECPROB` | 45 hari |
| `FEDBOARD:GZ_SPREAD` | 45 hari |
| `FRED:CPIAUCSL` | 45 hari |
| `FRED:SAHMREALTIME` | 37 hari |
| `CLEVE:EXPINF_1Y` | 35 hari |
| `FRED:JPNASSETS` | 35 hari |
| `NYFED:MCT` | 35 hari |
| `EODHD:CMDI` | 21 hari |
| `FEDBOARD:FCIG_1YR` | 20 hari |
| `FEDBOARD:FCIG_3YR` | 20 hari |
| `FRED:CCSA` | 12 hari |
| `FRED:TOTBKCR` | 8 hari |
| `FRED:TOTLL` | 8 hari |
| `FRED:DEXJPUS` | 7 hari |
| `FRED:DEXUSEU` | 7 hari |
| `GEO:GPRD` | 7 hari |
| `FRED:ANFCI` | 5 hari |
| `FRED:ICSA` | 5 hari |
| `FRED:ECBASSETSW` | 4 hari |
| `FRED:DEXCHUS` | 3 hari |
| `EODHD:FS_EFFR_SOFR` | 1 hari |
| `EODHD:FS_EFFR_TARGET_MID` | 1 hari |
| `EODHD:FS_OBFR_EFFR` | 1 hari |
| `EODHD:FS_SOFR_TARGET_LOWER` | 1 hari |
| `EODHD:FS_TARGET_UPPER_SOFR` | 1 hari |
| `EODHD:FS_TGCR_BGCR` | 1 hari |
| `FISCAL:TGA_DAILY` | 1 hari |
| `FRED:BAMLH0A0HYM2` | 1 hari |
| `FRED:COMPOUT` | 1 hari |
| `FRED:DCPF3M` | 1 hari |
| `FRED:DFF` | 1 hari |
| `FRED:DTWEXBGS` | 1 hari |
| `FRED:RRPONTSYD` | 1 hari |
| `FRED:SOFR` | 1 hari |
| `FRED:WALCL` | 1 hari |
| `FRED:WRESBAL` | 1 hari |
| `GLOBAL:POLICY_BOJ` | 1 hari |
| `GLOBAL:YIELD_2Y_DE` | 1 hari |
| `GLOBAL:YIELD_2Y_UK` | 1 hari |
| `NYFED:ACMTP10` | 1 hari |
| `CBOE:SKEW` | 0 hari |
| `CBOE:VIX6M` | 0 hari |
| `CBOE:VIX9D` | 0 hari |
| `EODHD:POLICY_BOE` | 0 hari |
| `FRED:DFII10` | 0 hari |
| `FRED:DGS10` | 0 hari |
| `FRED:DGS2` | 0 hari |
| `FRED:DPCREDIT` | 0 hari |
| `FRED:ECBDFR` | 0 hari |
| `FRED:GVZCLS` | 0 hari |
| `FRED:IORB` | 0 hari |
| `FRED:OVXCLS` | 0 hari |
| `FRED:T10Y3M` | 0 hari |
| `FRED:VIXCLS` | 0 hari |
| `FRED:VXNCLS` | 0 hari |
| `FRED:VXVCLS` | 0 hari |
| `GLOBAL:POLICY_BOE` | 0 hari |
| `GLOBAL:YIELD_2Y_JP` | 0 hari |
| `NYFED:SRF_TOTAL` | 0 hari |
| `YAHOO:MOVE` | 0 hari |
