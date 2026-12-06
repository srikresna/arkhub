---
title: "FX ↔ Cross-Asset Correlation Regime Shift (20D vs 60D · Anti-Epps)"
description: "Cross-asset linkage anomaly detector tracking 10 G8 FX symbols against 11 non-FX assets (US equities, metals, energy, crypto, TLT) on aligned daily EOD log-returns to flag correlation breaks where |r_20D − r_60D| ≥ 0.35."
sidebar:
  label: "fx_cross_asset_regime_shift"
---

- **Term Key**: `fx_cross_asset_regime_shift`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Cross-asset linkage anomaly detector tracking 10 G8 FX symbols against 11 non-FX assets (US equities, metals, energy, crypto, TLT) on aligned daily EOD log-returns to flag correlation breaks where |r_20D − r_60D| ≥ 0.35.

## Formula & Specification

$$
\Delta r = r\_20D - r\_60D \quad \cdot \quad RegimeShift \iff  |\Delta r| \ge  0.35 (daily EOD log-returns)
$$

## Analytical Foundation

Computing cross-timezone correlations from intraday bars introduces severe Epps-effect downward bias (Epps, 1979) from non-synchronous Tokyo, London, and New York sessions. Using aligned daily EOD log-returns paired with a 15-day EWMA cleanly detects structural transmission shifts—such as USDJPY decoupling from NQ1 or gold breaking its inverse DXY link.

## Market Impact

A correlation break of |Δr| ≥ 0.35 warns that established macro confirmation or hedging links are shifting, requiring immediate re-verification of portfolio diversification assumptions.

## References

- Epps (1979), Comovements in Stock Prices in the Very Short Run, Journal of the American Statistical Association 74(366)
- Forbes & Rigobon (2002), No Contagion, Only Interdependence, Journal of Finance 57(5)

## Related Models & Terms

- **Model Specification**: [G8 FX & Central Banks Desk (I-102)](/desks/g8-fx-central-banks/)
- **Related Glossary Terms**: [`meucci_pca_neff`](/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/glossary/nelson_siegel_fx_curve/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_global_fx)
