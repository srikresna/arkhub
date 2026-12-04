---
title: "Commodity Options Risk-Neutral Skewness (RNSK) & Basis-Momentum (20D / 60D)"
description: "Cross-sectional and time-series commodity derivatives signals combining model-free Risk-Neutral Skewness (RNSK) extracted from out-of-the-money CME options curves (Bakshi, Kapadia & Madan, 2003) anchored to ATM Put-Call Parity forwards with 20-day and 60-day Futures Basis-Momentum (Boons & Prado, 2019), measuring trailing compound return differentials between liquid front and next-active futures contracts across gold, silver, copper, and platinum."
sidebar:
  label: "cme_rnsk_basis_momentum"
---

- **Term Key**: `cme_rnsk_basis_momentum`
- **Domain**: `futures_flow`
- **Layer Stage**: `local`

## Definition

Cross-sectional and time-series commodity derivatives signals combining model-free Risk-Neutral Skewness (RNSK) extracted from out-of-the-money CME options curves (Bakshi, Kapadia & Madan, 2003) anchored to ATM Put-Call Parity forwards with 20-day and 60-day Futures Basis-Momentum (Boons & Prado, 2019), measuring trailing compound return differentials between liquid front and next-active futures contracts across gold, silver, copper, and platinum.

## Formula & Specification

$$
RNSK = (e^{rT} W - 3 \mu  e^{rT} V + 2 \mu ^3) / (e^{rT} V - \mu ^2)^{3/2} \quad \cdot \quad F_{pcp} = K + e^{rT}(C - P) \quad \cdot \quad BM_{w} = (\Pi _{s=t-w+1}^{t} (1 + R_{1,s}) - \Pi _{s=t-w+1}^{t} (1 + R_{2,s})) \times  100 (w = 20, 60)
$$

## Analytical Foundation

Bakshi, Kapadia & Madan (2003) and Fernandez-Perez et al. (2018) show that negatively skewed risk-neutral commodity distributions command positive expected excess returns; anchoring to the ATM Put-Call Parity forward (F_pcp) and product-specific CME option expiry schedules keeps serial commodity options accurate. Boons & Prado (2019) demonstrate that 20D/60D liquid-contract Basis-Momentum (OI ≥ 500) captures futures curve slope imbalances and speculative clearing capacity across maturities without post-FND illiquid delivery distortion.

## Market Impact

Positive 20D/60D Basis-Momentum paired with tightening front-curve spreads signals physical scarcity and clearing-demand tailwinds for metals, while extreme negative RNSK reflects asymmetric crash hedging that historically precedes contrarian forward-return stabilization.

## References

- Bakshi, Kapadia & Madan (2003), Stock Return Characteristics, Skew Laws, and the Differential Pricing of Individual Equity Options, Review of Financial Studies 16(1)
- Fernandez-Perez, Frijns, Fuertes & Miffre (2018), The Skewness of Commodity Futures Returns, Journal of Banking & Finance 86
- Boons & Prado (2019), Basis-Momentum, Journal of Finance 74(1)

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & Calibration](/models/impact-matrix/)
- **Related Glossary Terms**: [`futures_flow`](/glossary/futures_flow/) · [`cvol_surface`](/glossary/cvol_surface/) · [`cme_options_walls`](/glossary/cme_options_walls/) · [`comex_registered_eligible`](/glossary/comex_registered_eligible/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cme)
