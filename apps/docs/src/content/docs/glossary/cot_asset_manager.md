---
title: "COT: Asset Manager / Institutional (TFF)"
description: "Pension funds, mutual funds, and institutional allocators in financial futures (FX, indices, crypto) from the weekly CFTC TFF report."
sidebar:
  label: "cot_asset_manager"
---

- **Term Key**: `cot_asset_manager`
- **Domain**: `cot`
- **Layer Stage**: `raw`

## Definition

Pension funds, mutual funds, and institutional allocators in financial futures (FX, indices, crypto) from the weekly CFTC TFF report.

## Formula & Specification

$$
Net \% OI = (Long - Short) / OpenInterest \quad \cdot \quad z\_3y = zscore(Net \% OI, 156w)
$$

## Analytical Foundation

CFTC segregates financial participants by economic mandate. Asset Managers operate on multi-quarter allocation mandates, so normalizing net exposure by Open Interest over a 156-week (3-year) rolling window isolates durable structural trend shifts.

## Market Impact

Sustained Asset Manager positioning shifts confirm medium-term swing trends with lower noise.

## References

- CFTC Traders in Financial Futures (TFF) Explanatory Notes

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`cot_leveraged_funds`](/glossary/cot_leveraged_funds/) · [`cot_managed_money`](/glossary/cot_managed_money/) · [`cot_producer_commercial`](/glossary/cot_producer_commercial/) · [`cot_swap_dealer`](/glossary/cot_swap_dealer/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cot)
