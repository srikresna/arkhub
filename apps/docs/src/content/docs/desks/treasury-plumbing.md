---
title: "Treasury Plumbing, Dealer Balance Sheet & Vol Surface Desk"
description: "Dedicated institutional desk monitoring OFR cleared bilateral DVP/GCF/Tri-Party repo funding, NY Fed Primary Dealer UST inventories and fails, CBOE VVIX/COR1M tail convexity, Treasury auction allotments, and Rates COT basis-trade fragility."
sidebar:
  order: 1
---

The **Treasury Plumbing & Vol Surface Desk** unifies wholesale US dollar funding pipes, broker-dealer intermediation bottlenecks, sovereign auction absorption, and equity/rates option convexity into one interactive workspace so structural deleveraging risks surface before spot risk assets break down.

[Open Treasury Plumbing Desk in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_plumbing)

## 1. Core Telemetry & Canonical Series

| Signal Block | Canonical Series | Analytical Role |
|---|---|---|
| **OFR Cleared Repo Trio** | `OFR:REPO_DVP_RATE`, `OFR:REPO_GCF_RATE`, `OFR:REPO_TRI_RATE`, `OFR:MMF_REPO_FICC` | Measures interdealer balance-sheet congestion (`GCF − Tri-Party`) and hedge-fund leverage financing costs (`DVP − SOFR`) |
| **OFR Financial Stress Index** | `OFR:FSI_TOTAL`, `OFR:FSI_CREDIT`, `OFR:FSI_FUNDING`, `OFR:FSI_VOLATILITY` | Daily 33-variable zero-centered systemic stress composite across 5 additive categories |
| **NY Fed Primary Dealers (FR 2004)** | `PD:UST_TOTAL_M`, `PD:UST_COUPONS_M`, `PD:UST_BILLS_M`, `PD:FAILS_DELIVER_M`, `PD:FAILS_RECEIVE_M` | Tracks dealer coupon warehousing under SLR leverage constraints and collateral delivery fails (8-day official lag) |
| **Volatility & Correlation Surface** | `CBOE:VVIX`, `CBOE:COR1M`, `CBOE:COR3M`, `CBOE:VIX1D`, `YAHOO:MOVE` | Separates selective equity dispersion (`COR1M < COR3M`) from systemic tail-hedging regimes (`VVIX > 110`, `COR1M` inversion) |
| **Fiscal Supply & Auctions** | `FISCAL:MTS_BALANCE_FYTD`, `FISCAL:AUCTION_10Y_INDIRECT_PCT`, `FISCAL:AUCTION_30Y_DEALER_PCT` | Evaluates structural Treasury issuance pressure and end-user duration demand at 10Y/30Y auctions |
| **Rates CFTC COT & Basis-Trade** | `COT:ZT_Z3Y`, `COT:ZF_Z3Y`, `COT:ZN_Z3Y`, `COT:ZB_Z3Y`, `COT:UB_Z3Y` | Identifies crowded leveraged-fund Treasury futures shorts vulnerable to repo or MOVE margin squeezes |

## 2. Basis-Trade Squeeze & Quarter-End Calendar Discipline

Highly leveraged cash-futures basis trades depend on stable cleared bilateral DVP repo funding and contained bond volatility (`MOVE`). Two operational rules prevent false alarms on this desk:

1. **Confluence Confirmation**: Genuine basis-trade fragility requires simultaneous crowding in Leveraged Funds Treasury futures shorts (`z_3y <= −1.5` across multiple Treasury tenors) alongside widening `DVP − SOFR` repo spreads (`>= 15 bp`) or elevated Primary Dealer coupon holdings.
2. **Quarter-End & Tax-Date Window-Dressing Flag**: Temporary `DVP − SOFR` spikes during quarter-end regulatory reporting windows (last 3 days / first 2 days of each quarter) or major US federal tax settlement dates (mid-April, June, September, December) are flagged explicitly so routine bank balance-sheet window-dressing is never confused with structural reserve scarcity.

## 3. Related References & Tools

- **Glossary**: [`ofr_stfm_fsi`](/glossary/ofr_stfm_fsi/) · [`primary_dealer_capacity`](/glossary/primary_dealer_capacity/) · [`vvix_cor_vol`](/glossary/vvix_cor_vol/) · [`treasury_basis_trade_squeeze`](/glossary/treasury_basis_trade_squeeze/)
- **Quant Workbench**: [Seasonality, GLI v2 & Divergence](/quant/seasonality-gli-divergence/) · [Events, Audit & Stress Lab](/quant/events-audit-stress/)
- **Live Terminal**: [Launch Treasury Plumbing Desk ↗](https://watch.srikresna.tech/?page=desk_plumbing)
