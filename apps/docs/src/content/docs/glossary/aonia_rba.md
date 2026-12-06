---
title: "AONIA / RBA Interbank Overnight Cash Rate"
description: "Australia's interbank overnight cash rate (RBA Statistical Table F1) serving as the Reserve Bank of Australia's operational policy benchmark for AUD monetary stance and G8 carry differentials."
sidebar:
  label: "aonia_rba"
---

- **Term Key**: `aonia_rba`
- **Domain**: `macro`
- **Layer Stage**: `raw`

## Definition

Australia's interbank overnight cash rate (RBA Statistical Table F1) serving as the Reserve Bank of Australia's operational policy benchmark for AUD monetary stance and G8 carry differentials.

## Formula & Specification

$$
Implied\_RBA\_Path\_bp = (ACGB\_2Y_t - RBA\_CashTarget_t) \times  100 bp
$$

## Analytical Foundation

The Reserve Bank of Australia publishes the Cash Rate Target, realized AONIA, and Australian Government Bond (ACGB 2Y/10Y) curves in tables F1, F2, and F17. Given Australia's bulk-commodity export base, AONIA path repricing interacts tightly with the RBA I2 Index of Commodity Prices.

## Market Impact

Hawkish repricing in 2Y ACGB yields above the AONIA target alongside firm RBA bulk commodity prices bolsters AUDUSD and AUDJPY; dovish RBA pivots weigh across AUD crosses.

## References

- Reserve Bank of Australia, Statistical Tables F1, F2 & F17
- Chen, Rogoff & Rossi (2010), Can Exchange Rates Forecast Commodity Prices?, Quarterly Journal of Economics 125(3)

## Related Models & Terms

- **Model Specification**: [G8 FX & Central Banks Desk (I-102)](/desks/g8-fx-central-banks/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_global_fx)
