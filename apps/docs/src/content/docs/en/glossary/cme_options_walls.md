---
title: "CME Options OI Walls, Front PCR & Max Pain"
description: "Per-strike CME options Open Interest concentration (Call Wall, Put Wall), front-contract Put/Call OI ratio, and Max Pain strike minimizing aggregate option-holder intrinsic payoff."
sidebar:
  label: "cme_options_walls"
---

- **Glossary Key**: `cme_options_walls`
- **Domain**: `futures_flow`
- **Layer Stage**: `local`

## Definition

Per-strike CME options Open Interest concentration (Call Wall, Put Wall), front-contract Put/Call OI ratio, and Max Pain strike minimizing aggregate option-holder intrinsic payoff.

## Formula & Specification

```text
PCR = Put_OI / Call_OI · MaxPain = argmin_K [Σ Call_OI·max(0, K−S) + Σ Put_OI·max(0, S−K)]
```

## Analytical Foundation

Option dealers running large short-option books dynamically delta-hedge in underlying futures. Heavy OI strikes act as pinning buffers under positive dealer gamma and breakout accelerators once breached.

## Market Impact

Call Walls act as natural hedging resistance and Put Walls as support cushions; extreme PCR readings flag crowded downside protection.

## References

- CME Group Options Settlements & Clearing OI Framework
- Ni, Pearson & Poteshman (2005, JFE — Stock Price Clustering on Option Expiration Dates)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
