---
title: "CME FedWatch: FOMC Rate Probabilities"
description: "Market-implied probabilities (%) of FOMC cuts (Ease), holds (Hold), or hikes (Hike) at upcoming policy meetings."
sidebar:
  label: "fedwatch"
---

- **Term Key**: `fedwatch`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Market-implied probabilities (%) of FOMC cuts (Ease), holds (Hold), or hikes (Hike) at upcoming policy meetings.

## Formula & Specification

$$
Implied EFFR = 100 - Price(30-Day Fed Funds Futures) \quad \cdot \quad Binomial meeting tree
$$

## Analytical Foundation

Derived directly from CME 30-Day Fed Funds Futures prices backed by institutional balance sheets, updating instantaneously on every macro release.

## Market Impact

Rapid repricing toward Ease supports gold, crypto, and growth equities; repricing toward Hold/Hike strengthens USD and pressures duration.

## References

- CME Group FedWatch Tool Methodology

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_rates)
