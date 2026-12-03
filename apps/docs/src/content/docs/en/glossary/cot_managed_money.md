---
title: "COT — Managed Money (Commodity Speculators)"
description: "Speculative funds and CTAs in CFTC Disaggregated Commodity COT (gold, silver, crude, copper)."
sidebar:
  label: "cot_managed_money"
---

- **Glossary Key**: `cot_managed_money`
- **Domain**: `cot`
- **Layer Stage**: `raw`

## Definition

Speculative funds and CTAs in CFTC Disaggregated Commodity COT (gold, silver, crude, copper).

## Formula & Specification

```text
Net % OI = (MM_Long − MM_Short) / OI · Crowded at |z_156w| > 2.0
```

## Analytical Foundation

In CFTC Disaggregated COT, Managed Money tracks speculative trend-following capital. A 3-year rolling z-score quantifies whether trend flows have room to run or are saturated.

## Market Impact

Extreme Managed Money net longs warn of sharp air-pocket pullbacks even inside bull trends.

## References

- CFTC Disaggregated Commitments of Traders Explanatory Notes
- Kang, Rouwenhorst & Tang (2020, Journal of Finance)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
