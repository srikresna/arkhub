---
title: "Pillar A: Monetary Policy & Curve Stance (20%)"
description: "Measures how restrictive real Fed policy is relative to the natural rate (r*), market-implied 2Y policy repricing shocks, and the 10Y−3M banking curve slope."
sidebar:
  label: "pillar_a"
---

- **Term Key**: `pillar_a`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Measures how restrictive real Fed policy is relative to the natural rate (r*), market-implied 2Y policy repricing shocks, and the 10Y−3M banking curve slope.

## Formula & Specification

$$
0.45\cdot -z((DFF - EXPINF\_1Y) - HLW\_RSTAR, 1260d) + 0.35\cdot -z(\Delta 60d(DGS2), 1260d) + 0.20\cdot z(T10Y3M, 1260d)
$$

## Analytical Foundation

Relying solely on 10Y−3M risks false Risk-On reads during pre-recession bull-steepening. Weighting 45% on the Holston–Laubach–Williams (2023) real policy gap (r − r*), 35% on 60-day 2Y repricing shocks following Engstrom & Sharpe (2019), and 20% on Estrella & Mishkin (1998) 10Y−3M slope captures both restrictiveness and forward repricing.

## Market Impact

Restrictive (r − r*) gaps and spiking 2Y yields pressure duration equities, gold, and crypto while supporting USD; dovish 2Y repricing unlocks risk-asset tailwinds.

## References

- Holston, Laubach & Williams (2017; 2023, NY Fed Staff Report No. 1063)
- Engstrom & Sharpe (2019, FAJ 75(4); 2022 FEDS Notes)
- Estrella & Mishkin (1998, Review of Economics and Statistics)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_b`](/glossary/pillar_b/) · [`pillar_c`](/glossary/pillar_c/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
