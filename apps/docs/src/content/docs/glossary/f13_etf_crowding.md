---
title: "SEC Form 13F ETF Institutional Crowding & Put/Call Value Ratio"
description: "Tracks institutional Put-to-Call dollar value ratios, aggregate institutional ownership percentages, and holder counts across major equity, rates, credit, and commodity ETFs from quarterly SEC Form 13F filings."
sidebar:
  label: "f13_etf_crowding"
---

- **Term Key**: `f13_etf_crowding`
- **Domain**: `etf_flows`
- **Layer Stage**: `local`

## Definition

Tracks institutional Put-to-Call dollar value ratios, aggregate institutional ownership percentages, and holder counts across major equity, rates, credit, and commodity ETFs from quarterly SEC Form 13F filings.

## Formula & Specification

$$
PCR\_13F = Total\_Put\_Value\_USD / Total\_Call\_Value\_USD \quad \cdot \quad Inst\_Own_\% = Inst\_Shares / Shares\_Outstanding \times  100\%
$$

## Analytical Foundation

Institutional investment managers overseeing above $100M must report long equity, ETF, and listed Call/Put positions quarterly on SEC Form 13F. Extreme Put/Call dollar ratios highlight crowded institutional hedging, whereas depressed ratios signal unhedged directional consensus.

## Market Impact

Extreme Put crowding on SPY/QQQ/HYG flags heavy existing downside hedging; rising institutional ownership across GLD and IBIT confirms structural medium-term adoption.

## References

- US Securities and Exchange Commission (SEC) Form 13F Institutional Investment Manager Holdings

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`etf_flows`](/glossary/etf_flows/) · [`etf_issuers_legend`](/glossary/etf_issuers_legend/) · [`sovereign_physical_flows`](/glossary/sovereign_physical_flows/) · [`ofac_shadow_fleet`](/glossary/ofac_shadow_fleet/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_etf)
