---
title: "Lustig–Roussanov–Verdelhan FX Risk Factors (DOL & HML_FX Carry)"
description: "Two-factor canonical decomposition of global FX returns: the Dollar factor (DOL, equal-weighted USD return across all 7 G8 majors) and the Carry factor (HML_FX, high-yielding minus low-yielding funding currencies), standardized as rolling 20-day Z-scores."
sidebar:
  label: "lustig_verdelhan_dol_carry"
---

- **Term Key**: `lustig_verdelhan_dol_carry`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Two-factor canonical decomposition of global FX returns: the Dollar factor (DOL, equal-weighted USD return across all 7 G8 majors) and the Carry factor (HML_FX, high-yielding minus low-yielding funding currencies), standardized as rolling 20-day Z-scores.

## Formula & Specification

$$
DOL = (1/7) \Sigma  r(USD,i) \quad \cdot \quad HML\_FX = mean(r\_High2) - mean(r\_Low2)
$$

## Analytical Foundation

Lustig, Roussanov & Verdelhan (2011, Review of Financial Studies) show that over 80% of cross-sectional currency return variation is explained by two systematic factors: the Dollar factor (DOL) and the Carry factor (HML_FX). Tracking both Z-scores separates broad USD regime shifts from pure risk-on carry rotation.

## Market Impact

Sharp negative HML_FX Z-scores alongside positive DOL Z-scores indicate active carry unwinds where funding currencies (JPY, CHF, USD) rally sharply against high-beta carry currencies (AUD, NZD, CAD).

## References

- Lustig, Roussanov & Verdelhan (2011), Common Risk Factors in Currency Markets, Review of Financial Studies 24(11)
- Menkhoff, Sarno, Schmeling & Schrimpf (2012), Carry Trades and Global Foreign Exchange Volatility, Journal of Finance 67(2)

## Related Models & Terms

- **Model Specification**: [G8 FX & Central Banks Desk (I-102)](/desks/g8-fx-central-banks/)
- **Related Glossary Terms**: [`meucci_pca_neff`](/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/glossary/nelson_siegel_fx_curve/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_global_fx)
