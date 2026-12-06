---
title: "Yale Shiller CAPE & Excess CAPE Yield (ECY)"
description: "Long-horizon US equity valuation and relative equity-risk-premium gauge from Robert Shiller's historical series (1871–present): the Cyclically Adjusted Price-to-Earnings ratio (CAPE, real price divided by 10-year average real earnings) and Excess CAPE Yield (ECY = 1/CAPE − 10-year real US Treasury yield)."
sidebar:
  label: "shiller_ecy"
---

- **Term Key**: `shiller_ecy`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Long-horizon US equity valuation and relative equity-risk-premium gauge from Robert Shiller's historical series (1871–present): the Cyclically Adjusted Price-to-Earnings ratio (CAPE, real price divided by 10-year average real earnings) and Excess CAPE Yield (ECY = 1/CAPE − 10-year real US Treasury yield).

## Formula & Specification

$$
CAPE_t = P^{real}_t / ((1/10) \Sigma _{k=0}^{9} E^{real}_{t-k}) \quad \cdot \quad ECY_t = (1 / CAPE_t) - r^{real}_{10Y,t}
$$

## Analytical Foundation

Campbell & Shiller (1998) and Shiller, Black & Jivraj (2020) show that while raw CAPE is a poor short-term timing tool, Excess CAPE Yield (ECY) comparing cyclically adjusted earnings yield against 10-year real bond yields robustly frames long-term excess returns of equities over Treasuries.

## Market Impact

ECY compressed below 1.5% signals a thin US equity valuation buffer against rising TIPS real yields, amplifying downside sensitivity of long-duration indices (NQ1/ES1) during inflation shocks or DFII10 spikes.

## References

- Campbell & Shiller (1998), Valuation Ratios and the Long-Run Stock Market Outlook, Journal of Portfolio Management 24(2)
- Shiller, Black & Jivraj (2020), Making Sense of Sky-High Stock Prices (Excess CAPE Yield), Yale Economics / Barclays

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
