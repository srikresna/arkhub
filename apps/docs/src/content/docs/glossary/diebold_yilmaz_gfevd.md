---
title: "Diebold–Yilmaz 8-Hub GFEVD Spillover (TCI)"
description: "Directional shock-transmission network built on Generalized Forecast Error Variance Decomposition (GFEVD) across 8 macro hubs (ES1, DFII10, DXY, XAUUSD, CL1, HY_OAS, BTCUSD, VIX), quantifying the Total Connectedness Index (TCI) and separating Net Transmitters from Net Receivers."
sidebar:
  label: "diebold_yilmaz_gfevd"
---

- **Term Key**: `diebold_yilmaz_gfevd`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Directional shock-transmission network built on Generalized Forecast Error Variance Decomposition (GFEVD) across 8 macro hubs (ES1, DFII10, DXY, XAUUSD, CL1, HY_OAS, BTCUSD, VIX), quantifying the Total Connectedness Index (TCI) and separating Net Transmitters from Net Receivers.

## Formula & Specification

$$
\theta _{ij}^g(H) = [\sigma _{jj}^{-1} \Sigma _{h=0}^{H-1} (e_i^T A\_h \Sigma  e\_j)^2] / [\Sigma _{h=0}^{H-1} (e_i^T A\_h \Sigma  A\_h^T e_i)] \quad \cdot \quad TCI = (1/N) \Sigma _{i\neq j} \theta ̃_{ij}^g(H)
$$

## Analytical Foundation

Unlike symmetric correlations, the Diebold & Yilmaz (2012) vector autoregression and generalized variance decomposition framework is order-invariant and explicitly maps directional shock origin and propagation across markets.

## Market Impact

Pinpoints today's dominant shock transmitter (such as real yields DFII10 or high-yield spreads driving equities, gold, and crypto) and flags systemic contagion when TCI enters high-connectedness territory.

## References

- Diebold & Yilmaz (2012), Better to Give than to Receive: Predictive Directional Measurement of Volatility Spillovers, International Journal of Forecasting 28(1)
- Pesaran & Shin (1998), Generalized Impulse Response Analysis in Linear Multivariate Models, Economics Letters

## Related Models & Terms

- **Model Specification**: [Cross-Asset Correlation & Systemic Risk](/quant/cross-asset-systemic/)
- **Related Glossary Terms**: [`global_liquidity_cycle`](/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/glossary/inst_retail_divergence/) · [`market_seasonality`](/glossary/market_seasonality/) · [`bsadf_explosiveness`](/glossary/bsadf_explosiveness/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_matrix)
