---
title: "Vol-Control Mechanical Leverage & Deleveraging Trigger"
description: "Mechanical target-volatility fund leverage model (S&P Risk Control convention) scaling exposure by max(RV10, RV20, RV60), plus the exact closed-form 1-day shock |r*_{t+1}| that forces mechanical deleveraging."
sidebar:
  label: "vol_control_deleveraging"
---

- **Term Key**: `vol_control_deleveraging`
- **Domain**: `derivatives`
- **Layer Stage**: `main`

## Definition

Mechanical target-volatility fund leverage model (S&P Risk Control convention) scaling exposure by max(RV10, RV20, RV60), plus the exact closed-form 1-day shock |r*_{t+1}| that forces mechanical deleveraging.

## Formula & Specification

$$
L_t = min(L\_max, \sigma_{target} / max(RV10, RV20, RV60)) \quad \cdot \quad |r*_{t+1}| = \sqrt{\max(0, (10/A)\sigma_{trig}^2 - \Sigma _{i=0..8} r_{t-i}^2)}
$$

## Analytical Foundation

Institutional vol-control and risk-parity mandates take the conservative max of fast (10D/20D) and slow (60D) realized volatility, cutting exposure rapidly on shocks while re-levering slowly (Moreira & Muir, 2017). The closed-form trigger |r*_{t+1}| identifies the exact 1-day move that triggers forced supply.

## Market Impact

When leverage sits near L_max and |r*_{t+1}| compresses below 1.5%, a single sharp down-day can trigger follow-through mechanical selling across risk assets.

## References

- Moreira & Muir (2017), Volatility-Managed Portfolios, Journal of Finance 72(4)

## Related Models & Terms

- **Model Specification**: [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)
- **Related Glossary Terms**: [`dealer_gex_zero_gamma`](/glossary/dealer_gex_zero_gamma/) · [`cta_trend_pivots`](/glossary/cta_trend_pivots/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cme)
