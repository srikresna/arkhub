---
title: "CORRA (Canadian Overnight Repo Rate Average · Bank of Canada)"
description: "Canada's overnight risk-free repo benchmark administered by the Bank of Canada from general-collateral Government of Canada repo transactions, replacing CDOR as the canonical anchor for CAD OIS pricing and USDCAD XCCY basis."
sidebar:
  label: "corra_canada"
---

- **Term Key**: `corra_canada`
- **Domain**: `macro`
- **Layer Stage**: `raw`

## Definition

Canada's overnight risk-free repo benchmark administered by the Bank of Canada from general-collateral Government of Canada repo transactions, replacing CDOR as the canonical anchor for CAD OIS pricing and USDCAD XCCY basis.

## Formula & Specification

$$
Basis\_CORRA = (CORRA_t - BoC\_Target_t) \times  100 bp
$$

## Analytical Foundation

The Bank of Canada publishes CORRA daily via its Valet API to measure real general-collateral GoC repo funding conditions. Persistent trading of CORRA above the BoC policy target flags tighter Canadian settlement balances and feeds directly into USDCAD forward hedging costs.

## Market Impact

Narrowing CORRA/2Y GoC differentials against US SOFR/2Y supports CAD strength (lower USDCAD); persistent CORRA repo tightness also widens negative USDCAD XCCY basis.

## References

- Bank of Canada, CORRA Methodology & Valet Statistical API
- Du, Tepper & Verdelhan (2018), Deviations from Covered Interest Rate Parity, Journal of Finance 73(3)

## Related Models & Terms

- **Model Specification**: [G8 FX & Central Banks Desk (I-102)](/desks/g8-fx-central-banks/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_global_fx)
