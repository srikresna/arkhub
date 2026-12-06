---
title: "Bitcoin Puell Multiple, Hash Ribbons & % Supply on Exchanges"
description: "Bitcoin miner-economics and on-chain supply cycle telemetry from CoinMetrics Community: the Puell Multiple (daily USD issuance divided by its causal 365-day moving average), Hash Ribbons (30D versus 60D network hashrate moving-average crossover tracking miner capitulation and recovery), and percentage of circulating supply held on exchange addresses."
sidebar:
  label: "puell_hash_ribbons"
---

- **Term Key**: `puell_hash_ribbons`
- **Domain**: `crypto_deriv`
- **Layer Stage**: `local`

## Definition

Bitcoin miner-economics and on-chain supply cycle telemetry from CoinMetrics Community: the Puell Multiple (daily USD issuance divided by its causal 365-day moving average), Hash Ribbons (30D versus 60D network hashrate moving-average crossover tracking miner capitulation and recovery), and percentage of circulating supply held on exchange addresses.

## Formula & Specification

$$
Puell_t = IssUSD_t / MA_{365}(IssUSD)_t \quad \cdot \quad ExSupplyPct_t = (SplyExNtv_t / SplyCur_t) \times  100\%
$$

## Analytical Foundation

Bitcoin miners are natural structural sellers due to fiat-denominated electricity and hardware expenses. When the Puell Multiple falls below 0.6x alongside a Hash Ribbons inversion (30D < 60D hashrate), miner margins compress into forced capitulation; subsequent 30D-above-60D recovery marks easing forced supply, while declining exchange supply share confirms long-term custody accumulation.

## Market Impact

Depressed Puell Multiples (< 0.6x) paired with Hash Ribbons recovery and falling exchange supply share historically mark high-value BTCUSD accumulation zones; Puell > 2.2x with rising exchange balances flags late-cycle distribution.

## References

- CoinMetrics Community Network Data v4, Issuance, HashRate & Exchange Supply Specifications
- Capriole Investments (2019), Hash Ribbons & Bitcoin Bottoms; Puell (2019), Bitcoin Miner Revenue Cycle

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`crypto_deriv`](/glossary/crypto_deriv/) · [`deribit_dvol_skew`](/glossary/deribit_dvol_skew/) · [`stablecoin_onchain_mvrv`](/glossary/stablecoin_onchain_mvrv/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_crypto)
