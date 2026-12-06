---
title: "Meucci (2009) Correlation PCA & Effective Number of Bets (N_eff)"
description: "True independent bet count (Shannon & Herfindahl N_eff) across an active book via Correlation-matrix PCA with vol-scaled weights, revealing hidden single-factor crowding across nominally distinct positions."
sidebar:
  label: "meucci_pca_neff"
---

- **Term Key**: `meucci_pca_neff`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

True independent bet count (Shannon & Herfindahl N_eff) across an active book via Correlation-matrix PCA with vol-scaled weights, revealing hidden single-factor crowding across nominally distinct positions.

## Formula & Specification

$$
R = D^{-1}\Sigma D^{-1} = E\Lambda E^{\top} \quad \cdot \quad w\_vol = Dw \quad \cdot \quad v_k = (E^{\top}w\_vol)_k^2 \lambda _k \quad \cdot \quad p_k = v_k/\Sigma v \quad \cdot \quad N\_eff = exp(-\Sigma  p_k ln p_k)
$$

## Analytical Foundation

Meucci (2009) showed that nominal weight diversification misstates true risk when cross-asset correlations cluster. Running PCA on the correlation matrix R with vol-weighted exposure w_vol = Dw preserves exact portfolio variance while preventing high-vol assets (like BTC) from mechanically dominating PC1, regularized with Ledoit-Wolf shrinkage when W < 3N.

## Market Impact

When N_eff falls below max(1.5, 0.45·N) or PC1 absorbs ≥65% of variance, the book effectively holds one macro bet and faces synchronized drawdown risk.

## References

- Meucci (2009), Managing Diversification, Risk
- Ledoit & Wolf (2004), Journal of Multivariate Analysis

## Related Models & Terms

- **Model Specification**: [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)
- **Related Glossary Terms**: [`macro_fair_value_z`](/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/glossary/nelson_siegel_fx_curve/) · [`lustig_verdelhan_dol_carry`](/glossary/lustig_verdelhan_dol_carry/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_matrix)
