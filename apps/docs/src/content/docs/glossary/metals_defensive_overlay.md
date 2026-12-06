---
title: "Precious Metals Defensive Overlay (RQ-02 · EBP & Deflationary Contraction)"
description: "RQ-02 regime overlay for gold (XAUUSD) and silver (XAGUSD) that suppresses symmetric short triggers and activates a defensive long posture when the Federal Reserve Excess Bond Premium signals credit stress (EBP ≥ +0.50 pp) or the macro backdrop enters Deflationary Contraction."
sidebar:
  label: "metals_defensive_overlay"
---

- **Term Key**: `metals_defensive_overlay`
- **Domain**: `impact`
- **Layer Stage**: `main`

## Definition

RQ-02 regime overlay for gold (XAUUSD) and silver (XAGUSD) that suppresses symmetric short triggers and activates a defensive long posture when the Federal Reserve Excess Bond Premium signals credit stress (EBP ≥ +0.50 pp) or the macro backdrop enters Deflationary Contraction.

## Formula & Specification

$$
Overlay\_Active = (EBP \ge  +0.50 pp) \lor  (Quadrant == Deflationary Contraction) \lor  (PillarF\_Stress)
$$

## Analytical Foundation

Unlike cyclical risk assets, gold exhibits positive convexity during credit stress and growth contractions via default-hedging demand and anticipated policy easing (Gilchrist & Zakrajšek, 2012; Baur & Lucey, 2010). RQ-02 PIT calibration confirms that a defensive long overlay prevents whipsaw short signals during safe-haven rotations.

## Market Impact

While the defensive overlay is active, symmetric short signals on XAUUSD/XAGUSD are suppressed in favor of defensive long positioning until EBP stress subsides or the macro quadrant exits deflationary contraction.

## References

- Gilchrist & Zakrajšek (2012), Credit Spreads and Business Cycle Fluctuations, AER
- Baur & Lucey (2010), Is Gold a Hedge or a Safe Haven?, Financial Review 45(2)
- ΦARK WATCH RQ-02 Metals Regime Overlay Calibration

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`active_drivers_shapley`](/glossary/active_drivers_shapley/) · [`fast_daily_bias`](/glossary/fast_daily_bias/) · [`morning_digest`](/glossary/morning_digest/) · [`crypto_risk_gate`](/glossary/crypto_risk_gate/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=overview)
