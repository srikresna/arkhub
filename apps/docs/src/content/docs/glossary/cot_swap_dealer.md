---
title: "COT: Swap Dealer / Bank Intermediary"
description: "Investment banks and OTC dealers hedging client swap and ETF exposure in listed futures."
sidebar:
  label: "cot_swap_dealer"
---

- **Term Key**: `cot_swap_dealer`
- **Domain**: `cot`
- **Layer Stage**: `raw`

## Definition

Investment banks and OTC dealers hedging client swap and ETF exposure in listed futures.

## Formula & Specification

$$
Swap Dealer Net \% OI = (Swap\_Long - Swap\_Short) / OI
$$

## Analytical Foundation

Swap Dealers intermediate OTC client swaps, commodity index funds, and ETF creation hedges; abrupt shifts reveal off-exchange institutional capital entering before CTA trend signals trigger.

## Market Impact

Sharp Swap Dealer shifts while funds are flat often precede large directional moves.

## References

- CFTC Disaggregated COT Methodology

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`cot_asset_manager`](/glossary/cot_asset_manager/) · [`cot_leveraged_funds`](/glossary/cot_leveraged_funds/) · [`cot_managed_money`](/glossary/cot_managed_money/) · [`cot_producer_commercial`](/glossary/cot_producer_commercial/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cot)
