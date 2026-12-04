---
title: "Deribit DVOL, 25-Delta Skew & Crypto Variance Risk Premium"
description: "Institutional crypto options-surface diagnostics sourced from Deribit Public v2 for BTC and ETH: the 30-day forward-looking implied volatility index (DVOL), 25-delta risk-reversal skew across 7D, 30D, and 90D maturities, volatility term structure (90D − 7D), options open-interest max pain, and the Variance Risk Premium (VRP) comparing implied volatility against realized spot volatility."
sidebar:
  label: "deribit_dvol_skew"
---

- **Term Key**: `deribit_dvol_skew`
- **Domain**: `crypto_deriv`
- **Layer Stage**: `local`

## Definition

Institutional crypto options-surface diagnostics sourced from Deribit Public v2 for BTC and ETH: the 30-day forward-looking implied volatility index (DVOL), 25-delta risk-reversal skew across 7D, 30D, and 90D maturities, volatility term structure (90D − 7D), options open-interest max pain, and the Variance Risk Premium (VRP) comparing implied volatility against realized spot volatility.

## Formula & Specification

$$
RR_{25\Delta }(T) = IV_{25C}(T) - IV_{25P}(T) \quad \cdot \quad VRP = DVOL^2 - RV_{30d}^2 \quad \cdot \quad TermSlope = IV_{90d} - IV_{7d}
$$

## Analytical Foundation

Because Deribit concentrates the majority of global institutional crypto options liquidity, its 25-delta risk reversal cleanly reflects directional convexity demand: deeply negative skew prices crash protection (puts bid over calls), whereas extreme positive skew signals upside call-gamma chasing (Alexander & Imeraj, 2023). Comparing DVOL to realized variance (VRP) quantifies option-seller risk compensation and separates hedging panics from calm carry regimes.

## Market Impact

Steeply negative 7D/30D 25-delta skew paired with inverted volatility term structure (7D > 90D) marks acute downside hedging stress and elevated liquidation risk; extreme positive call skew with compressed VRP signals overcrowded speculative call buying vulnerable to mean reversion.

## References

- Deribit Volatility Index (DVOL) & Public Options Surface Methodology
- Alexander & Imeraj (2023), The Bitcoin VIX and Its Variance Risk Premium, Journal of Alternative Investments 26(1)
- Carr & Wu (2009), Variance Risk Premia, Review of Financial Studies 22(3)

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & Calibration](/models/impact-matrix/)
- **Related Glossary Terms**: [`crypto_deriv`](/glossary/crypto_deriv/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_crypto)
