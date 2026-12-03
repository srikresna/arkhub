---
title: "Layer 1B — Daily Liquidity Plumbing & Conditional Cash-Drain"
description: "Daily short-term funding thermometer (SOFR−IORB level + Δ1d/Δ5d, SOFR P99−P1 dispersion, TGCR−BGCR, Fed SRF take-up, OFR DVP bilateral repo, PDFTR-USTET settlement fails, MOVE, and EUR/USD xccy basis) classifying reserves into ABUNDANT / WATCH / TIGHTENING / ACUTE_SCARCITY, paired with a conditional 5-business-day Treasury auction cash-settlement monitor."
sidebar:
  label: "daily_liquidity_pulse"
---

- **Glossary Key**: `daily_liquidity_pulse`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Daily short-term funding thermometer (SOFR−IORB level + Δ1d/Δ5d, SOFR P99−P1 dispersion, TGCR−BGCR, Fed SRF take-up, OFR DVP bilateral repo, PDFTR-USTET settlement fails, MOVE, and EUR/USD xccy basis) classifying reserves into ABUNDANT / WATCH / TIGHTENING / ACUTE_SCARCITY, paired with a conditional 5-business-day Treasury auction cash-settlement monitor.

## Formula & Specification

```text
Cash_Drain_Flag = (ON_RRP < $150B) ∧ Funding_Tight ∧ (Settle_5BD ≥ $50B ∨ Net_Issuance_5D ≥ $25B)
```

## Analytical Foundation

Under the Fed's ample-reserves regime (Lopez-Salido & Vissing-Jorgensen, 2023), Treasury settlements do not drain bank reserves while large ON RRP balances absorb issuance. Therefore the 5-business-day settlement calendar raises a cash-drain alert strictly conditionally when ON RRP is depleted and repo funding prices tighten.

## Market Impact

TIGHTENING or ACUTE_SCARCITY with active cash-drain tightens dollar funding, elevating pullback risk in crypto and equities while bidding USD cash.

## References

- Lopez-Salido & Vissing-Jorgensen (2023), 'Reserve Demand, Interest Rate Control, and Quantitative Tightening'
- NY Fed Primary Dealer Statistics (PDFTR-USTET) & Reference Rates
- US Treasury Fiscal Data Auctions & Daily Treasury Statement

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
