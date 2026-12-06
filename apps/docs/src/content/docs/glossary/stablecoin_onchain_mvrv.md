---
title: "Stablecoin Liquidity (Fiat Dry Powder vs Synthetic USDe) & On-Chain MVRV"
description: "Crypto on-chain liquidity and valuation telemetry strictly separating fiat-backed dry powder (USDT + USDC) from synthetic delta-neutral yield stablecoins (USDe), combined with peg deviation in basis points, 365D MVRV (Market Value to Realized Value) Z-score, and CoinMetrics exchange netflows for BTC and ETH."
sidebar:
  label: "stablecoin_onchain_mvrv"
---

- **Term Key**: `stablecoin_onchain_mvrv`
- **Domain**: `crypto_deriv`
- **Layer Stage**: `local`

## Definition

Crypto on-chain liquidity and valuation telemetry strictly separating fiat-backed dry powder (USDT + USDC) from synthetic delta-neutral yield stablecoins (USDe), combined with peg deviation in basis points, 365D MVRV (Market Value to Realized Value) Z-score, and CoinMetrics exchange netflows for BTC and ETH.

## Formula & Specification

$$
FiatDryPowder = Supply_{USDT} + Supply_{USDC} \quad \cdot \quad USDeShare = Supply_{USDe} / Supply_{Total} \quad \cdot \quad MVRV_{Z365} = (MVRV_t - \mu _{365}) / \sigma _{365}
$$

## Analytical Foundation

USDT + USDC supply growth reflects net fiat liquidity inflows into crypto markets, whereas USDe supply expands mechanically with positive perpetual funding basis and contracts reflexively when funding turns negative. MVRV compares spot market cap against aggregate on-chain cost basis (realized cap), while positive exchange netflows flag near-term sell-side inventory transfer.

## Market Impact

Expanding USDT + USDC supply with moderate MVRV Z-scores supports durable BTC/ETH uptrends; fiat stablecoin peg breaks (> 50 bp, or > 100 bp for USDe) or MVRV Z365 spikes above +2.5 alongside exchange inflows warn of acute deleveraging risk.

## References

- DefiLlama Stablecoins API, Circulating Supply & Peg Telemetry
- CoinMetrics Community Network Data, MVRV Ratio & Exchange Flow Methodology
- BIS Working Papers (2023), Stablecoins, Crypto Leverage and Funding Fragility

## Related Models & Terms

- **Model Specification**: [Crypto Institutional Desk](/desks/crypto-institutional/)
- **Related Glossary Terms**: [`crypto_deriv`](/glossary/crypto_deriv/) · [`deribit_dvol_skew`](/glossary/deribit_dvol_skew/) · [`puell_hash_ribbons`](/glossary/puell_hash_ribbons/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_crypto_inst)
