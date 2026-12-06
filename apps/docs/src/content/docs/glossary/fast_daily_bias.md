---
title: "Layer 2B: Fast Daily Bias (1–5D)"
description: "Short-horizon 1–5 business day directional bias score (−100 to +100) strictly separated from both the calibrated 20D swing score and contemporaneous D=0 attribution. Built exclusively from persistent/conditional state variables: Jarociński–Karadi shock regime, FedWatch Δ1d/Δ5d, daily DXY Δ5d, 2Y yield spread Δ5d, SOFR−IORB scarcity, 5D Spot ETF flows, CME VOI/CVOL positioning, NLP News Radar, and credit/liquidity-conditioned gold geo/energy channel (BIS WP 1380)."
sidebar:
  label: "fast_daily_bias"
---

- **Term Key**: `fast_daily_bias`
- **Domain**: `impact`
- **Layer Stage**: `main`

## Definition

Short-horizon 1–5 business day directional bias score (−100 to +100) strictly separated from both the calibrated 20D swing score and contemporaneous D=0 attribution. Built exclusively from persistent/conditional state variables: Jarociński–Karadi shock regime, FedWatch Δ1d/Δ5d, daily DXY Δ5d, 2Y yield spread Δ5d, SOFR−IORB scarcity, 5D Spot ETF flows, CME VOI/CVOL positioning, NLP News Radar, and credit/liquidity-conditioned gold geo/energy channel (BIS WP 1380).

## Formula & Specification

$$
Fast\_Bias\_1\_5D = round((\Sigma (impact_i \quad \cdot \quad w_i) / \Sigma w_i) \quad \cdot \quad 100) \quad \cdot \quad \ge  +20 BULLISH\_1\_5D \quad \cdot \quad \le  -20 BEARISH\_1\_5D
$$

## Analytical Foundation

Contemporaneous D=0 correlations cannot be conflated with forward predictability. Fast Daily Bias uses strictly persistent or state-conditional 1–5D variables and incorporates BIS Working Paper No. 1380 on gold: energy/geopolitical shocks support gold only when credit and liquidity are not in acute dash-for-cash stress. Every rule is zero-drift synced with the PIT backtest engine (D=0 & D+1, HAC, BH-FDR).

## Market Impact

Provides 1–5D tactical alignment alongside the structural 20D swing score; divergence between Fast Daily Bias (1–5D) and 20D Score flags counter-trend pullbacks or consolidation.

## References

- Jarociński & Karadi (2020), AEJ: Macroeconomics 12(2)
- BIS Working Papers No. 1380 (Gold Safe-Haven Conditioning)
- ΦARK WATCH I-083 PIT Calibration Protocol (D=0 & D+1, HAC, BH-FDR)

## Related Models & Terms

- **Model Specification**: [Layers 1B & 2B: Daily Pulse & Shapley R²](/models/daily-pulse-shapley/)
- **Related Glossary Terms**: [`active_drivers_shapley`](/glossary/active_drivers_shapley/) · [`morning_digest`](/glossary/morning_digest/) · [`crypto_risk_gate`](/glossary/crypto_risk_gate/) · [`metals_defensive_overlay`](/glossary/metals_defensive_overlay/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=overview)
