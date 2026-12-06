---
title: "Pre-Release Nowcast Skew & Prediction Market Odds (Kalshi / Polymarket)"
description: "Pre-release expectation-asymmetry metric aligning live official nowcasts (Cleveland Fed Inflation Nowcasting, Atlanta Fed GDPNow, Philadelphia Fed SPF) and binary event-contract probabilities from regulated and decentralized prediction markets (Kalshi and Polymarket) against economist consensus, causally standardized into PIT nowcastSkewZ."
sidebar:
  label: "prediction_market_skew"
---

- **Term Key**: `prediction_market_skew`
- **Domain**: `intel`
- **Layer Stage**: `local`

## Definition

Pre-release expectation-asymmetry metric aligning live official nowcasts (Cleveland Fed Inflation Nowcasting, Atlanta Fed GDPNow, Philadelphia Fed SPF) and binary event-contract probabilities from regulated and decentralized prediction markets (Kalshi and Polymarket) against economist consensus, causally standardized into PIT nowcastSkewZ.

## Formula & Specification

$$
nowcastSkewZ = (EnsembleNowcast_t - Consensus_t) / \sigma _{PIT, \le t-1} \quad \cdot \quad Dispersion = Std(Sources_t)
$$

## Analytical Foundation

Real-money prediction markets (Wolfers & Zitzewitz, 2004; Snowberg, Wolfers & Zitzewitz, 2013) and high-frequency official nowcasts update faster than economist consensus polls locked days ahead of release. Within this terminal, nowcastSkewZ and cross-source dispersion are framed strictly as probabilistic tail-risk context rather than deterministic point forecasts.

## Market Impact

Deviations of |nowcastSkewZ| ≥ 1.0σ with low cross-source dispersion provide early warning of directional surprise risk ahead of CPI, PCE, GDP, or FOMC prints so risk budgets and position sizing can adjust beforehand.

## References

- Wolfers & Zitzewitz (2004), Prediction Markets, Journal of Economic Perspectives 18(2)
- Federal Reserve Bank of Cleveland Inflation Nowcasting & Federal Reserve Bank of Atlanta GDPNow

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`earnings_heavy_week`](/glossary/earnings_heavy_week/) · [`fed_communications`](/glossary/fed_communications/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=events_news)
