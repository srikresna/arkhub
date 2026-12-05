---
title: "Market Seasonality, Global Liquidity Cycle (GLI) & Positioning Divergence"
description: "10Y/15Y/ALL ratio-stitched Market Seasonality with YTD path bands, Global Liquidity Cycle Gauge (GLI 0-100 across 4 phases), and Z-scored Institutional vs Leveraged/Retail Divergence."
sidebar:
  order: 4
---

This documentation covers three high-conviction context engines spanning calendar timing, macro liquidity cycles, and institutional versus speculative positioning: **Market Seasonality**, the **Global Liquidity Cycle Gauge (GLI)**, and **Institutional vs Leveraged/Retail Divergence**.

[Open Seasonality & GLI in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_seasonality) · [Open Positioning Divergence ↗](https://watch.srikresna.tech/?page=flow_divergence)

## 1. Market Seasonality Engine (10Y / 15Y / ALL & YTD Path)

Maps recurring monthly and quarterly return tendencies across all 14 core assets using continuously **ratio-stitched 1973–2026 price series**.

- **Clean Proxy Stitching**: Historical proxy-to-live transitions (for example, long-history index or spot series stitched to active futures) apply exact boundary price ratios so splice dates never introduce artificial gaps or return spikes.
- **Three Lookback Horizons**: Compare `10Y`, `15Y`, and `ALL` (full available history) side-by-side to check whether a seasonal pattern is durable across decades or merely an artifact of one recent decade.
- **Robust Non-Parametric Statistics**: Reports **Win Rate (% positive periods)** and **Median Return** per calendar month and quarter rather than mean returns alone, insulating results from single crisis outliers.
- **Live YTD Path vs Seasonal Envelope**: Plots the current year's cumulative Year-to-Date trajectory directly against the historical **Seasonal Median** and **P25–P75 interquartile band**, showing immediately whether an asset is tracking ahead of, in line with, or severely lagging its seasonal norm.

:::note[Proper Swing Usage]
Seasonality is a *timing and sizing context*, never a standalone entry trigger. Its highest value emerges when a strong [IMPACT Matrix](/models/impact-matrix/) macro tailwind coincides with a historically supportive seasonal window.
:::

## 2. Global Liquidity Cycle Gauge (GLI v2 · 0–100 · Four Phases)

Synthesizes global dollar liquidity conditions into an intuitive `0–100` cycle index modeled on institutional global liquidity analysis (Howell / CrossBorder Capital), upgraded to **GLI v2** with 13-week smooth ramp-in safeguards (minimum 52 observations, keeping historical splice jumps strictly below `1.5` points) and side-by-side comparison against the baseline `v1` index (`deltaVsV1`):

$$
\text{GLI}_{v2} = 100 \cdot \Phi\!\bigl(0.40 \cdot z_{\text{CentralBank}} + 0.35 \cdot z_{\text{RepoPlumbing}} + 0.25 \cdot z_{\text{PrivateCredit}}\bigr)
$$

| Component | Weight | Underlying Macro Telemetry (GLI v2) | Role in Cycle |
|---|---:|---|---|
| **Central Bank Balance Sheets** | **40%** | US Net Liquidity (`WALCL − TGA − ON RRP`), `ECB:EXCESS_LIQ`, and `MOF_BOJ:BOJ_MONETARY_BASE` (USD-normalized G3 liquidity) | Primary sovereign base-money impulse |
| **Repo & Collateral Plumbing** | **35%** | `SOFR − IORB`, OFR cleared bilateral `DVP − SOFR` spread (inverted), `OFR:MMF_REPO_FICC / OFR:MMF_REPO_TOT` sponsored repo absorption share (non-inverted), `MOVE` bond volatility, and offshore `EUR/USD` basis | Measures collateral velocity and balance-sheet capacity |
| **Private Credit Impulse** | **25%** | High-yield credit spreads (`HY OAS`), Fed `EBP`, `FCI-G`, `OFR:FSI_CREDIT` (inverted), and quarterly `GLOBAL:BIS_GLI_USD` 4Q YoY growth shifted strictly by `+90` days for PIT alignment | Captures global dollar credit creation without publication-lag leakage |

### The Four Liquidity Cycle Phases

```mermaid
flowchart LR
  P1["1. REBOUND<br/>Low Level + Rising Momentum<br/>Early Risk-On Inflection"] --> P2["2. CALM<br/>High Level + Rising/Steady Momentum<br/>Goldilocks Trend Expansion"]
  P2 --> P3["3. SPECULATION<br/>High Level + Slowing Momentum<br/>Late-Cycle Froth & Tight Stops"]
  P3 --> P4["4. TURBULENCE<br/>Falling Level + Negative Momentum<br/>Defensive Cash, Gold & Volatility"]
  P4 --> P1
```

- **Rebound**: Liquidity turns upward from depressed levels — historically the strongest asymmetric entry window for crypto, growth equities, and cyclical metals.
- **Calm**: Abundant, steady liquidity supporting trend persistence and subdued realized volatility.
- **Speculation**: Liquidity remains high in level terms, but 13-week momentum rolls over — risk assets often make final parabolic highs before breadth deteriorates.
- **Turbulence**: Contracting liquidity and tightening collateral plumbing — historically precedes credit spread widening and elevated cross-asset drawdowns.

## 3. Institutional vs Leveraged/Retail Divergence (v2 Expanded Coverage)

Contrasts structural institutional positioning against leveraged speculative crowding and retail sentiment across equities, rates, metals, energy, FX, and crypto. **Divergence v2** expands CFTC COT coverage with 8 additional institutional contracts (`ZN`, `ZB`, `UB`, `SR3`, `VX`, `NG1`, plus sign-aligned `USDCAD` and `USDCHF` where CME futures are quoted per USD inverse) and integrates **Deribit 25-delta skew & 30D VRP**, **Coin Metrics exchange netflows & MVRV Z-scores**, and **CME commodity Risk-Neutral Skewness (`RNSK`)** overlays.

### Transparent, Bias-Corrected Inputs

| Side | Core Signals | Bias & Labeling Safeguards |
|---|---|---|
| **Institutional / Smart-Money Leg** | Z-scored CME Options OI Skew, CFTC Commercial Hedgers (`Producer + Swap Dealer` on metals) & Asset Managers (`TFF`), Spot ETF Net Flows (BTC, ETH, Gold, Silver), FINRA Dark-Pool Activity | **CME Options OI Skew is Z-scored against each contract's own 60–252D baseline** so structural equity put-hedging or gold call-skew never creates a permanent directional bias. Metals explicitly combine Producer and Swap Dealer accounts and distinguish *short-covering* from fresh accumulation. |
| **Leveraged Speculator / Retail Leg** | CFTC Leveraged Funds / Managed Money (`TFF` / `Disaggregated`), CNN Fear & Greed Index, Crypto Perpetual Funding & Liquidation Crowding | On financial futures (`TFF`), leveraged funds are labeled honestly as **Leveraged Speculators (Hedge Funds / CTA)** — never mislabeled as "retail". |

### Reading the Divergence Signal

- **Contrarian Bullish (`+` Divergence)**: Institutions accumulate or cover hedges while leveraged speculators and retail sentiment sit at washed-out pessimism.
- **Contrarian Bearish (`−` Divergence)**: Leveraged funds and retail sentiment reach crowded euphoria while institutional options skew, commercial hedgers, or spot ETF flows distribute into strength.
- **Aligned / Neutral**: Both cohorts move together without extreme crowding; defer to primary [Master Compass](/models/master-compass/) and [IMPACT Matrix](/models/impact-matrix/) direction.

## 4. Related References & Terminal Links

- **Glossary**: [`market_seasonality`](/glossary/market_seasonality/) · [`global_liquidity_cycle`](/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/glossary/inst_retail_divergence/)
- **Institutional Desks**: [Treasury Plumbing Desk](/desks/treasury-plumbing/) · [Global Dollar Desk](/desks/global-dollar-sovereign/) · [Crypto Institutional Desk](/desks/crypto-institutional/)
- **Companion Models**: [Layers 1B & 2B: Daily Pulse & Shapley R²](/models/daily-pulse-shapley/) · [14-Asset IMPACT Matrix](/models/impact-matrix/)
- **Live Tools**: [Open Market Seasonality & GLI ↗](https://watch.srikresna.tech/?page=quant_seasonality) · [Open Institutional vs Leveraged/Retail Divergence ↗](https://watch.srikresna.tech/?page=flow_divergence)
