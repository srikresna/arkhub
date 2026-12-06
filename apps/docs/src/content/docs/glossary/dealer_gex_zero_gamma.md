---
title: "Dealer GEX & Zero-Gamma Flip (Black-76)"
description: "Estimated dealer dollar gamma exposure per 1% futures move using Black-76 on CME options open interest, together with the Zero-Gamma Flip level where dealer hedging transitions from volatility-dampening (Positive Gamma) to volatility-amplifying (Negative Gamma)."
sidebar:
  label: "dealer_gex_zero_gamma"
---

- **Term Key**: `dealer_gex_zero_gamma`
- **Domain**: `derivatives`
- **Layer Stage**: `main`

## Definition

Estimated dealer dollar gamma exposure per 1% futures move using Black-76 on CME options open interest, together with the Zero-Gamma Flip level where dealer hedging transitions from volatility-dampening (Positive Gamma) to volatility-amplifying (Negative Gamma).

## Formula & Specification

$$
GEX_i(F) = s_i \quad \cdot \quad \Gamma_{B76}(F,K_i,T_i,r,\sigma _i) \quad \cdot \quad OI_i \quad \cdot \quad M \quad \cdot \quad F^2 \quad \cdot \quad 0.01 \quad \cdot \quad NetGEX(F\_flip) = 0
$$

## Analytical Foundation

Because exchange OI is unsigned (not customer-tagged OPRA/ISEE dealer inventory), GEX applies the institutional proxy sign convention (s = +1 call, −1 put) with explicit caveats in commodities/FX. For inverse-quoted FX futures (6J/6C/6S), Black-76 GEX is computed in native CME space and mapped to spot (1/K) with inverted Call/Put wall labels.

## Market Impact

Above Zero-Gamma Flip (Positive Gamma), dealer re-hedging dampens intraday swings and pins price near OI walls; below it (Negative Gamma), directional moves tend to accelerate.

## References

- Black (1976), Journal of Financial Economics
- Barbon & Buraschi (2021), Gamma Fragility
- Ni, Pearson & Poteshman (2005; 2021), Journal of Financial Economics

## Related Models & Terms

- **Model Specification**: [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)
- **Related Glossary Terms**: [`cta_trend_pivots`](/glossary/cta_trend_pivots/) · [`vol_control_deleveraging`](/glossary/vol_control_deleveraging/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cme)
