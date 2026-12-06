---
title: "FINRA Off-Exchange Short Volume"
description: "Daily off-exchange short volume ratio aggregated across all FINRA venues, standardized via 20-day rolling z-score."
sidebar:
  label: "finra_short"
---

- **Term Key**: `finra_short`
- **Domain**: `finra`
- **Layer Stage**: `local`

## Definition

Daily off-exchange short volume ratio aggregated across all FINRA venues, standardized via 20-day rolling z-score.

## Formula & Specification

$$
ShortRatio = \Sigma (ShortVol) / \Sigma (TotalVol) \quad \cdot \quad z\_20d = zscore(ShortRatio, 20d)
$$

## Analytical Foundation

Market-making mechanics create a structural ~35–45% baseline off-exchange short ratio; standardizing via a 20-day ticker-specific z-score isolates abnormal institutional hedging or distribution.

## Market Impact

Persistent elevated z-scores flag aggressive hedging/distribution; depressed z-scores on strength signal clean accumulation.

## References

- FINRA Reg SHO Daily Short Sale Volume Files Specification

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`sector_rotation_pe`](/glossary/sector_rotation_pe/) · [`ndx100_breadth`](/glossary/ndx100_breadth/) · [`constituent_dix`](/glossary/constituent_dix/) · [`buyback_blackout`](/glossary/buyback_blackout/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_equity)
