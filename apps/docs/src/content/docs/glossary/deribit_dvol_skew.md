---
title: "Deribit DVOL, 25-Delta Skew & Crypto Volatility Risk Premium (VRP)"
description: "Institutional crypto options-surface diagnostics sourced from Deribit Public v2 for BTC and ETH: the 30-day forward-looking implied volatility index (DVOL), 25-delta risk-reversal skew across 7D, 30D, and 90D maturities, volatility term-structure slopes (30D − 7D and 90D − 30D), options open-interest max pain, and the linear 30D Volatility/Variance Risk Premium (VRP) comparing DVOL (or 30D ATM IV) against 30-day calendar-365 spot realized volatility."
sidebar:
  label: "deribit_dvol_skew"
---

- **Term Key**: `deribit_dvol_skew`
- **Domain**: `crypto_deriv`
- **Layer Stage**: `local`

## Definition

Institutional crypto options-surface diagnostics sourced from Deribit Public v2 for BTC and ETH: the 30-day forward-looking implied volatility index (DVOL), 25-delta risk-reversal skew across 7D, 30D, and 90D maturities, volatility term-structure slopes (30D − 7D and 90D − 30D), options open-interest max pain, and the linear 30D Volatility/Variance Risk Premium (VRP) comparing DVOL (or 30D ATM IV) against 30-day calendar-365 spot realized volatility.

## Formula & Specification

$$
RR_{25\Delta }(T) = IV_{25C}(T) - IV_{25P}(T) \quad \cdot \quad VRP_{30d} = DVOL - RV_{30d} \quad \cdot \quad TermSlope_{30-7} = IV_{30d} - IV_{7d} \quad \cdot \quad TermSlope_{90-30} = IV_{90d} - IV_{30d}
$$

## Analytical Foundation

Because Deribit concentrates the majority of global institutional crypto options liquidity, its 25-delta risk reversal cleanly reflects directional convexity demand: deeply negative skew prices crash protection (puts bid over calls), whereas extreme positive skew signals upside call-gamma chasing (Alexander & Imeraj, 2023). The linear spread of DVOL minus 30-day calendar-365 realized volatility (in annualized volatility percentage points, falling back to 30D ATM IV if DVOL is unavailable) quantifies option-seller risk compensation and separates hedging panics from calm carry regimes.

## Market Impact

Steeply negative 7D/30D 25-delta skew paired with inverted front-end term structure (IV 7D > IV 30D, negative 30D − 7D slope) marks acute downside hedging stress and elevated liquidation risk; extreme positive call skew with compressed VRP signals overcrowded speculative call buying vulnerable to mean reversion.

## References

- Deribit Volatility Index (DVOL) & Public Options Surface Methodology
- Alexander & Imeraj (2023), The Bitcoin VIX and Its Variance Risk Premium, Journal of Alternative Investments 26(1)
- Carr & Wu (2009), Variance Risk Premia, Review of Financial Studies 22(3)

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & Calibration](/models/impact-matrix/)
- **Related Glossary Terms**: [`crypto_deriv`](/glossary/crypto_deriv/) · [`stablecoin_onchain_mvrv`](/glossary/stablecoin_onchain_mvrv/) · [`puell_hash_ribbons`](/glossary/puell_hash_ribbons/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_crypto)
