---
title: "Morning Digest: What Changed Today?"
description: "Single-screen morning briefing synthesizing three actionable blocks: (1) material macro and market changes since the prior close (Jarociński–Karadi policy shocks, SOFR−IORB funding spreads, daily liquidity status, Excess Bond Premium, Dalio quadrant, and top movers), (2) assets where the 20D swing score and 1–5D fast daily bias align in the same direction versus diverge, and (3) today's economic release schedule in WIB plus upcoming 5-business-day US Treasury auction settlements."
sidebar:
  label: "morning_digest"
---

- **Term Key**: `morning_digest`
- **Domain**: `impact`
- **Layer Stage**: `main`

## Definition

Single-screen morning briefing synthesizing three actionable blocks: (1) material macro and market changes since the prior close (Jarociński–Karadi policy shocks, SOFR−IORB funding spreads, daily liquidity status, Excess Bond Premium, Dalio quadrant, and top movers), (2) assets where the 20D swing score and 1–5D fast daily bias align in the same direction versus diverge, and (3) today's economic release schedule in WIB plus upcoming 5-business-day US Treasury auction settlements.

## Formula & Specification

$$
Aligned = (|Score\_20D| \ge  15 \land  |Fast\_1\_5D| \ge  15 \land  sign(20D) == sign(1-5D)) \quad \cdot \quad Ranked by |Score\_20D| + |Fast\_1\_5D|
$$

## Analytical Foundation

Institutional macro desks start each session by scanning marginal changes since the prior close before auditing static levels. Combining Layer 1B daily shocks with multi-horizon alignment (structural 20D vs tactical 1–5D) and scheduled event/Treasury settlement catalysts concentrates attention on instruments backed by both macro fundamentals and short-horizon momentum.

## Market Impact

Aligned 20D + 1–5D assets warrant highest monitoring priority; divergent assets signal counter-trend pullbacks or consolidation; scheduled WIB releases and large Treasury settlements flag volatility and liquidity-drain windows.

## References

- Jarociński & Karadi (2020), AEJ: Macroeconomics 12(2)
- Lopez-Salido & Vissing-Jorgensen (2023), Federal Reserve Board: Reserve Demand & TGA
- Gilchrist & Zakrajšek (2012), AER: Excess Bond Premium (EBP)

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`active_drivers_shapley`](/glossary/active_drivers_shapley/) · [`fast_daily_bias`](/glossary/fast_daily_bias/) · [`crypto_risk_gate`](/glossary/crypto_risk_gate/) · [`metals_defensive_overlay`](/glossary/metals_defensive_overlay/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=overview)
