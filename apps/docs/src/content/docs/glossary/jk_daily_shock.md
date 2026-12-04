---
title: "Jarociński–Karadi Daily Shock Classification (60D)"
description: "Classifies daily macro shocks into 6 regimes (MONETARY_HAWKISH, DOVISH_EASING, GROWTH_UP, INFLATION_SUPPLY, RISK_OFF_FLIGHT, QUIET) using joint co-movement of 2Y yields (DGS2), 10Y breakevens (T10YIE), 10Y real yields (DFII10), and S&P 500 futures (ES1) standardized over a fast 60-day window."
sidebar:
  label: "jk_daily_shock"
---

- **Term Key**: `jk_daily_shock`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Classifies daily macro shocks into 6 regimes (MONETARY_HAWKISH, DOVISH_EASING, GROWTH_UP, INFLATION_SUPPLY, RISK_OFF_FLIGHT, QUIET) using joint co-movement of 2Y yields (DGS2), 10Y breakevens (T10YIE), 10Y real yields (DFII10), and S&P 500 futures (ES1) standardized over a fast 60-day window.

## Formula & Specification

$$
z\_x = (\Delta x_t - \mu _{60d}) / \sigma _{60d} \quad \cdot \quad DGS2↑ + ES1↓ \to MONETARY\_HAWKISH (or INFLATION\_SUPPLY if T10YIE↑ > DFII10↑) \quad \cdot \quad DGS2↑ + ES1↑ \to GROWTH\_UP
$$

## Analytical Foundation

Jarociński & Karadi (2020, AEJ: Macroeconomics) proved that rising yields carry opposite implications depending on equity co-movement: yields up with equities down identifies a pure hawkish policy or inflation-supply shock, whereas yields up with equities up identifies a positive growth/information shock.

## Market Impact

MONETARY_HAWKISH pressures equities, gold, and crypto while lifting USD; GROWTH_UP supports equities, copper, and energy; INFLATION_SUPPLY favors gold and energy; RISK_OFF_FLIGHT bids gold and DXY while weighing on cyclicals.

## References

- Jarociński & Karadi (2020), 'Deconstructing Monetary Policy Surprises', AEJ: Macroeconomics 12(2)

## Related Models & Terms

- **Model Specification**: [Layers 1B & 2B: Daily Pulse & Shapley R²](/models/daily-pulse-shapley/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_rates)
