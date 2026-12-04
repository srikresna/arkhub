---
title: "Event-Study CAR Fan (t−5 → t+10 · Causal PIT)"
description: "Event-study Cumulative Abnormal Return (CAR) distribution from 5 business days before through 10 business days after major macro releases (CPI, NFP, PCE, FOMC, Treasury Auctions), built with strictly causal expanding PIT surprise Z-scores and US business-day alignment."
sidebar:
  label: "event_study_car_fan"
---

- **Term Key**: `event_study_car_fan`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Event-study Cumulative Abnormal Return (CAR) distribution from 5 business days before through 10 business days after major macro releases (CPI, NFP, PCE, FOMC, Treasury Auctions), built with strictly causal expanding PIT surprise Z-scores and US business-day alignment.

## Formula & Specification

$$
CAR_i(t) = \Pi _{s=t0}^{t} (1 + r_{i,s}) - 1 \quad \cdot \quad z\_surprise(t) = (Actual_t - Consensus_t) / \sigma _{expanding, \le  t-1}
$$

## Analytical Foundation

Every macro surprise is standardized strictly using trailing historical volatility available prior to each release (zero look-ahead bias). Dates align onto US business days so Friday releases like NFP map t+1 cleanly to Monday rather than weekend rows. Treasury auction polarity is handled distinctly from inflation/labor prints, and P25–P75 bands require sufficient bucket sample size.

## Market Impact

Maps pre-release drift (t−5..t0) and post-surprise follow-through or mean-reversion (t+1..t+10) across Above, Inline, and Below surprise buckets before structuring swing positions around scheduled macro catalysts.

## References

- MacKinlay (1997), Event Studies in Economics and Finance, Journal of Economic Literature 35(1)
- Gürkaynak, Sack & Swanson (2005), Do Actions Speak Louder Than Words? The Response of Asset Prices to Monetary Policy Actions and Statements, IJCB

## Related Models & Terms

- **Model Specification**: [Event-Study CAR, Walk-Forward & Stress Lab](/quant/events-audit-stress/)
- **Related Glossary Terms**: [`global_liquidity_cycle`](/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/glossary/inst_retail_divergence/) · [`market_seasonality`](/glossary/market_seasonality/) · [`bsadf_explosiveness`](/glossary/bsadf_explosiveness/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_events_audit)
