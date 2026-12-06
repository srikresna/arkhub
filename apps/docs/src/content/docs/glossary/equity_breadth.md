---
title: "S&P 500 Constituent Equity Breadth (A/D & EW vs CW)"
description: "Measures how broadly S&P 500 constituents participate in an index move, comparing equal-weight returns against mega-cap-dominated cap-weight returns."
sidebar:
  label: "equity_breadth"
---

- **Term Key**: `equity_breadth`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Measures how broadly S&P 500 constituents participate in an index move, comparing equal-weight returns against mega-cap-dominated cap-weight returns.

## Formula & Specification

$$
\%Adv = Advances / (Advances + Declines + Unchanged) \quad \cdot \quad Spread\_EW\_CW = (Return\_EW - Return\_CW) \times  10,000 bp
$$

## Analytical Foundation

Cap-weighted indices can advance even while most constituents decline due to top-10 concentration. Negative breadth divergences between rising cap-weight indices and narrowing equal-weight participation historically precede fragile drawdowns.

## Market Impact

Broad rallies confirm durable ES1/NQ1/YM1 trends; narrow mega-cap leadership warns of air-pocket pullbacks.

## References

- Zweig (1986) Market Breadth Thrust
- S&P Dow Jones Indices Concentration & Equal-Weight Research

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
