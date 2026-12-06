---
title: "Global Dollar, Cross-Currency Basis & Sovereign Capital Flows Desk"
description: "Dedicated institutional desk tracking 7-pair calibrated FX XCCY CIP basis using continuous-compounding BoE SONIA OIS, JSDA Tokyo GC Repo, BoC CORRA, SNB SARON, RBA AONIA, and RBNZ OCR curves, ECB excess liquidity, Japan MoF weekly securities flows, US Treasury TIC official vs private flows, BIS GLI, and IMF COFER/IRFCL gold reserves."
sidebar:
  order: 2
---

The **Global Dollar & Sovereign Capital Flows Desk** monitors offshore USD funding scarcity, cross-border institutional bond repatriation, and sovereign central-bank reserve reallocation across the G10 and major emerging-market reserve holders.

[Open Global Dollar Desk in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)

## 1. Exact Short-End Rate Curves & 7-Pair Calibrated XCCY CIP Basis

Measuring Covered Interest Parity (CIP) deviations accurately across all **7 USD major pairs** requires matching CME FX futures forward points against true short-end risk-free money-market curves rather than distorted multi-year sovereign coupon yields:

| Currency Pair | Foreign Short-End Rate Anchor | Curve Quality Tag | Shortage Threshold |
|---|---|---|---|
| **EURUSD** | ECB `€STR` + Eurosystem AAA short curve | `ois_exact` | `<= −25 bp` (`MILD <= −15 bp`) |
| **GBPUSD** | **BoE SONIA OIS Spot Curve** (`GLOBAL:OIS_1M_UK`..`2Y_UK`) using exact continuous-compounding forward `(exp(z2·t2 − z1·t1) − 1) / τ` | `ois_exact` | `<= −25 bp` (`MILD <= −15 bp`) |
| **USDJPY** | **JSDA Tokyo GC Repo Rate (`GLOBAL:JSDA_TRR_ON_JP`..`1Y_JP`)** exact discount-factor forward spliced to MoF 1Y/2Y JGB (`GLOBAL:YIELD_1Y_JP`) | `secured_repo_curve` | `<= −45 bp` (`MILD <= −30 bp`) |
| **AUDUSD** | RBA Cash Target / AONIA & ACGB 2Y short-end curve | `money_market_curve` | `<= −40 bp` (`MILD <= −25 bp`) |
| **USDCAD** | **Bank of Canada CORRA** (`BOC:CORRA`) & GoC 2Y curve | `ois_exact` | `<= −25 bp` (`MILD <= −15 bp`) |
| **USDCHF** | **SIX/SNB SARON** (`SNB:SAR1W..SAR3M`) & Confed 2Y curve | `snb_saron_curve` | `<= −30 bp` (`MILD <= −20 bp`) |
| **NZDUSD** | **RBNZ OCR / BKBM** & NZGB 2Y short-end curve | `money_market_curve` | `<= −40 bp` (`MILD <= −25 bp`) |

## 2. Sovereign Flows & IMF Same-Month MTM Valuation

| Signal Block | Canonical Series | Analytical Insight |
|---|---|---|
| **Japan MoF Weekly Flows & BoJ** | `MOF_BOJ:JP_OUTWARD_BONDS`, `MOF_BOJ:JP_INWARD_TOTAL`, `MOF_BOJ:BOJ_MONETARY_BASE` | Multi-week negative outward bond flows signal Japanese life-insurer and pension repatriation into JPY |
| **US Treasury TIC Capital Flows** | `TIC:UST_HOLDINGS_OFFICIAL`, `TIC:UST_HOLDINGS_BELGIUM`, `TIC:UST_NET_OFFICIAL`, `TIC:UST_NET_PRIVATE` | Separates price-insensitive central-bank reserve flows from private foreign carry capital |
| **Eurosystem & BIS Global Credit** | `ECB:EXCESS_LIQ`, `ECB:BTP_10Y`, `ECB:BUND_10Y`, `GLOBAL:BIS_GLI_USD` | Tracks European sovereign fragmentation (`BTP − Bund`) and global offshore dollar credit growth (`+90D` PIT lag) |
| **IMF COFER & IRFCL Sovereign Gold** | `IMF:COFER_USD_SHARE`, `IMF:IRFCL_GOLD_TONNES_*`, `IMF:IRFCL_GOLD_USD_BN_*` | Valuates reported gold holdings against **same-month MTM peer medians** (never current spot), cleanly distinguishing `MTM` reporters from India (`RBI_90PCT`) and Singapore (`HIST_COST`) |
| **FX CFTC COT Positioning** | `COT:EURUSD_Z3Y`, `COT:USDJPY_Z3Y`, `COT:GBPUSD_Z3Y`, `COT:AUDUSD_Z3Y`, `COT:DXY_Z3Y` | Confirms speculative FX crowding against structural sovereign capital flows |

## 3. Related References & Tools

- **Glossary**: [`fx_xccy_cip_basis`](/glossary/fx_xccy_cip_basis/) · [`mof_jp_weekly_flows`](/glossary/mof_jp_weekly_flows/) · [`tic_capital_flows`](/glossary/tic_capital_flows/) · [`imf_cofer_irfcl`](/glossary/imf_cofer_irfcl/)
- **Companion Desk**: [G8 FX & Central Banks Desk (I-102)](/desks/g8-fx-central-banks/)
- **Quant Workbench**: [Structural Diagnostics (BSADF & BIS-105)](/quant/diagnostics-2025/) · [Seasonality, GLI v2 & Divergence](/quant/seasonality-gli-divergence/)
- **Live Terminal**: [Launch Global Dollar Desk ↗](https://watch.srikresna.tech/?page=desk_global_fx)
