---
title: "CTA Trend-Following Pivots (Multi-Horizon TSMOM)"
description: "Multi-horizon time-series momentum trend composite (20/50/100/200D) scaled by 60D EWMA volatility, paired with exact next-day pivot prices P*(τ) where systematic CTA models shift positioning (Flat, +1, +2, −1, −2)."
sidebar:
  label: "cta_trend_pivots"
---

- **Term Key**: `cta_trend_pivots`
- **Domain**: `derivatives`
- **Layer Stage**: `main`

## Definition

Multi-horizon time-series momentum trend composite (20/50/100/200D) scaled by 60D EWMA volatility, paired with exact next-day pivot prices P*(τ) where systematic CTA models shift positioning (Flat, +1, +2, −1, −2).

## Formula & Specification

$$
s_{h,t} = clip(ln(P_t/P_{t-h}) / (\sigma _{d,t}\sqrt{h}), -2, +2) \quad \cdot \quad S_t = \frac{1}{4}\Sigma  s_{h,t} \quad \cdot \quad f(P*(\tau )) = \tau 
$$

## Analytical Foundation

Following Moskowitz, Ooi & Pedersen (2012) and Baltas & Kosowski (2013/2020), vol-scaled multi-horizon trend t-stats avoid binary whipsaws. Holding EOD σ_{d,t} fixed makes S_{t+1}(P) monotonic so exact next-day CTA flip levels P*(τ) solve cleanly via bisection.

## Market Impact

Breaching CTA pivot thresholds (especially Flat τ=0 or ±1) frequently unleashes multi-session systematic flows that reinforce breakouts or accelerate trend reversals.

## References

- Moskowitz, Ooi & Pedersen (2012), Time Series Momentum, JFE
- Baltas & Kosowski (2013; 2020), Demystifying Time-Series Momentum Strategies

## Related Models & Terms

- **Model Specification**: [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)
- **Related Glossary Terms**: [`dealer_gex_zero_gamma`](/glossary/dealer_gex_zero_gamma/) · [`vol_control_deleveraging`](/glossary/vol_control_deleveraging/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cme)
