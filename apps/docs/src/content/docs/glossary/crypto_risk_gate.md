---
title: "RQ-03 Crypto Risk Gate (Macro Veto & 40% Target-Vol Sizing)"
description: "PIT-calibrated RQ-03 risk guardrail for BTCUSD and ETHUSD that scales exposure to a 40% annualized volatility target using 20-day realized volatility (capped at 1.00×) and enforces a hard 0.00× long veto whenever systemic stress (Pillar F Z ≤ −0.50) or 13-week G3 global liquidity contraction (Δ13W < −$150B) is active."
sidebar:
  label: "crypto_risk_gate"
---

- **Term Key**: `crypto_risk_gate`
- **Domain**: `impact`
- **Layer Stage**: `main`

## Definition

PIT-calibrated RQ-03 risk guardrail for BTCUSD and ETHUSD that scales exposure to a 40% annualized volatility target using 20-day realized volatility (capped at 1.00×) and enforces a hard 0.00× long veto whenever systemic stress (Pillar F Z ≤ −0.50) or 13-week G3 global liquidity contraction (Δ13W < −$150B) is active.

## Formula & Specification

$$
Veto = (PillarF\_Z \le  -0.50) \lor  (G3_\Delta 13W < -\$150B) \quad \cdot \quad Scale = 0 if Veto else min(1.0, 40\% / \sigma _{20D,ann})
$$

## Analytical Foundation

RQ-03 historical ablation across BTCUSD and ETHUSD shows that severe crypto drawdowns cluster during tight financial conditions (Pillar F stress) and G3 central-bank balance-sheet contractions. Pairing a hard 0× macro veto with 40% target-volatility scaling (further capped at ≤ 0.25× under HEADWIND scores) materially reduces left-tail drawdowns relative to symmetric long/short rules.

## Market Impact

When the RQ-03 veto triggers, aggressive BTCUSD/ETHUSD long exposure is suspended (0×) until Pillar F Z recovers > −0.50 AND G3 Δ13W ≥ −$150B; outside veto periods, sizing tracks the 40% volatility-target scalar.

## References

- ΦARK WATCH RQ-03 Crypto Risk Guardrail & Volatility Targeting Audit
- Moreira & Muir (2017), Volatility-Managed Portfolios, Journal of Finance 72(4)

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`active_drivers_shapley`](/glossary/active_drivers_shapley/) · [`fast_daily_bias`](/glossary/fast_daily_bias/) · [`morning_digest`](/glossary/morning_digest/) · [`metals_defensive_overlay`](/glossary/metals_defensive_overlay/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=overview)
