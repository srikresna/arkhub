---
title: "Layer 1B — Daily Monetary Policy Pulse"
description: "Daily telemetry layer tracking 1-to-5 trading day FOMC policy repricing via FedWatch deltas (Δ1d/Δ5d), term-premium-adjusted pure 2Y expectations (DGS2 − ACMTP02), and the 1Y−3M front-end curve slope."
sidebar:
  label: "daily_policy_pulse"
---

- **Glossary Key**: `daily_policy_pulse`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Daily telemetry layer tracking 1-to-5 trading day FOMC policy repricing via FedWatch deltas (Δ1d/Δ5d), term-premium-adjusted pure 2Y expectations (DGS2 − ACMTP02), and the 1Y−3M front-end curve slope.

## Formula & Specification

```text
Pure_2Y = FRED:DGS2 − NYFED:ACMTP02 · FrontEnd = TREASURY:PAR_1Y − PAR_3M · FedWatch Δ1d/Δ5d (bp)
```

## Analytical Foundation

Nominal 2Y yields mix expected policy paths with duration risk premia. Subtracting NY Fed ACM 2Y Term Premium (Adrian, Crump & Moench, 2013) from FRED:DGS2 isolates pure policy-rate expectations in line with Engstrom & Sharpe (2019), while FedWatch Δ1d/Δ5d and 1Y−3M spreads detect rapid daily repricing ahead of slower monthly pillars.

## Market Impact

Hawkish repricing in Pure 2Y and FedWatch Δ1d/Δ5d lifts DXY & USDJPY while pressuring equities, gold, and crypto; dovish repricing reverses the effect.

## References

- Adrian, Crump & Moench (2013), Journal of Financial Economics 110(1)
- Engstrom & Sharpe (2019), Financial Analysts Journal 75(4)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
