---
title: "DIY Constituent Dark Pool Index (DIX · FINRA Reg SHO)"
description: "Dollar-weighted S&P 500 and Nasdaq-100 constituent dark-pool accumulation index computed from daily FINRA Reg SHO short volume weighted by constituent closing prices: Σ(short_vol · close) / Σ(total_vol · close), paired with 20-day and 60-day rolling Z-scores."
sidebar:
  label: "constituent_dix"
---

- **Term Key**: `constituent_dix`
- **Domain**: `finra`
- **Layer Stage**: `local`

## Definition

Dollar-weighted S&P 500 and Nasdaq-100 constituent dark-pool accumulation index computed from daily FINRA Reg SHO short volume weighted by constituent closing prices: Σ(short_vol · close) / Σ(total_vol · close), paired with 20-day and 60-day rolling Z-scores.

## Formula & Specification

$$
DIX_t = \Sigma _{i \in  Index} (ShortVol_{i,t} \quad \cdot \quad Close_{i,t}) / \Sigma _{i \in  Index} (TotalVol_{i,t} \quad \cdot \quad Close_{i,t}) \quad \cdot \quad z_{60d} = (DIX_t - \mu _{60}) / \sigma _{60}
$$

## Analytical Foundation

In US equity microstructure (SqueezeMetrics methodology on FINRA Reg SHO feeds), off-exchange market makers mechanically print short sales when filling large institutional buy blocks inside dark pools. Elevated constituent DIX (≥ 45% or z_60d ≥ +1.0) therefore indicates institutional accumulation bias, opposite in polarity to single-ETF short ratios driven by hedging.

## Market Impact

S&P 500/NDX100 constituent DIX rising above 45% during pullbacks signals institutional dip absorption; depressed DIX below 40% during index rallies warns of narrow real-money sponsorship.

## References

- FINRA Reg SHO Daily Short Sale Volume Files (TRF / ADF / ORF)
- SqueezeMetrics White Paper, Dark Pools, Short Volume, and the Dark Index (DIX)

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`finra_short`](/glossary/finra_short/) · [`sector_rotation_pe`](/glossary/sector_rotation_pe/) · [`ndx100_breadth`](/glossary/ndx100_breadth/) · [`buyback_blackout`](/glossary/buyback_blackout/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_equity)
