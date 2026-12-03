---
title: "Jarociński–Karadi Daily Shock Classification (60D)"
description: "Classifies daily macro shocks into 6 regimes (MONETARY_HAWKISH, DOVISH_EASING, GROWTH_UP, INFLATION_SUPPLY, RISK_OFF_FLIGHT, QUIET) using joint co-movement of 2Y yields (DGS2), 10Y breakevens (T10YIE), 10Y real yields (DFII10), and S&P 500 futures (ES1) standardized over a fast 60-day window."
sidebar:
  label: "jk_daily_shock"
---

- **Glossary Key**: `jk_daily_shock`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Classifies daily macro shocks into 6 regimes (MONETARY_HAWKISH, DOVISH_EASING, GROWTH_UP, INFLATION_SUPPLY, RISK_OFF_FLIGHT, QUIET) using joint co-movement of 2Y yields (DGS2), 10Y breakevens (T10YIE), 10Y real yields (DFII10), and S&P 500 futures (ES1) standardized over a fast 60-day window.

## Formula & Specification

```text
z_x = (Δx_t − μ_{60d}) / σ_{60d} · DGS2↑ + ES1↓ → MONETARY_HAWKISH (atau INFLATION_SUPPLY bila T10YIE↑ > DFII10↑) · DGS2↑ + ES1↑ → GROWTH_UP
```

## Analytical Foundation

Jarociński & Karadi (2020, AEJ: Macroeconomics) proved that rising yields carry opposite implications depending on equity co-movement: yields up with equities down identifies a pure hawkish policy or inflation-supply shock, whereas yields up with equities up identifies a positive growth/information shock.

## Market Impact

MONETARY_HAWKISH pressures equities, gold, and crypto while lifting USD; GROWTH_UP supports equities, copper, and energy; INFLATION_SUPPLY favors gold and energy; RISK_OFF_FLIGHT bids gold and DXY while weighing on cyclicals.

## References

- Jarociński & Karadi (2020), 'Deconstructing Monetary Policy Surprises', AEJ: Macroeconomics 12(2)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
