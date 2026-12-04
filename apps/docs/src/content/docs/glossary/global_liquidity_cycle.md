---
title: "Global Liquidity Cycle Gauge (GLI 0–100)"
description: "Composite 0–100 global liquidity cycle gauge combining G3 central bank balance-sheet momentum (40%), money-market repo and collateral plumbing (35%), and private credit impulse (25%) across four phases: Rebound, Calm, Speculation, and Turbulence."
sidebar:
  label: "global_liquidity_cycle"
---

- **Term Key**: `global_liquidity_cycle`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Composite 0–100 global liquidity cycle gauge combining G3 central bank balance-sheet momentum (40%), money-market repo and collateral plumbing (35%), and private credit impulse (25%) across four phases: Rebound, Calm, Speculation, and Turbulence.

## Formula & Specification

$$
GLI = 100 \quad \cdot \quad \Phi (0.40\cdot z\_CB + 0.35\cdot z\_Plumbing + 0.25\cdot z\_PrivateCredit) \quad \cdot \quad Phase = f(Level, \Delta 13w Momentum)
$$

## Analytical Foundation

Grounded in institutional global liquidity cycle analysis (Howell, CrossBorder Capital). Level alone is insufficient; 13-week momentum separates early recovery (Rebound), steady expansion (Calm), late-cycle froth (Speculation), and acute contraction (Turbulence).

## Market Impact

Rebound and Calm phases provide tailwinds for duration equities, crypto, and precious metals; Speculation favors tighter risk controls; Turbulence historically precedes credit widening and defensive positioning.

## References

- Howell (2020), Capital Wars: The Rise of Global Liquidity
- Bank for International Settlements (BIS) Global Liquidity Indicators

## Related Models & Terms

- **Model Specification**: [Seasonality, GLI Cycle & Divergence](/quant/seasonality-gli-divergence/)
- **Related Glossary Terms**: [`inst_retail_divergence`](/glossary/inst_retail_divergence/) · [`market_seasonality`](/glossary/market_seasonality/) · [`bsadf_explosiveness`](/glossary/bsadf_explosiveness/) · [`fx_hedge_rebalancing`](/glossary/fx_hedge_rebalancing/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_seasonality)
