---
title: "Cross-Asset Macro Fair-Value Residual Z (PIT Ridge + ECM Gate)"
description: "Strict point-in-time 504D rolling Ridge valuation residual Z-score against orthogonal macro drivers, guarded by an Error-Correction Model (ECM) half-life and OOS R² gate that flags structural regime decoupling."
sidebar:
  label: "macro_fair_value_z"
---

- **Term Key**: `macro_fair_value_z`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Strict point-in-time 504D rolling Ridge valuation residual Z-score against orthogonal macro drivers, guarded by an Error-Correction Model (ECM) half-life and OOS R² gate that flags structural regime decoupling.

## Formula & Specification

$$
e_t = y_t - (\hat{\beta}_0 + z_t^{\top}\hat{\beta}_{t-1}) \quad \cdot \quad Z\_FV = (e_t - \bar{e}_{126}) / s_{e,126} \quad \cdot \quad \Delta e = \alpha  + \gamma e_{t-1}
$$

## Analytical Foundation

Building on Clark & MacDonald (1998) BEER models and Engle & Granger (1987), predictors are standardized and Ridge-fitted strictly on [t−W, t−1] so e_t is pure out-of-sample. The ECM gate flags regime_decoupled whenever half-life > 60D, t_γ > −2.87 (MacKinnon 2010 N=1 constant-only OOS Dickey–Fuller 5% critical value at T=252), or OOS R² ≤ 0, avoiding false rich/cheap calls during structural breaks such as post-2022 central-bank gold demand.

## Market Impact

When cointegrated, |Z_FV| ≥ 2.0 highlights macro valuation dislocations prone to mean-reversion; when regime_decoupled fires, valuation Z should not be faded against structural trends.

## References

- Clark & MacDonald (1998), Exchange Rates and Economic Fundamentals (IMF WP 98/67)
- Hoerl & Kennard (1970), Ridge Regression, Technometrics
- Engle & Granger (1987), Co-Integration and Error Correction, Econometrica

## Related Models & Terms

- **Model Specification**: [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)
- **Related Glossary Terms**: [`meucci_pca_neff`](/glossary/meucci_pca_neff/) · [`rv_pair_matrix`](/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/glossary/nelson_siegel_fx_curve/) · [`lustig_verdelhan_dol_carry`](/glossary/lustig_verdelhan_dol_carry/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_global_fx)
