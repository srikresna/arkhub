---
title: "Yield Curve Slope (10Y−3M & 2s10s)"
description: "US Treasury yield curve slope comparing long-term 10Y yields against short-term 3M (bank maturity transformation) and 2Y (FOMC policy path) yields."
sidebar:
  label: "curve_slope"
---

- **Term Key**: `curve_slope`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

US Treasury yield curve slope comparing long-term 10Y yields against short-term 3M (bank maturity transformation) and 2Y (FOMC policy path) yields.

## Formula & Specification

$$
Slope\_10Y3M = FRED:T10Y3M \quad \cdot \quad Slope\_2s10s = DGS10 - DGS2 \quad \cdot \quad Inverted if < 0.00\%
$$

## Analytical Foundation

Estrella & Mishkin (1998) established 10Y−3M as the strongest 4-quarter recession predictor because negative slopes compress bank maturity-transformation margins and slow credit creation. Pairing 2s10s adds forward FOMC path sensitivity, preventing premature Risk-On reads during pre-recession bull steepening.

## Market Impact

Deep inversion (< 0%) signals restrictive policy squeezing credit; rapid un-inversion driven by plunging 2Y/3M yields typically accompanies late-cycle volatility and defensive rotations.

## References

- Estrella & Mishkin (1998, Review of Economics and Statistics 80(1))
- Engstrom & Sharpe (2019, Financial Analysts Journal 75(4))

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_curve)
