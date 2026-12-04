---
title: "COT: Managed Money (Commodity Speculators)"
description: "Speculative funds and CTAs in CFTC Disaggregated Commodity COT (gold, silver, crude, copper)."
sidebar:
  label: "cot_managed_money"
---

- **Term Key**: `cot_managed_money`
- **Domain**: `cot`
- **Layer Stage**: `raw`

## Definition

Speculative funds and CTAs in CFTC Disaggregated Commodity COT (gold, silver, crude, copper).

## Formula & Specification

$$
Net \% OI = (MM\_Long - MM\_Short) / OI \quad \cdot \quad Crowded at |z\_156w| > 2.0
$$

## Analytical Foundation

In CFTC Disaggregated COT, Managed Money tracks speculative trend-following capital. A 3-year rolling z-score quantifies whether trend flows have room to run or are saturated.

## Market Impact

Extreme Managed Money net longs warn of sharp air-pocket pullbacks even inside bull trends.

## References

- CFTC Disaggregated Commitments of Traders Explanatory Notes
- Kang, Rouwenhorst & Tang (2020, Journal of Finance)

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`cot_asset_manager`](/glossary/cot_asset_manager/) · [`cot_leveraged_funds`](/glossary/cot_leveraged_funds/) · [`cot_producer_commercial`](/glossary/cot_producer_commercial/) · [`cot_swap_dealer`](/glossary/cot_swap_dealer/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cot)
