---
title: "Inflation Pipeline & Sticky vs Flexible CPI Decomposition"
description: "Separates persistent slow-moving prices (Atlanta Sticky CPI & Cleveland Median CPI) from volatile components (Flexible CPI), alongside upstream producer prices (PPI) and global grain costs."
sidebar:
  label: "inflation_pipeline"
---

- **Term Key**: `inflation_pipeline`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Separates persistent slow-moving prices (Atlanta Sticky CPI & Cleveland Median CPI) from volatile components (Flexible CPI), alongside upstream producer prices (PPI) and global grain costs.

## Formula & Specification

$$
Sticky - Flexible Spread \quad \cdot \quad Upstream Lead: Global Grains \& PPI \to Core Goods/Services CPI (1-3 months)
$$

## Analytical Foundation

Bryan & Meyer (2010, Atlanta Fed) showed Sticky prices embed forward-looking inflation expectations and predict 12–24m inflation better than Flexible prices, while PPI and grains lead headline pass-through.

## Market Impact

Elevated Sticky and Median CPI keep the Fed restrictive even when volatile Flexible/energy prices dip.

## References

- Bryan & Meyer (2010, Federal Reserve Bank of Atlanta: Are Some Prices in the CPI More Forward Looking than Others?)
- Cleveland Fed Median CPI Methodology

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
