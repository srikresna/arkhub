---
title: "Lead–Lag Cross-Correlation (±20D · Bartlett & Bonferroni)"
description: "Cross-correlation scan between two macro series or assets across −20 to +20 business-day lags, safeguarded by Bartlett Standard Error bands and Bonferroni multiple-testing thresholds to filter spurious lead-lag illusions."
sidebar:
  label: "lead_lag_correlation"
---

- **Term Key**: `lead_lag_correlation`
- **Domain**: `quant`
- **Layer Stage**: `local`

## Definition

Cross-correlation scan between two macro series or assets across −20 to +20 business-day lags, safeguarded by Bartlett Standard Error bands and Bonferroni multiple-testing thresholds to filter spurious lead-lag illusions.

## Formula & Specification

$$
\rho (k) = Corr(\Delta X_t, \Delta Y_{t+k}) for k \in  [-20, +20] \quad \cdot \quad SE\_Bartlett \approx  1/\sqrt{N} \quad \cdot \quad Threshold\_Bonf = z_{1 - \alpha /(2\cdot 41)} / \sqrt{N}
$$

## Analytical Foundation

Scanning 41 lags without multiple-testing control almost always produces a spurious peak. Enforcing Bartlett standard errors and Bonferroni significance thresholds on aligned business-day grids isolates genuine lead-lag transmission from noise.

## Market Impact

Provides an objective test of whether yields, liquidity, or dollar shifts genuinely lead a target asset before relying on them for swing timing.

## References

- Bartlett (1946), On the Theoretical Specification and Sampling Properties of Autocorrelated Time-Series
- Box, Jenkins, Reinsel & Ljung (2015), Time Series Analysis: Forecasting and Control

## Related Models & Terms

- **Model Specification**: [Cross-Asset Correlation & Systemic Risk](/quant/cross-asset-systemic/)
- **Related Glossary Terms**: [`global_liquidity_cycle`](/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/glossary/inst_retail_divergence/) · [`market_seasonality`](/glossary/market_seasonality/) · [`bsadf_explosiveness`](/glossary/bsadf_explosiveness/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_matrix)
