---
title: "SARON (Swiss Average Rate Overnight · SNB)"
description: "SIX-administered Swiss secured overnight repo rate serving as the Swiss National Bank's official operational policy anchor and the foundation for 1M/3M forward SARON pricing and USDCHF XCCY basis."
sidebar:
  label: "saron_switzerland"
---

- **Term Key**: `saron_switzerland`
- **Domain**: `macro`
- **Layer Stage**: `raw`

## Definition

SIX-administered Swiss secured overnight repo rate serving as the Swiss National Bank's official operational policy anchor and the foundation for 1M/3M forward SARON pricing and USDCHF XCCY basis.

## Formula & Specification

$$
Implied\_SNB\_Path\_bp = (Confed\_2Y_t - SARON\_ON_t) \times  100 bp
$$

## Analytical Foundation

The SNB steers CHF money-market rates near its policy rate through liquidity operations and tiered sight-deposit remuneration. Forward SARON tenors (distinct from backward-compounded series) isolate market expectations for upcoming SNB rate steps cleanly.

## Market Impact

Low or negative SARON yields establish CHF as a premier carry funding currency, yet global risk-off surges trigger rapid CHF safe-haven repatriation and heighten SNB FX intervention risk.

## References

- Swiss National Bank (SNB), Monetary Policy Implementation & Data Portal
- SIX Swiss Exchange, SARON Benchmark Methodology

## Related Models & Terms

- **Model Specification**: [G8 FX & Central Banks Desk (I-102)](/desks/g8-fx-central-banks/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_global_fx)
