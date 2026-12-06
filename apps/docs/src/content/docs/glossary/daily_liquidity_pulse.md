---
title: "Layer 1B: Daily Liquidity Plumbing & Conditional Cash-Drain"
description: "Daily short-term funding thermometer (SOFR−IORB level + Δ1d/Δ5d, SOFR P99−P1 dispersion, TGCR−BGCR, Fed SRF take-up, OFR DVP bilateral repo, PDFTR-USTET settlement fails, MOVE, and EUR/USD xccy basis) classifying reserves into ABUNDANT / WATCH / TIGHTENING / ACUTE_SCARCITY, paired with a conditional 5-business-day Treasury auction cash-settlement monitor."
sidebar:
  label: "daily_liquidity_pulse"
---

- **Term Key**: `daily_liquidity_pulse`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Daily short-term funding thermometer (SOFR−IORB level + Δ1d/Δ5d, SOFR P99−P1 dispersion, TGCR−BGCR, Fed SRF take-up, OFR DVP bilateral repo, PDFTR-USTET settlement fails, MOVE, and EUR/USD xccy basis) classifying reserves into ABUNDANT / WATCH / TIGHTENING / ACUTE_SCARCITY, paired with a conditional 5-business-day Treasury auction cash-settlement monitor.

## Formula & Specification

$$
Cash\_Drain\_Flag = (ON\_RRP < \$150B) \land  Funding\_Tight \land  (Settle\_5BD \ge  \$50B \lor  Net\_Issuance\_5D \ge  \$25B)
$$

## Analytical Foundation

Under the Fed's ample-reserves regime (Lopez-Salido & Vissing-Jorgensen, 2023), Treasury settlements do not drain bank reserves while large ON RRP balances absorb issuance. Therefore the 5-business-day settlement calendar raises a cash-drain alert strictly conditionally when ON RRP is depleted and repo funding prices tighten.

## Market Impact

TIGHTENING or ACUTE_SCARCITY with active cash-drain tightens dollar funding, elevating pullback risk in crypto and equities while bidding USD cash.

## References

- Lopez-Salido & Vissing-Jorgensen (2023), 'Reserve Demand, Interest Rate Control, and Quantitative Tightening'
- NY Fed Primary Dealer Statistics (PDFTR-USTET) & Reference Rates
- US Treasury Fiscal Data Auctions & Daily Treasury Statement

## Related Models & Terms

- **Model Specification**: [Layers 1B & 2B: Daily Pulse & Shapley R²](/models/daily-pulse-shapley/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_plumbing)
