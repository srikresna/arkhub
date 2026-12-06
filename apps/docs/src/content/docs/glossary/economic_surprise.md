---
title: "Economic Surprise Index (ESI) & Calibrated Sigma (σ)"
description: "US macro surprise momentum index aggregating standardized (actual − consensus)/σ releases across indicators with a 90-day exponential decay half-life."
sidebar:
  label: "economic_surprise"
---

- **Term Key**: `economic_surprise`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

US macro surprise momentum index aggregating standardized (actual − consensus)/σ releases across indicators with a 90-day exponential decay half-life.

## Formula & Specification

$$
z_i = (Actual_i - Consensus_i) / \sigma_{5y}(winsor 4\times MAD) \quad \cdot \quad ESI_t = \Sigma  z_i\cdot e^(-\Delta t/90d) / \Sigma  e^(-\Delta t/90d)
$$

## Analytical Foundation

Because asset prices already discount consensus forecasts, Chiara Scotti (2016, JME) showed standardized macro surprises drive 2Y yields, FX, and equities far more than raw levels. Winsorizing at 4×MAD prevents COVID-era outliers from distorting σ.

## Market Impact

Strong positive ESI (> +0.40σ) lifts 2Y yields, USD, and cyclicals; negative ESI (< −0.40σ) fuels dovish repricing and USD softness.

## References

- Scotti (2016, Journal of Monetary Economics: Surprise and Uncertainty Indexes)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
