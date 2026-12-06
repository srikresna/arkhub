---
title: "COT: Leveraged Funds (Hedge Funds)"
description: "Hedge funds, CTAs, and active leveraged speculators in CFTC TFF financial futures."
sidebar:
  label: "cot_leveraged_funds"
---

- **Term Key**: `cot_leveraged_funds`
- **Domain**: `cot`
- **Layer Stage**: `raw`

## Definition

Hedge funds, CTAs, and active leveraged speculators in CFTC TFF financial futures.

## Formula & Specification

```text
Crowding Flag: |z_156w(Net % OI)| > 2.0
```

## Analytical Foundation

Unlike Asset Managers, Leveraged Funds run tighter leverage and stop-loss constraints. When 3-year net % OI exceeds ±2σ, marginal flow capacity thins and forced squeeze risk rises sharply.

## Market Impact

Extreme Leveraged Fund crowding (|z| > 2) diverging from Asset Managers flags sharp squeeze risk.

## References

- CFTC TFF Classification
- Brunnermeier & Pedersen (2009) Funding Liquidity

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`cot_asset_manager`](/glossary/cot_asset_manager/) · [`cot_managed_money`](/glossary/cot_managed_money/) · [`cot_producer_commercial`](/glossary/cot_producer_commercial/) · [`cot_swap_dealer`](/glossary/cot_swap_dealer/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cot)
