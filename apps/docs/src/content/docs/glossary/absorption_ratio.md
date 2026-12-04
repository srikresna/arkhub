---
title: "Kritzman Absorption Ratio & Turbulence Index"
description: "Cross-asset systemic fragility gauges across all 14 core instruments: the Absorption Ratio measures the share of total market variance absorbed by the top principal components (tight coupling), while the Turbulence Index measures cross-asset Mahalanobis distance from historical covariance norms."
sidebar:
  label: "absorption_ratio"
---

- **Term Key**: `absorption_ratio`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Cross-asset systemic fragility gauges across all 14 core instruments: the Absorption Ratio measures the share of total market variance absorbed by the top principal components (tight coupling), while the Turbulence Index measures cross-asset Mahalanobis distance from historical covariance norms.

## Formula & Specification

$$
AR = (\Sigma _{i=1..n} \sigma ^2_{E_i}) / (\Sigma _{j=1..N} \sigma ^2_{A\_j}) \quad \cdot \quad Turb_t = (r_t - \mu )^T \Sigma ^{-1} (r_t - \mu )
$$

## Analytical Foundation

Kritzman, Li, Page & Rigobon (2011) demonstrated that major drawdowns are frequently preceded by rising Absorption Ratios as markets become tightly coupled and shocks propagate rapidly across asset classes. The Turbulence Index complements this by capturing acute days of correlation breakdown and elevated cross-asset volatility.

## Market Impact

Spikes in standardized AR shift (> +1σ) or Turbulence above the 90th percentile warn that diversification benefits are vanishing and argue for reducing gross portfolio leverage.

## References

- Kritzman, Li, Page & Rigobon (2011), Principal Components as a Measure of Systemic Risk, Journal of Portfolio Management 37(4)
- Kritzman & Li (2010), Skulls, Financial Turbulence, and Risk Management, Financial Analysts Journal 66(5)

## Related Models & Terms

- **Model Specification**: [Cross-Asset Correlation & Systemic Risk](/quant/cross-asset-systemic/)
- **Related Glossary Terms**: [`global_liquidity_cycle`](/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/glossary/inst_retail_divergence/) · [`market_seasonality`](/glossary/market_seasonality/) · [`bsadf_explosiveness`](/glossary/bsadf_explosiveness/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_matrix)
