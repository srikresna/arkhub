---
title: "Crypto Institutional Desk: Deribit Surface, Stablecoins & On-Chain"
description: "Dedicated institutional desk uniting Deribit BTC/ETH options surfaces (DVOL, 25-delta skew, term structure, 30D VRP), strict Fiat Dry Powder vs synthetic USDe stablecoin separation, Coin Metrics MVRV Z-scores and exchange netflows, and CME Crypto COT."
sidebar:
  order: 3
---

The **Crypto Institutional Desk** bridges institutional derivatives pricing, fiat stablecoin liquidity creation, on-chain holder cost basis, and regulated CME futures positioning for Bitcoin and Ethereum, complementing the macro risk guardrails of [RQ-03](/backtest/studies/rq02-rq03-metals-crypto/).

[Open Crypto Institutional Desk in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_crypto_inst)

## 1. Core Telemetry & Canonical Series

| Signal Block | Canonical Series | Analytical Role |
|---|---|---|
| **Deribit Options Surface** | `DERIBIT:BTC_DVOL`, `DERIBIT:BTC_VRP30`, `DERIBIT:BTC_RR25_30D`, `DERIBIT:BTC_SLOPE_30_7`, `DERIBIT:ETH_DVOL` | Captures forward 30D implied vol, option-seller risk compensation (`DVOL − RV30`), directional skew, and front-end vol backwardation |
| **Fiat Dry Powder vs Synthetic USDe** | `STABLE:FIAT_USD_B`, `STABLE:USDE_SHARE_PCT`, `STABLE:USDT_USD_B`, `STABLE:USDC_USD_B`, `STABLE:USDT_PEG_DEV_BP` | Tracks true fiat liquidity entering crypto (`USDT + USDC`) while isolating synthetic delta-neutral basis leverage (`USDe`) |
| **Coin Metrics On-Chain Valuation** | `ONCHAIN:BTC_MVRV_Z365`, `ONCHAIN:BTC_EX_NETFLOW_M`, `ONCHAIN:BTC_ACT_ADDR`, `ONCHAIN:ETH_MVRV_Z365` | Measures aggregate unrealized holder profit/loss against 365D norms and spot inventory moving onto exchanges |
| **CME Regulated Crypto COT** | `COT:BTC_Z3Y`, `COT:BTC_NET`, `COT:ETH_Z3Y` | Contrasts institutional CME leveraged-fund basis positioning against spot ETF and on-chain flows |

## 2. Strict `USDe` Separation & Risk Regimes

A critical analytical discipline on this desk is **never mixing synthetic yield-bearing stablecoins (`USDe`) into fiat dry powder (`USDT + USDC`)**:

- **Fiat Dry Powder (`STABLE:FIAT_USD_B`)**: Represents net external cash entering crypto rails via regulated reserves (`USDT` + `USDC`). Sustained 30D expansion provides organic spot demand support.
- **Synthetic Basis Share (`STABLE:USDE_SHARE_PCT`)**: Expands mechanically when perpetual funding rates are strongly positive via delta-neutral short-perp hedging. When funding flips negative, reflexive redemptions drain synthetic supply rather than acting as counter-cyclical dry powder.
- **Deribit Vol Shock Regime**: Elevated `DVOL` (`>= 75`) or acute front-end term inversion (`IV 7D > IV 30D`, `SLOPE_30_7 <= −5`) paired with deeply negative 7D 25-delta risk reversals (`<= −8`) warns of forced liquidation cascades.

## 3. Related References & Tools

- **Glossary**: [`deribit_dvol_skew`](/glossary/deribit_dvol_skew/) · [`stablecoin_onchain_mvrv`](/glossary/stablecoin_onchain_mvrv/) · [`crypto_deriv`](/glossary/crypto_deriv/)
- **Empirical Evidence**: [RQ-02 & RQ-03 PIT Study (Crypto Risk Layer)](/backtest/studies/rq02-rq03-metals-crypto/)
- **Live Terminal**: [Launch Crypto Institutional Desk ↗](https://watch.srikresna.tech/?page=desk_crypto_inst)
