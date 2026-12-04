---
title: "OFR Short-Term Funding Monitor (Repo Trio, MMF & 5-Category FSI)"
description: "US Treasury Office of Financial Research (OFR) wholesale funding and systemic stress suite spanning the three cleared US repo segments (Cleared Bilateral DVP, General Collateral Finance GCF, and Tri-Party rates and volumes), US Money Market Fund (MMF) asset allocations and FICC sponsored repo usage, and the daily OFR Financial Stress Index (FSI) decomposed into 5 additive categories (credit, equity valuation, safe assets, funding, and volatility)."
sidebar:
  label: "ofr_stfm_fsi"
---

- **Term Key**: `ofr_stfm_fsi`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

US Treasury Office of Financial Research (OFR) wholesale funding and systemic stress suite spanning the three cleared US repo segments (Cleared Bilateral DVP, General Collateral Finance GCF, and Tri-Party rates and volumes), US Money Market Fund (MMF) asset allocations and FICC sponsored repo usage, and the daily OFR Financial Stress Index (FSI) decomposed into 5 additive categories (credit, equity valuation, safe assets, funding, and volatility).

## Formula & Specification

$$
Spread_{GCF-Tri} = r_{GCF} - r_{TriParty} \quad \cdot \quad Spread_{DVP-SOFR} = r_{DVP} - SOFR \quad \cdot \quad FSI_{Total} = \Sigma _{k=1}^{5} FSI_{k}
$$

## Analytical Foundation

The GCF minus Tri-Party spread measures interdealer balance-sheet intermediation premia under collateral congestion (Copeland, Duffie & Yang, 2021). Tracking MMF allocations to FICC sponsored repo quantifies non-bank Treasury absorption elasticity as ON RRP buffers shrink, while the OFR FSI (Monin, 2019) aggregates 33 daily financial variables into 5 zero-centered additive categories alongside US, other advanced, and emerging-market regional sub-indices.

## Market Impact

Widening GCF − Tri-Party or DVP − SOFR spreads alongside positive FSI (> 0) and shrinking MMF liquidity buffers precede forced collateral deleveraging across Treasuries, equities, and high-beta crypto assets.

## References

- Office of Financial Research (OFR), Short-Term Funding Monitor & US Money Market Fund Monitor
- Monin (2019), The OFR Financial Stress Index, Risks 7(1)
- Copeland, Duffie & Yang (2021), Reserves Were Not So Ample After All, NBER Working Paper 29090

## Related Models & Terms

- **Model Specification**: [Layers 1B & 2B: Daily Pulse & Shapley R²](/models/daily-pulse-shapley/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_plumbing)
