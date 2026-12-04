---
title: "Commodity Options Risk-Neutral Skewness (RNSK) & Basis-Momentum"
description: "Cross-sectional and time-series commodity derivatives signals combining model-free Risk-Neutral Skewness (RNSK) extracted from out-of-the-money CME options curves (Bakshi, Kapadia & Madan, 2003) with Futures Basis-Momentum (Boons & Prado, 2019), measuring the difference in trailing momentum between front-month and second-nearby futures contracts across gold, silver, copper, and platinum."
sidebar:
  label: "cme_rnsk_basis_momentum"
---

- **Term Key**: `cme_rnsk_basis_momentum`
- **Domain**: `futures_flow`
- **Layer Stage**: `local`

## Definition

Cross-sectional and time-series commodity derivatives signals combining model-free Risk-Neutral Skewness (RNSK) extracted from out-of-the-money CME options curves (Bakshi, Kapadia & Madan, 2003) with Futures Basis-Momentum (Boons & Prado, 2019), measuring the difference in trailing momentum between front-month and second-nearby futures contracts across gold, silver, copper, and platinum.

## Formula & Specification

$$
RNSK = (e^{rT} W - 3 \mu  e^{rT} V + 2 \mu ^3) / (e^{rT} V - \mu ^2)^{3/2} \quad \cdot \quad BM_{t} = \Pi _{s=t-11}^{t} (1 + R_{1,s}) - \Pi _{s=t-11}^{t} (1 + R_{2,s})
$$

## Analytical Foundation

Bakshi, Kapadia & Madan (2003) and Fernandez-Perez et al. (2018) show that negatively skewed risk-neutral commodity distributions command positive expected excess returns due to investor skewness preference and asymmetric hedging demand. Boons & Prado (2019) demonstrate that Basis-Momentum captures futures curve slope imbalances and speculative clearing capacity across maturities independent of static roll yield.

## Market Impact

Positive Basis-Momentum paired with tightening front-curve spreads signals physical scarcity and clearing-demand tailwinds for metals, while extreme negative RNSK reflects asymmetric crash hedging that historically precedes contrarian forward-return stabilization.

## References

- Bakshi, Kapadia & Madan (2003), Stock Return Characteristics, Skew Laws, and the Differential Pricing of Individual Equity Options, Review of Financial Studies 16(1)
- Fernandez-Perez, Frijns, Fuertes & Miffre (2018), The Skewness of Commodity Futures Returns, Journal of Banking & Finance 86
- Boons & Prado (2019), Basis-Momentum, Journal of Finance 74(1)

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & Calibration](/models/impact-matrix/)
- **Related Glossary Terms**: [`futures_flow`](/glossary/futures_flow/) · [`cvol_surface`](/glossary/cvol_surface/) · [`cme_options_walls`](/glossary/cme_options_walls/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cme)
