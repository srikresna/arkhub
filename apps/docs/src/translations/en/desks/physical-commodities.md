---
title: "Physical Commodities, COMEX Stocks, CME Skew & EIA Energy Desk"
description: "Dedicated institutional desk tracking COMEX Registered vs Eligible physical bullion vaults, CME commodity options Risk-Neutral Skewness (RNSK) and 20D/60D Futures Basis-Momentum, EIA weekly petroleum and natural gas storage with 5-year seasonal bands, and Metals/Energy CFTC COT."
sidebar:
  order: 4
---

The **Physical Commodities & Energy Desk** connects physical warehouse delivery tightness, futures curve carry momentum, option-implied tail skewness, and weekly US energy balances into one decision workspace for metals (`XAUUSD`, `XAGUSD`, `HG1`) and energy (`CL1`, `BZ1`, `NG1`).

[Open Physical Commodities Desk in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_commodities)

## 1. Core Telemetry & Canonical Series

| Signal Block | Canonical Series | Analytical Role |
|---|---|---|
| **COMEX Physical Vaults** | `COMEX:GC_REG_PCT`, `COMEX:SI_REG_PCT`, `COMEX:HG_REG_PCT`, `COMEX:GC_REG`, `COMEX:GC_ELIG` | Separates metal warranted for immediate futures delivery (`Registered`) from non-warranted vault bullion (`Eligible`) |
| **CME Futures Basis-Momentum** | `CME:BM20_GC`, `CME:BM20_SI`, `CME:BM20_HG`, `CME:BM60_GC`, `CME:BASIS_GC` | Captures liquid front-vs-next curve slope momentum (`OI >= 500`, Boons & Prado 2019) without illiquid delivery distortion |
| **CME Options RNSK & Skew** | `CME:RNSK_OG`, `CME:RNSK_SO`, `CME:RNSK_HXE`, `CME:SKEW25_OG`, `CME:IVATM_OG` | Model-free Risk-Neutral Skewness anchored to ATM Put-Call Parity forwards (Bakshi, Kapadia & Madan 2003) |
| **EIA Weekly Energy Storage** | `EIA:CRUDE_COMMERCIAL`, `EIA:CRUDE_CUSHING`, `EIA:CRUDE_SPR`, `EIA:GASOLINE`, `EIA:DISTILLATES`, `EIA:NATGAS_STORAGE` | Weekly US petroleum inventories (standardized in `M bbl`, including SPR `WCSSTUS1`) and working gas (`BCF`) with 5-year seasonal `P25–P75` bands |
| **Metals & Energy CFTC COT** | `COT:XAUUSD_Z3Y`, `COT:XAGUSD_Z3Y`, `COT:XCUUSD_Z3Y`, `COT:CL1_Z3Y`, `COT:NG1_Z3Y` | Tracks Disaggregated Managed Money crowding versus Producer/Merchant hedging |

## 2. EIA 5-Year Seasonal & PIT Release Discipline

Every EIA petroleum and natural gas reading follows two strict integrity standards:

1. **Unit & Label Precision**: Petroleum stocks (`Commercial Crude`, `Cushing`, `Strategic Petroleum Reserve SPR WCSSTUS1`, `Gasoline`, `Distillates`) are normalized from raw thousand barrels (`MBBL / 1000`) into million barrels (`M bbl`), while natural gas remains in billion cubic feet (`BCF`).
2. **5-Year Seasonal Envelopes & Wednesday Release Alignment**: Because energy demand is strongly seasonal, raw inventory levels are plotted against trailing 5-year same-week `P25`, `Median`, and `P75` envelopes (`z_seasonal_5y` and `pctile_5y`), and Friday survey dates align strictly to Wednesday official release dates (`+5` days) in [Event Studies v2 (`EIA_WEEKLY`)](/quant/events-audit-stress/).

## 3. Related References & Tools

- **Glossary**: [`comex_registered_eligible`](/glossary/comex_registered_eligible/) · [`cme_rnsk_basis_momentum`](/glossary/cme_rnsk_basis_momentum/) · [`copper_gold_ratio`](/glossary/copper_gold_ratio/)
- **Quant Workbench**: [Event-Study CAR v2 & Stress Lab](/quant/events-audit-stress/) · [14-Asset IMPACT Matrix](/models/impact-matrix/)
- **Live Terminal**: [Launch Physical Commodities Desk ↗](https://watch.srikresna.tech/?page=desk_commodities)
