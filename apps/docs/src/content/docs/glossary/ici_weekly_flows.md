---
title: "ICI Weekly Combined Mutual Fund & ETF Flows"
description: "Official Investment Company Institute weekly estimated combined US mutual fund and ETF net flows ($M), broken down across domestic equity, world equity, taxable bond, municipal bond, hybrid, and commodity funds."
sidebar:
  label: "ici_weekly_flows"
---

- **Term Key**: `ici_weekly_flows`
- **Domain**: `flow`
- **Layer Stage**: `raw`

## Definition

Official Investment Company Institute weekly estimated combined US mutual fund and ETF net flows ($M), broken down across domestic equity, world equity, taxable bond, municipal bond, hybrid, and commodity funds.

## Formula & Specification

$$
Net\_Flow\_Weekly(\$M) = Est\_Weekly\_MF\_Flow + Est\_Weekly\_ETF\_Issuance
$$

## Analytical Foundation

Unlike ETF-only flow trackers that can conflate mutual-fund-to-ETF conversions with net inflows, ICI's combined weekly report captures net US household and institutional allocation across wrappers (strictly anchored on the weekly section to avoid mixing monthly rows).

## Market Impact

Sustained inflows into Domestic Equity and Taxable Bond funds underpin passive US market bids, whereas synchronized outflows warn of allocation exhaustion.

## References

- Investment Company Institute (ICI) Weekly Combined Estimated Long-Term Fund Flows

## Related Models & Terms

- **Model Specification**: [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_etf)
