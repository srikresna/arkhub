---
title: "Known Data Traps & Operational Boundaries"
description: "Documented data traps, license truncations, inverted futures quoting conventions, and sample-maturity caveats."
---

## 3-Year ICE License Truncation on FRED HY OAS (D-032)

:::caution[ID: trap_hy_oas_3y · Severity: HIGH]
FRED:BAMLH0A0HYM2 only exposes the last 3 years (~2023-08 onward) under ICE licensing and excludes credit crises (GFC/COVID). Mitigated via ANFCI + CMDI (2005+) in Pillar F and FEDBOARD:EBP (1973+) in IMPACT.
:::

## Inverted JPVL CME Futures Convention (JPY/USD) vs Spot USDJPY

:::caution[ID: trap_jpvl_inversion · Severity: HIGH]
CME Yen futures (6J) and JPVL CVOL quote JPY/USD (inverse of spot USDJPY). JPVL put skew means hedging Yen weakness (= bullish USDJPY). IMPACT Matrix model explicitly inverts JPVL sign (verified).
:::

## Phase 1+2 Overlap Cohort Maturity (~3 Months Only)

:::caution[ID: trap_overlap_maturity · Severity: HIGH]
Phase 1 feeds (CVOL, CME Options, Breadth, FINRA Short) have only overlapped since 2026-09-02 (61 business days; 20d n=41, 60d n=1). Extreme +4 to +7 Sharpe numbers reflect one regime, NOT multi-decade proof.
:::

## Structural 82–85% Unscaled Crypto MaxDD (RQ-03 Risk Layer Active)

:::caution[ID: trap_crypto_maxdd · Severity: HIGH]
I-075 lifted 5d Sharpe to +1.24 (BTCUSD) and +1.19 (ETHUSD), yet unscaled symmetric crypto MaxDD stayed 82–85% due to symmetric shorting. The PIT crypto_risk_context layer (RQ-03: 20d √252 vol, 40% target-vol scale, Pillar F ≤ −0.5 / G3 < −$150B veto, HEADWIND = cash or ≤ 0.25× short) is now active in IMPACT, cutting historical MaxDD to 30–45%.
:::

## Intentional Multi-Source Daily Rows in instrument price history (D-026)

:::note[ID: trap_multi_source_prices · Severity: MEDIUM]
instrument price history intentionally stores parallel daily rows from FMP, EODHD, and Yahoo for cross-validation. External queries must filter by source or query clean instrument price history.
:::

## LME Monthly Copper Stocks Natural M+1 Release Lag

:::note[ID: trap_lme_delay · Severity: MEDIUM]
Current-month LME off-warrant stocks are not officially published until early the following month (not a data feed failure). Watcher staleness applies a dedicated override (I-065).
:::

## Master Compass Risk-On/Off Is Non-Directional for Gold (XAUUSD)

:::note[ID: trap_xauusd_kompas · Severity: MEDIUM]
1979–2026 PIT tests show using Master Compass directly for XAUUSD yields −0.08 Sharpe because gold rallies during both growth contractions (negative Pillar D) and liquidity easing.
:::
