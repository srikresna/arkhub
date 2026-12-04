---
title: "Regime Score (−2 to +2)"
description: "Composite US macro compass standardizing policy stance, real yields, underlying inflation, real growth, net liquidity, and credit stress onto a −2 to +2 scale."
sidebar:
  label: "regime_score"
---

- **Term Key**: `regime_score`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Composite US macro compass standardizing policy stance, real yields, underlying inflation, real growth, net liquidity, and credit stress onto a −2 to +2 scale.

## Formula & Specification

$$
clip(\Sigma (W_k \quad \cdot \quad z_k) / \Sigma W_k, -2, +2) \quad \cdot \quad W = {A:20\%, B:20\%, C:15\%, D:15\%, E:15\%, F:15\%} \quad \cdot \quad clip(z_i, ±3\sigma )
$$

## Analytical Foundation

Each pillar aggregates orthogonal factors winsorized at ±3σ to prevent single-outlier dominance. Signs are unified (+z = accommodative/Risk-On, −z = restrictive/Risk-Off). Higher weight on Policy & Real Yields (40% combined) reflects AQR and Fed FCI-G evidence that discount rates lead growth and credit cycles.

## Market Impact

Scores ≥ +0.30 classify as RISK-ON (supporting cyclical risk exposure); scores between −0.30 and +0.30 denote NEUTRAL / TRANSITION; scores ≤ −0.30 classify as RISK-OFF (calling for tighter risk budgets, smaller sizing, and defensive tilts).

## References

- Ilmanen, Maloney & Ross (2014, AQR / JPM)
- Ajello et al. (2023, Federal Reserve FCI-G)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/) · [`pillar_c`](/glossary/pillar_c/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
