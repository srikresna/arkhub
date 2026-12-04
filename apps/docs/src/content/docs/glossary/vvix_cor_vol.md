---
title: "CBOE VVIX Vol-of-Vol & Implied Correlation (COR1M / COR3M)"
description: "Institutional equity volatility-surface diagnostics combining the CBOE VVIX index (30-day implied volatility of VIX options measuring tail-hedge convexity demand) with CBOE 1-month and 3-month Implied Correlation indices (COR1M, COR3M) extracting option-implied pairwise correlation across S&P 500 constituents alongside RVX and VIX1D."
sidebar:
  label: "vvix_cor_vol"
---

- **Term Key**: `vvix_cor_vol`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Institutional equity volatility-surface diagnostics combining the CBOE VVIX index (30-day implied volatility of VIX options measuring tail-hedge convexity demand) with CBOE 1-month and 3-month Implied Correlation indices (COR1M, COR3M) extracting option-implied pairwise correlation across S&P 500 constituents alongside RVX and VIX1D.

## Formula & Specification

$$
VVIX / VIX \quad \cdot \quad COR_{1M} = (\sigma _{SPX}^2 - \Sigma  w_{i}^2 \sigma _{i}^2) / (\Sigma _{i\neq j} w_{i} w_{j} \sigma _{i} \sigma _{j}) \quad \cdot \quad \Delta COR = COR_{1M} - COR_{3M}
$$

## Analytical Foundation

VIX option pricing (VVIX) captures the risk premium on volatility-of-volatility (Park, 2015), causing VVIX spikes ahead of spot VIX to flag institutional tail-hedge accumulation. Comparing S&P 500 index variance against constituent weighted variances (Driessen, Maenhout & Vilkov, 2009) separates idiosyncratic dispersion regimes from systemic macro selloffs when COR1M inverts above COR3M.

## Market Impact

VVIX above 110 alongside rising COR1M and COR1M > COR3M inversion signals systemic macro de-risking across equities and credit where single-stock diversification compresses; depressed COR1M with contained VVIX favors selective cyclical rotation.

## References

- CBOE Global Markets (2023), VVIX & S&P 500 Implied Correlation Index Methodologies
- Driessen, Maenhout & Vilkov (2009), The Price of Correlation Risk: Evidence from Equity Options, Journal of Finance 64(3)
- Park (2015), Volatility-of-Volatility Risk, Review of Financial Studies 28(11)

## Related Models & Terms

- **Model Specification**: [Cross-Asset Correlation & Systemic Risk](/quant/cross-asset-systemic/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=risk_vol)
