---
title: "Layer 2B — Active Macro Drivers Now (Exact Shapley R² · D=0)"
description: "Exact attribution of daily asset return variance explained by contemporaneous (D=0) macro factors using Exact Shapley R² (Lindeman–Merenda–Gold) and 18-day half-life EWMA standardized betas, using lag-0 daily market DXY and strictly excluding own-asset volatility (VIX on equities, GVZ on gold)."
sidebar:
  label: "active_drivers_shapley"
---

- **Glossary Key**: `active_drivers_shapley`
- **Domain**: `impact`
- **Layer Stage**: `main`

## Definition

Exact attribution of daily asset return variance explained by contemporaneous (D=0) macro factors using Exact Shapley R² (Lindeman–Merenda–Gold) and 18-day half-life EWMA standardized betas, using lag-0 daily market DXY and strictly excluding own-asset volatility (VIX on equities, GVZ on gold).

## Formula & Specification

```text
φ_i = Σ_{S⊆F\{i}} [|S|!(K−|S|−1)!/K!] · (R²_w(S∪{i}) − R²_w(S)) · Σφ_i = R²_total · w_t = 0.5^{(T−1−t)/18}
```

## Analytical Foundation

When macro factors co-move (such as DXY and 10Y real yields), sequential R² depends on variable ordering. Exact Shapley R² (Shapley, 1953; Lindeman, Merenda & Gold, 1980) averages marginal R² across all 2^K subsets so contributions sum exactly to total R². An 18-day half-life EWMA highlights the currently dominant regime while excluding own-asset volatility avoids mechanical price-vol tautologies.

## Market Impact

Identifies which macro factors are actively driving an asset today (attribution, not forecast), focusing attention on dominant catalysts rather than dormant narratives.

## References

- Shapley (1953), Contributions to the Theory of Games
- Lindeman, Merenda & Gold (1980), Introduction to Bivariate and Multivariate Analysis

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
