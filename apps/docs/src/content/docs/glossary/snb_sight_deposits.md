---
title: "SNB Weekly Sight Deposits & 4-Week Intervention Z-Score"
description: "Weekly domestic and foreign bank sight deposits held at the Swiss National Bank (SNB:SIGHT_DEPOSITS_TOTAL), tracked via its 4-week rolling change Z-score over a 52-week lookback as a high-frequency proxy for SNB FX intervention."
sidebar:
  label: "snb_sight_deposits"
---

- **Term Key**: `snb_sight_deposits`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Weekly domestic and foreign bank sight deposits held at the Swiss National Bank (SNB:SIGHT_DEPOSITS_TOTAL), tracked via its 4-week rolling change Z-score over a 52-week lookback as a high-frequency proxy for SNB FX intervention.

## Formula & Specification

$$
\Delta 4W = Sight(t) - Sight(t-4) \quad \cdot \quad Z\_4W = (\Delta 4W - \mu_{52W}) / \sigma_{52W} \quad \cdot \quad Surge \iff  Z\_4W \ge  +2.0
$$

## Analytical Foundation

When the SNB sells Swiss francs to purchase foreign currency and cap excessive CHF appreciation, newly created CHF reserves appear directly as jumps in Monday morning weekly sight-deposit balances. Although SNB Bills and repo absorption modulate baseline levels, a 4-week surge Z ≥ +2.0σ remains the fastest institutional early-warning indicator ahead of quarterly official intervention disclosures.

## Market Impact

A 4-week Z-score ≥ +2.0σ warns that the SNB is leaning against CHF strength, raising snapback risk for crowded USDCHF or EURCHF short positions.

## References

- Swiss National Bank (SNB), Weekly Sight Deposits Statistical Release
- Kugler (2020), Swiss National Bank Foreign Exchange Interventions and Sight Deposits, Swiss Journal of Economics and Statistics

## Related Models & Terms

- **Model Specification**: [G8 FX & Central Banks Desk (I-102)](/desks/g8-fx-central-banks/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_global_fx)
