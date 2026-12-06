---
title: "Sovereign & Physical Vault Flows (TIC · PBoC · LBMA · LME)"
description: "Tracks foreign official & private US Treasury holdings (TIC), PBoC official gold reserves, London Bullion Market (LBMA) physical gold/silver vaults, and LME off-warrant copper stocks."
sidebar:
  label: "sovereign_physical_flows"
---

- **Term Key**: `sovereign_physical_flows`
- **Domain**: `etf_flows`
- **Layer Stage**: `local`

## Definition

Tracks foreign official & private US Treasury holdings (TIC), PBoC official gold reserves, London Bullion Market (LBMA) physical gold/silver vaults, and LME off-warrant copper stocks.

## Formula & Specification

$$
Physical Tightness = \Delta Vault\_Stocks (LBMA/LME) \quad \cdot \quad Sovereign Demand = \Delta PBoC\_Gold\_Tonnes \& \Delta TIC\_UST (\$B)
$$

## Analytical Foundation

Beyond daily ETF flows, medium-term gold, silver, copper, and long-end US yields respond to physical vault balances and central-bank reserve reallocation. Foreign TIC outflows widen US term premia, while PBoC gold buying establishes a structural price floor.

## Market Impact

Sustained PBoC gold accumulation and declining LBMA/LME physical inventories provide structural bullish tailwinds for metals.

## References

- US Department of the Treasury International Capital (TIC) System
- People's Bank of China (PBoC) Official Reserve Assets
- LBMA London Vault Holdings & LME Off-Warrant Stock Reports

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`etf_flows`](/glossary/etf_flows/) · [`etf_issuers_legend`](/glossary/etf_issuers_legend/) · [`ofac_shadow_fleet`](/glossary/ofac_shadow_fleet/) · [`f13_etf_crowding`](/glossary/f13_etf_crowding/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_etf)
