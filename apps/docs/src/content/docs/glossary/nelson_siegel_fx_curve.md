---
title: "FX Yield Curve Slope & Nelson–Siegel Factors (2s10s & Relative Level)"
description: "Cross-country G8 sovereign yield-curve representation combining relative short-end level (2Y) and curve slope (10Y − 2Y) to separate near-term policy pricing from medium-term macro growth cycles."
sidebar:
  label: "nelson_siegel_fx_curve"
---

- **Term Key**: `nelson_siegel_fx_curve`
- **Domain**: `quant`
- **Layer Stage**: `local`

## Definition

Cross-country G8 sovereign yield-curve representation combining relative short-end level (2Y) and curve slope (10Y − 2Y) to separate near-term policy pricing from medium-term macro growth cycles.

## Formula & Specification

$$
Slope\_2s10s = (Y\_10Y - Y\_2Y) \times  100 bp \quad \cdot \quad Diff\_2Y(B/Q) = (Y\_2Y,B - Y\_2Y,Q) \times  100 bp
$$

## Analytical Foundation

Chen & Tsang (2013) demonstrate that relative Nelson–Siegel yield-curve factors (level, slope, and curvature) between two sovereign curves forecast excess currency returns over 1-to-12-month horizons by jointly summarizing monetary policy paths and macro growth expectations.

## Market Impact

Widening 2Y yield differentials paired with relative curve flattening in the base currency signals hawkish policy divergence that typically supports directional FX trends.

## References

- Chen & Tsang (2013), What Does the Yield Curve Tell Us About Exchange Rate Predictability?, Review of Economics and Statistics 95(1)
- Nelson & Siegel (1987), Parsimonious Modeling of Yield Curves, Journal of Business 60(4)

## Related Models & Terms

- **Model Specification**: [G8 FX & Central Banks Desk (I-102)](/desks/g8-fx-central-banks/)
- **Related Glossary Terms**: [`meucci_pca_neff`](/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/glossary/rv_pair_matrix/) · [`lustig_verdelhan_dol_carry`](/glossary/lustig_verdelhan_dol_carry/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_global_fx)
