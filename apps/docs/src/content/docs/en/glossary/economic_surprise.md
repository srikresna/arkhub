---
title: "Economic Surprise Index (ESI) & Calibrated Sigma (σ)"
description: "US macro surprise momentum index aggregating standardized (actual − consensus)/σ releases across indicators with a 90-day exponential decay half-life."
sidebar:
  label: "economic_surprise"
---

- **Glossary Key**: `economic_surprise`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

US macro surprise momentum index aggregating standardized (actual − consensus)/σ releases across indicators with a 90-day exponential decay half-life.

## Formula & Specification

```text
z_i = (Actual_i − Consensus_i) / σ_5y(winsor 4×MAD) · ESI_t = Σ z_i·e^(−Δt/90d) / Σ e^(−Δt/90d)
```

## Analytical Foundation

Because asset prices already discount consensus forecasts, Chiara Scotti (2016, JME) showed standardized macro surprises drive 2Y yields, FX, and equities far more than raw levels. Winsorizing at 4×MAD prevents COVID-era outliers from distorting σ.

## Market Impact

Strong positive ESI (> +0.40σ) lifts 2Y yields, USD, and cyclicals; negative ESI (< −0.40σ) fuels dovish repricing and USD softness.

## References

- Scotti (2016, Journal of Monetary Economics — Surprise and Uncertainty Indexes)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
