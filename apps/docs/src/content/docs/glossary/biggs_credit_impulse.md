---
title: "Biggs–Mayer–Pick (2010) China Credit Impulse"
description: "Second derivative of China private-sector credit flow scaled by 4-quarter nominal GDP (% of GDP), isolating credit acceleration rather than static debt-to-GDP levels."
sidebar:
  label: "biggs_credit_impulse"
---

- **Term Key**: `biggs_credit_impulse`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Second derivative of China private-sector credit flow scaled by 4-quarter nominal GDP (% of GDP), isolating credit acceleration rather than static debt-to-GDP levels.

## Formula & Specification

$$
CI\_4Q,t = (C_t - C_{t-4})/Y_t - (C_{t-4} - C_{t-8})/Y_{t-4} \quad \cdot \quad Y_t = 100 \quad \cdot \quad C\_XDC,t / R\_770,t
$$

## Analytical Foundation

Biggs, Mayer & Pick (2010, DNB WP 248) demonstrated that real demand and industrial commodity cycles track the change in new credit flows (the second derivative of credit stock) rather than stock growth alone. Combining BIS WS_TC domestic-currency credit (XDC) with % GDP ratios (770) recovers exact nominal GDP Y_t without growth-wedge distortion.

## Market Impact

Inflections higher in China's Credit Impulse historically lead copper (HG1), AUDUSD, industrial commodities, and EM risk assets by 6–9 months.

## References

- Biggs, Mayer & Pick (2010), Credit and Economic Recovery, DNB Working Paper No. 248
- BIS Total Credit Statistics (WS_TC)

## Related Models & Terms

- **Model Specification**: [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_growth)
