---
title: "Layer 1B: Daily Monetary Policy Pulse"
description: "Daily telemetry layer tracking 1-to-5 trading day FOMC policy repricing via FedWatch deltas (Δ1d/Δ5d), term-premium-adjusted pure 2Y expectations (DGS2 − ACMTP02), and the 1Y−3M front-end curve slope."
sidebar:
  label: "daily_policy_pulse"
---

- **Term Key**: `daily_policy_pulse`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Daily telemetry layer tracking 1-to-5 trading day FOMC policy repricing via FedWatch deltas (Δ1d/Δ5d), term-premium-adjusted pure 2Y expectations (DGS2 − ACMTP02), and the 1Y−3M front-end curve slope.

## Formula & Specification

$$
Pure\_2Y = FRED:DGS2 - NYFED:ACMTP02 \quad \cdot \quad FrontEnd = TREASURY:PAR\_1Y - PAR\_3M \quad \cdot \quad FedWatch \Delta 1d/\Delta 5d (bp)
$$

## Analytical Foundation

Nominal 2Y yields mix expected policy paths with duration risk premia. Subtracting NY Fed ACM 2Y Term Premium (Adrian, Crump & Moench, 2013) from FRED:DGS2 isolates pure policy-rate expectations in line with Engstrom & Sharpe (2019), while FedWatch Δ1d/Δ5d and 1Y−3M spreads detect rapid daily repricing ahead of slower monthly pillars.

## Market Impact

Hawkish repricing in Pure 2Y and FedWatch Δ1d/Δ5d lifts DXY & USDJPY while pressuring equities, gold, and crypto; dovish repricing reverses the effect.

## References

- Adrian, Crump & Moench (2013), Journal of Financial Economics 110(1)
- Engstrom & Sharpe (2019), Financial Analysts Journal 75(4)

## Related Models & Terms

- **Model Specification**: [Layers 1B & 2B: Daily Pulse & Shapley R²](/models/daily-pulse-shapley/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_rates)
