---
title: "Layer 2B: Active Macro Drivers Now (Exact Shapley R² · D=0)"
description: "Exact attribution of daily asset return variance explained by contemporaneous (D=0) macro factors using Exact Shapley R² (Lindeman–Merenda–Gold) and 18-day half-life EWMA standardized betas, using lag-0 daily market DXY and strictly excluding own-asset volatility (VIX on equities, GVZ on gold)."
sidebar:
  label: "active_drivers_shapley"
---

- **Term Key**: `active_drivers_shapley`
- **Domain**: `impact`
- **Layer Stage**: `main`

## Definition

Exact attribution of daily asset return variance explained by contemporaneous (D=0) macro factors using Exact Shapley R² (Lindeman–Merenda–Gold) and 18-day half-life EWMA standardized betas, using lag-0 daily market DXY and strictly excluding own-asset volatility (VIX on equities, GVZ on gold).

## Formula & Specification

$$
\phi _i = \Sigma _{S\subseteq F\setminus \{i\}} [|S|!(K-|S|-1)!/K!] \quad \cdot \quad (R^2\_w(S\cup {i}) - R^2\_w(S)) \quad \cdot \quad \Sigma \phi _i = R^2\_total \quad \cdot \quad w_t = 0.5^{(T-1-t)/18}
$$

## Analytical Foundation

When macro factors co-move (such as DXY and 10Y real yields), sequential R² depends on variable ordering. Exact Shapley R² (Shapley, 1953; Lindeman, Merenda & Gold, 1980) averages marginal R² across all 2^K subsets so contributions sum exactly to total R². An 18-day half-life EWMA highlights the currently dominant regime while excluding own-asset volatility avoids mechanical price-vol tautologies.

## Market Impact

Identifies which macro factors are actively driving an asset today (attribution, not forecast), focusing attention on dominant catalysts rather than dormant narratives.

## References

- Shapley (1953), Contributions to the Theory of Games
- Lindeman, Merenda & Gold (1980), Introduction to Bivariate and Multivariate Analysis

## Related Models & Terms

- **Model Specification**: [Layers 1B & 2B: Daily Pulse & Shapley R²](/models/daily-pulse-shapley/)
- **Related Glossary Terms**: [`fast_daily_bias`](/glossary/fast_daily_bias/) · [`morning_digest`](/glossary/morning_digest/) · [`crypto_risk_gate`](/glossary/crypto_risk_gate/) · [`metals_defensive_overlay`](/glossary/metals_defensive_overlay/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=overview)
