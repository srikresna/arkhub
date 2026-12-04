---
title: "Federal Reserve FCI-G (Financial Conditions Impulse on Growth)"
description: "Official Federal Reserve Board index translating changes across 7 financial variables directly into expected percentage-point headwinds (+) or tailwinds (−) to US real GDP growth over the next year."
sidebar:
  label: "fed_fcig"
---

- **Term Key**: `fed_fcig`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Official Federal Reserve Board index translating changes across 7 financial variables directly into expected percentage-point headwinds (+) or tailwinds (−) to US real GDP growth over the next year.

## Formula & Specification

$$
FCI-G > 0 = Financial Conditions Drag GDP (Headwind, pp) \quad \cdot \quad FCI-G < 0 = Boost GDP (Tailwind, pp)
$$

## Analytical Foundation

Built by Ajello et al. (2023, Federal Reserve FEDS Notes) using dynamic FRB/US macro-model multipliers across 7 asset prices (FFR, 10Y UST, 30Y Mortgage, BBB yields, Equities, House Prices, Dollar), yielding explicit GDP-growth impulse units.

## Market Impact

Positive FCI-G readings represent measurable GDP growth drags; negative readings indicate financial conditions actively boosting growth.

## References

- Ajello, Cavallo, Favara, Peterman, Schindler & Sinha (2023, Federal Reserve FEDS Notes: A New Index to Measure U.S. Financial Conditions)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
