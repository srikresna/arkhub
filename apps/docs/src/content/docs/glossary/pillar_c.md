---
title: "Pillar C: Underlying Inflation Persistence (15%)"
description: "Measures persistent underlying inflation deviation from the Fed's 2% mandate across Core PCE, NY Fed MCT, and Dallas Trimmed Mean PCE, paired with the Neville–Harvey CPI confirmation band."
sidebar:
  label: "pillar_c"
---

- **Term Key**: `pillar_c`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Measures persistent underlying inflation deviation from the Fed's 2% mandate across Core PCE, NY Fed MCT, and Dallas Trimmed Mean PCE, paired with the Neville–Harvey CPI confirmation band.

## Formula & Specification

$$
0.40\cdot -z(|CorePCE\_YoY - 2\%|, 60m) + 0.35\cdot -z(|NYFED:MCT - 2\%|, 60m) + 0.25\cdot -z(|DallasTrim - 2\%|, 60m)
$$

## Analytical Foundation

Headline CPI is distorted by energy/food volatility. Combining Core PCE (40%, official FOMC target), NY Fed Multivariate Core Trend (Almuzara et al., 2023, 35%, Bayesian dynamic factor filter), and Dallas Fed Trimmed Mean PCE (25%, tail-trimmed predictor) isolates true persistence. Absolute deviation |π − 2%| penalizes both overheating and deflation, while CPI 3m-ann flags Neville–Harvey (2021) inflation surges.

## Market Impact

Persistent inflation drifting above 2% forces hawkish tightening and hurts stocks/bonds simultaneously (favoring commodities and trend); steady convergence to 2% supports Goldilocks.

## References

- Almuzara, Audoly & Melcangi (2023, NY Fed Multivariate Core Trend)
- Neville, Draaisma, Funnell, Harvey & Van Hemert (2021, Man AHL / JPM 47(8))
- Dolmas & Koenig (Federal Reserve Bank of Dallas Trimmed Mean PCE)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
