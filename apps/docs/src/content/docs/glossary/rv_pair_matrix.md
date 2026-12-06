---
title: "10-Pair Beta/Vol-Neutral Relative Value (RV) Matrix"
description: "Cross-asset 10-pair relative value matrix (XAU/XAG, XAU/HG, ES/NQ, SPY/IWM, ETH/BTC, CL/BZ, EUR/GBP, AUD/JPY, 2s10s, 5s30s) combining 252D Z-scores, 60D AR(1) Ornstein-Uhlenbeck half-life, 20D momentum, carry, and Dalio quadrant affinity."
sidebar:
  label: "rv_pair_matrix"
---

- **Term Key**: `rv_pair_matrix`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Cross-asset 10-pair relative value matrix (XAU/XAG, XAU/HG, ES/NQ, SPY/IWM, ETH/BTC, CL/BZ, EUR/GBP, AUD/JPY, 2s10s, 5s30s) combining 252D Z-scores, 60D AR(1) Ornstein-Uhlenbeck half-life, 20D momentum, carry, and Dalio quadrant affinity.

## Formula & Specification

$$
Spread_t = ln(A_t/B_t) \quad \cdot \quad Z\_252 = (S_t - \mu_{252})/\sigma_{252} \quad \cdot \quad HL = -ln(2)/ln(\hat{\phi}_{AR1})
$$

## Analytical Foundation

Relative value spreads isolate structural macro rotations (such as cyclical XAU/HG or breadth SPY/IWM) from broad market beta. Measuring AR(1) OU half-life distinguishes fast mean-reverting dislocations from regime-driven trend spreads.

## Market Impact

Pairs combining |Z| ≥ 2.0, short mean-reversion half-life (<20D), and Dalio quadrant alignment offer higher-precision relative-value trades with muted directional market beta.

## References

- Avellaneda & Lee (2010), Statistical Arbitrage in the US Equities Market, Quantitative Finance

## Related Models & Terms

- **Model Specification**: [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)
- **Related Glossary Terms**: [`meucci_pca_neff`](/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/glossary/macro_fair_value_z/) · [`nelson_siegel_fx_curve`](/glossary/nelson_siegel_fx_curve/) · [`lustig_verdelhan_dol_carry`](/glossary/lustig_verdelhan_dol_carry/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cme)
