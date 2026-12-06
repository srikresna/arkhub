---
title: "Crypto Derivatives (Funding, Basis, OI, Liquidations, CVD)"
description: "Perpetual futures leverage telemetry: annualized Funding Rate, Perp-Spot Basis, Open Interest USD, forced Liquidations, and Cumulative Volume Delta (CVD)."
sidebar:
  label: "crypto_deriv"
---

- **Term Key**: `crypto_deriv`
- **Domain**: `crypto_deriv`
- **Layer Stage**: `local`

## Definition

Perpetual futures leverage telemetry: annualized Funding Rate, Perp-Spot Basis, Open Interest USD, forced Liquidations, and Cumulative Volume Delta (CVD).

## Formula & Specification

$$
Funding\_Ann = Funding\_8h \times  3 \times  365 \quad \cdot \quad Basis = (Perp - Spot) / Spot
$$

## Analytical Foundation

Perpetual swaps anchor to spot via periodic funding transfers. Annualized funding above 30% alongside surging OI signals crowded leverage vulnerable to forced liquidation cascades.

## Market Impact

Elevated funding + rising OI raises flush risk; forced long liquidations paired with turning CVD often mark local exhaustion.

## References

- Ackerer, Hugonnier & Jermann (2024): Perpetual Futures Pricing

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`deribit_dvol_skew`](/glossary/deribit_dvol_skew/) · [`stablecoin_onchain_mvrv`](/glossary/stablecoin_onchain_mvrv/) · [`puell_hash_ribbons`](/glossary/puell_hash_ribbons/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_crypto)
