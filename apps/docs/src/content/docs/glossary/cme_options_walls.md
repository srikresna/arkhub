---
title: "CME Options OI Walls, Front PCR & Max Pain"
description: "Per-strike CME options Open Interest concentration (Call Wall, Put Wall), front-contract Put/Call OI ratio, and Max Pain strike minimizing aggregate option-holder intrinsic payoff."
sidebar:
  label: "cme_options_walls"
---

- **Term Key**: `cme_options_walls`
- **Domain**: `futures_flow`
- **Layer Stage**: `local`

## Definition

Per-strike CME options Open Interest concentration (Call Wall, Put Wall), front-contract Put/Call OI ratio, and Max Pain strike minimizing aggregate option-holder intrinsic payoff.

## Formula & Specification

$$
PCR = Put\_OI / Call\_OI \quad \cdot \quad MaxPain = argmin\_K [\Sigma  Call\_OI\cdot max(0, K-S) + \Sigma  Put\_OI\cdot max(0, S-K)]
$$

## Analytical Foundation

Option dealers running large short-option books dynamically delta-hedge in underlying futures. Heavy OI strikes act as pinning buffers under positive dealer gamma and breakout accelerators once breached.

## Market Impact

Call Walls act as natural hedging resistance and Put Walls as support cushions; extreme PCR readings flag crowded downside protection.

## References

- CME Group Options Settlements & Clearing OI Framework
- Ni, Pearson & Poteshman (2005, JFE: Stock Price Clustering on Option Expiration Dates)

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`futures_flow`](/glossary/futures_flow/) · [`cvol_surface`](/glossary/cvol_surface/) · [`cme_rnsk_basis_momentum`](/glossary/cme_rnsk_basis_momentum/) · [`comex_registered_eligible`](/glossary/comex_registered_eligible/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cme)
