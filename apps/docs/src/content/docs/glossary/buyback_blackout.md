---
title: "Corporate Buyback Blackout Weight Percentage (Rule 10b-18)"
description: "Percentage of SPY (S&P 500) and QQQ (Nasdaq-100) index weight currently inside the voluntary pre-earnings corporate share-repurchase blackout window, standardized as [report_date − 30 days, report_date + 2 days]."
sidebar:
  label: "buyback_blackout"
---

- **Term Key**: `buyback_blackout`
- **Domain**: `finra`
- **Layer Stage**: `local`

## Definition

Percentage of SPY (S&P 500) and QQQ (Nasdaq-100) index weight currently inside the voluntary pre-earnings corporate share-repurchase blackout window, standardized as [report_date − 30 days, report_date + 2 days].

## Formula & Specification

$$
BlackoutPct_t = \Sigma _{i: t \in  [E_i - 30d, E_i + 2d]} w_i \quad \cdot \quad PeakBlackout \iff  BlackoutPct_t \ge  50\%
$$

## Analytical Foundation

Corporate share repurchases form one of the largest volatility-insensitive bids in US equities (Busch & Obernberger, 2017). Ahead of quarterly earnings releases, most issuers pause discretionary repurchases outside pre-scheduled Rule 10b5-1 plans to comply with SEC Rule 10b-18 insider-trading safeguards.

## Market Impact

When blackout weight reaches ≥ 50% (PEAK_BLACKOUT), corporate bid depth thins, leaving US equity indices (ES1/NQ1) more vulnerable to air-pocket drawdowns during macro shocks or VIX spikes.

## References

- SEC Rule 10b-18 Safe Harbor & Rule 10b5-1 Repurchase Governance
- Busch & Obernberger (2017), Actual Share Repurchases, Price Efficiency, and the Information Content of Stock Prices, Review of Financial Studies 30(1)

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`finra_short`](/glossary/finra_short/) · [`sector_rotation_pe`](/glossary/sector_rotation_pe/) · [`ndx100_breadth`](/glossary/ndx100_breadth/) · [`constituent_dix`](/glossary/constituent_dix/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_equity)
