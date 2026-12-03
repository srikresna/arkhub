---
title: "Crypto Derivatives (Funding, Basis, OI, Liquidations, CVD)"
description: "Perpetual futures leverage telemetry: annualized Funding Rate, Perp-Spot Basis, Open Interest USD, forced Liquidations, and Cumulative Volume Delta (CVD)."
sidebar:
  label: "crypto_deriv"
---

- **Glossary Key**: `crypto_deriv`
- **Domain**: `crypto_deriv`
- **Layer Stage**: `local`

## Definition

Perpetual futures leverage telemetry: annualized Funding Rate, Perp-Spot Basis, Open Interest USD, forced Liquidations, and Cumulative Volume Delta (CVD).

## Formula & Specification

```text
Funding_Ann = Funding_8h × 3 × 365 · Basis = (Perp − Spot) / Spot
```

## Analytical Foundation

Perpetual swaps anchor to spot via periodic funding transfers. Annualized funding above 30% alongside surging OI signals crowded leverage vulnerable to forced liquidation cascades.

## Market Impact

Elevated funding + rising OI raises flush risk; forced long liquidations paired with turning CVD often mark local exhaustion.

## References

- Ackerer, Hugonnier & Jermann (2024) — Perpetual Futures Pricing

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
