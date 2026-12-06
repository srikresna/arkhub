---
title: "Mega-Cap Earnings Heavy-Week Radar (SPX / NDX Weight)"
description: "Tracks the aggregate capitalization weight percentage of S&P 500 and Nasdaq 100 heavyweights reporting quarterly earnings in each calendar week."
sidebar:
  label: "earnings_heavy_week"
---

- **Term Key**: `earnings_heavy_week`
- **Domain**: `intel`
- **Layer Stage**: `local`

## Definition

Tracks the aggregate capitalization weight percentage of S&P 500 and Nasdaq 100 heavyweights reporting quarterly earnings in each calendar week.

## Formula & Specification

$$
Share\_Week = \Sigma  Weight_i (heavyweight constituents reporting Mon-Sun) \quad \cdot \quad Heavy \ge  15.0 pp
$$

## Analytical Foundation

The top 10 stocks represent ~39% of SPX and ~54% of NDX. Weeks where ≥15 pp of index weight reports create concentrated scheduled event-gap volatility independent of macro releases.

## Market Impact

During HEAVY weeks (≥ 15 pp), manage leverage carefully on ES1/NQ1 around US close due to post-market mega-cap gap risk.

## References

- S&P 500 & Nasdaq-100 Constituent Weighting Methodology

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`fed_communications`](/glossary/fed_communications/) · [`prediction_market_skew`](/glossary/prediction_market_skew/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=events_news)
