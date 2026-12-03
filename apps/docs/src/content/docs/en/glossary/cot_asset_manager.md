---
title: "COT — Asset Manager / Institutional (TFF)"
description: "Pension funds, mutual funds, and institutional allocators in financial futures (FX, indices, crypto) from the weekly CFTC TFF report."
sidebar:
  label: "cot_asset_manager"
---

- **Glossary Key**: `cot_asset_manager`
- **Domain**: `cot`
- **Layer Stage**: `raw`

## Definition

Pension funds, mutual funds, and institutional allocators in financial futures (FX, indices, crypto) from the weekly CFTC TFF report.

## Formula & Specification

```text
Net % OI = (Long − Short) / OpenInterest · z_3y = zscore(Net % OI, 156w)
```

## Analytical Foundation

CFTC segregates financial participants by economic mandate. Asset Managers operate on multi-quarter allocation mandates, so normalizing net exposure by Open Interest over a 156-week (3-year) rolling window isolates durable structural trend shifts.

## Market Impact

Sustained Asset Manager positioning shifts confirm medium-term swing trends with lower noise.

## References

- CFTC Traders in Financial Futures (TFF) Explanatory Notes

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
