---
title: "Historical Regime Analogues (Mahalanobis, Cosine & RBP)"
description: "Historical macro regime matcher across the 1973–2026 Point-in-Time archive measuring similarity to today's 6-Pillar state via Mahalanobis Distance, Cosine Similarity, and Relevance-Based Prediction (RBP), complete with empirical forward return fans."
sidebar:
  label: "regime_analogues"
---

- **Term Key**: `regime_analogues`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Historical macro regime matcher across the 1973–2026 Point-in-Time archive measuring similarity to today's 6-Pillar state via Mahalanobis Distance, Cosine Similarity, and Relevance-Based Prediction (RBP), complete with empirical forward return fans.

## Formula & Specification

$$
d\_M(x, y) = \sqrt{(x-y}^T \Sigma ^{-1} (x-y)) \quad \cdot \quad cos(x,y) = (x\cdot y)/(\|x\|\|y\|) \quad \cdot \quad r\_ij = sim(x_i, x\_j) + info(x_i)
$$

## Analytical Foundation

Mahalanobis distance accounts for cross-pillar covariance so correlated pillars are not double-counted; Cosine similarity captures directional alignment; and Relevance-Based Prediction (Czasonis, Kritzman & Turkington, 2022) blends similarity and informativeness into a disciplined non-parametric forecast distribution.

## Market Impact

Surfaces empirical P10–P90 forward 20D/60D asset return distributions from the closest historical episodes (such as 1994, 2000, 2018, or 2022) to calibrate risk and reward expectations realistically.

## References

- Czasonis, Kritzman & Turkington (2022), Relevance-Based Prediction: A Transparent and Adaptive Alternative to Machine Learning, Journal of Financial Data Science
- Mahalanobis (1936), On the Generalized Distance in Statistics

## Related Models & Terms

- **Model Specification**: [Historical Regime Archive & Analogues](/quant/analogues-pit/)
- **Related Glossary Terms**: [`global_liquidity_cycle`](/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/glossary/inst_retail_divergence/) · [`market_seasonality`](/glossary/market_seasonality/) · [`bsadf_explosiveness`](/glossary/bsadf_explosiveness/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_analogues)
