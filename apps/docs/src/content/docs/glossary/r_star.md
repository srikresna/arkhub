---
title: "Neutral Real Rate (r* · NY Fed LW & HLW)"
description: "Estimated natural real short-term interest rate (r*) consistent with the US economy operating at full potential and stable 2% inflation, neither stimulating nor restraining activity."
sidebar:
  label: "r_star"
---

- **Term Key**: `r_star`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Estimated natural real short-term interest rate (r*) consistent with the US economy operating at full potential and stable 2% inflation, neither stimulating nor restraining activity.

## Formula & Specification

$$
Real Policy Gap = (DFF - CLEVE:EXPINF\_1Y) - NYFED:HLW\_RSTAR
$$

## Analytical Foundation

The NY Fed Laubach–Williams (LW) and COVID-adapted Holston–Laubach–Williams (HLW, 2023) Kalman-filter models estimate the unobservable neutral real rate. Comparing real short rates (DFF − EXPINF_1Y) against HLW r* measures objective monetary restrictiveness (45% weight in Pillar A).

## Market Impact

Policy gap (r − r*) > +0.5% signals restrictive policy cooling growth and supporting USD; gaps below −0.5% signal accommodative policy supporting risk assets.

## References

- Holston, Laubach & Williams (2017, JIE; 2023, NY Fed Staff Report No. 1063)
- Laubach & Williams (2003, Review of Economics and Statistics)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
