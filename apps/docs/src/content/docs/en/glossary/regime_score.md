---
title: "Regime Score (−2 to +2)"
description: "Composite US macro compass standardizing policy stance, real yields, underlying inflation, real growth, net liquidity, and credit stress onto a −2 to +2 scale."
sidebar:
  label: "regime_score"
---

- **Glossary Key**: `regime_score`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Composite US macro compass standardizing policy stance, real yields, underlying inflation, real growth, net liquidity, and credit stress onto a −2 to +2 scale.

## Formula & Specification

```text
clip(Σ(W_k · z_k) / ΣW_k, −2, +2) · W = {A:20%, B:20%, C:15%, D:15%, E:15%, F:15%} · clip(z_i, ±3σ)
```

## Analytical Foundation

Each pillar aggregates orthogonal factors winsorized at ±3σ to prevent single-outlier dominance. Signs are unified (+z = accommodative/Risk-On, −z = restrictive/Risk-Off). Higher weight on Policy & Real Yields (40% combined) reflects AQR and Fed FCI-G evidence that discount rates lead growth and credit cycles.

## Market Impact

Scores above +0.5 favor risk-on exposure; scores below −0.5 call for tighter risk budgets, smaller sizing, and defensive tilts.

## References

- Ilmanen, Maloney & Ross (2014, AQR / JPM)
- Ajello et al. (2023, Federal Reserve FCI-G)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
