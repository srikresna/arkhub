---
title: "BIS Credit-to-GDP Gap (Basel III Macroprudential Gauge)"
description: "Deviation of US private non-financial credit-to-GDP from its one-sided long-run Hodrick–Prescott trend published officially by the Bank for International Settlements (BIS)."
sidebar:
  label: "bis_credit_gap"
---

- **Glossary Key**: `bis_credit_gap`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Deviation of US private non-financial credit-to-GDP from its one-sided long-run Hodrick–Prescott trend published officially by the Bank for International Settlements (BIS).

## Formula & Specification

```text
Credit_Gap_t = (Private_Credit / GDP)_t − Trend_HP(λ=400,000)_t (pp) · Basel III Alarm ≥ +10 pp
```

## Analytical Foundation

Drehmann, Borio & Tsatsaronis (2011, BIS) established the Credit-to-GDP gap as the strongest cross-country early warning indicator of systemic banking crises (adopted under Basel III for countercyclical capital buffers).

## Market Impact

Gaps above +10 pp flag systemic leverage fragility; negative gaps indicate the absence of private-sector credit bubble overhang.

## References

- Drehmann, Borio & Tsatsaronis (2011, BIS Working Paper No. 355)
- BIS Credit-to-GDP Gaps Official Statistics (WS_CREDIT_GAP)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
