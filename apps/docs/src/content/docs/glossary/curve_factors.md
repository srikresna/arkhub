---
title: "Fixed-Income Curve Factors (2s5s10s Curvature, Front-End 1Y−3M & Kinks)"
description: "Four institutional fixed-income signals extracted from the full US Treasury Par Curve (1M–30Y): 2s5s10s Belly Butterfly Curvature, Front-End Policy Path (1Y−3M & 6M−3M), T-Bill Kink (3M−1M), and 20Y Long-End Liquidity Kink."
sidebar:
  label: "curve_factors"
---

- **Term Key**: `curve_factors`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Four institutional fixed-income signals extracted from the full US Treasury Par Curve (1M–30Y): 2s5s10s Belly Butterfly Curvature, Front-End Policy Path (1Y−3M & 6M−3M), T-Bill Kink (3M−1M), and 20Y Long-End Liquidity Kink.

## Formula & Specification

$$
2s5s10s = 2\times 5Y - (2Y + 10Y) \quad \cdot \quad FrontEnd = 1Y - 3M \& 6M - 3M \quad \cdot \quad BillKink = 3M - 1M \quad \cdot \quad Kink20Y = 20Y - 0.5\times (10Y + 30Y)
$$

## Analytical Foundation

Litterman & Scheinkman (1991, JFI) show >98% of Treasury curve variance is driven by Level, Slope, and Curvature (2s5s10s Butterfly), where belly cheapening often flags peak hawkishness ahead of Fed pivots. Front-end 1Y−3M & 6M−3M follow Engstrom & Sharpe (2019, FAJ) to price upcoming FOMC cuts/hikes directly, while the 20Y kink tracks long-end off-the-run dealer liquidity stress.

## Market Impact

Deeply negative 1Y−3M (≤ −25bp) signals market-priced Fed cuts (gold/duration tailwind); positive 2s5s10s surges flag peak hawkish pressure; 20Y kink ≥ +20bp signals long-end Treasury liquidity dislocation.

## References

- Litterman & Scheinkman (1991, Journal of Fixed Income: Common Factors Affecting Bond Returns)
- Engstrom & Sharpe (2019, FAJ 75(4): Near-Term Forward Yield Spread)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_curve)
