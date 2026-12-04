---
title: "PSY (2015) BSADF Explosiveness Monitor"
description: "Phillips–Shi–Yu (2015) econometric test detecting explosive price dynamics (bubbles or parabolic accelerations) in real time using finite-sample Monte Carlo critical values for both Pointwise 95% BSADF date-stamping and Family-Wise 95% GSADF significance."
sidebar:
  label: "bsadf_explosiveness"
---

- **Term Key**: `bsadf_explosiveness`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Phillips–Shi–Yu (2015) econometric test detecting explosive price dynamics (bubbles or parabolic accelerations) in real time using finite-sample Monte Carlo critical values for both Pointwise 95% BSADF date-stamping and Family-Wise 95% GSADF significance.

## Formula & Specification

$$
BSADF_{r2}(r0) = sup_{r1 \in  [0, r2 - r0]} ADF_{r1}^{r2} \quad \cdot \quad GSADF(r0) = sup_{r2 \in  [r0, 1]} BSADF_{r2}(r0)
$$

## Analytical Foundation

Unlike simple overbought oscillators, BSADF formally tests whether an asset's autoregressive root crosses into mildly explosive territory across all backward-expanding windows ending at each date. Finite-sample Monte Carlo critical values calibrate both date-stamping sensitivity and family-wise false-positive control.

## Market Impact

When gold BSADF crosses its explosive threshold alongside positive gold–equity correlation (≥ +0.30), the regime upgrades from CO_MOVING to EXPLOSIVE_PARADOX, warning of fragile momentum and sharp reversal risk.

## References

- Phillips, Shi & Yu (2015), Testing for Multiple Bubbles: Historical Episodes of Exuberance and Collapse in the S&P 500, International Economic Review 56(4)
- Bank for International Settlements (BIS) Bulletin No. 105 & Gold Safe-Haven Diagnostics (2025)

## Related Models & Terms

- **Model Specification**: [Structural Diagnostics (BSADF & BIS-105)](/quant/diagnostics-2025/)
- **Related Glossary Terms**: [`global_liquidity_cycle`](/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/glossary/inst_retail_divergence/) · [`market_seasonality`](/glossary/market_seasonality/) · [`fx_hedge_rebalancing`](/glossary/fx_hedge_rebalancing/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_matrix)
