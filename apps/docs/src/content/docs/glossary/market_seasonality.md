---
title: "Market Seasonality Engine (10Y / 15Y / ALL & YTD)"
description: "Cross-asset seasonality engine across all 14 macro assets built on ratio-stitched 1973–2026 history, reporting 10Y, 15Y, and full-history monthly/quarterly win rates, median returns, and Year-to-Date (YTD) paths against historical P25–P75 bands."
sidebar:
  label: "market_seasonality"
---

- **Term Key**: `market_seasonality`
- **Domain**: `quant`
- **Layer Stage**: `local`

## Definition

Cross-asset seasonality engine across all 14 macro assets built on ratio-stitched 1973–2026 history, reporting 10Y, 15Y, and full-history monthly/quarterly win rates, median returns, and Year-to-Date (YTD) paths against historical P25–P75 bands.

## Formula & Specification

$$
WinRate\_m = (1/N) \quad \cdot \quad \Sigma  I(r_{y,m} > 0) \quad \cdot \quad YTD\_Path(d) vs Median \& [P25, P75] across lookback windows
$$

## Analytical Foundation

Historical proxy-to-live transitions are ratio-stitched so splice dates never inject artificial return jumps. Using median returns alongside the P25–P75 interquartile envelope prevents single crisis outliers from distorting seasonal norms.

## Market Impact

Serves as timing and sizing context rather than a standalone trigger; alignment between active IMPACT macro direction and favorable seasonal windows strengthens swing conviction.

## References

- Bouman & Jacobsen (2002), The Halloween Indicator, American Economic Review
- Keloharju, Linnainmaa & Nyberg (2016), Return Seasonalities, Journal of Finance

## Related Models & Terms

- **Model Specification**: [Seasonality, GLI Cycle & Divergence](/quant/seasonality-gli-divergence/)
- **Related Glossary Terms**: [`meucci_pca_neff`](/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/glossary/nelson_siegel_fx_curve/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_seasonality)
