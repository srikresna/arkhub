---
title: "Macro Event Intelligence, DJKS Implied Jump & Regime-Conditional Surprises"
description: "Probabilistic pre-release nowcast skew (Cleveland Fed, GDPNow, Kalshi, Polymarket), Dubinsky-Johannes-Kaeck-Seeger (DJKS) options-implied event jump volatility, and Stock-Bond regime-conditional surprise sensitivity across 10 macro release families."
sidebar:
  order: 6
---

Scheduled macroeconomic releases drive discontinuous repricing across rates, currencies, equities, metals, and crypto. Rather than publishing fragile deterministic point forecasts, the **Macro Event & News Intelligence** module frames every upcoming release along three empirical axes: *where real-time nowcasts and prediction markets skew relative to consensus*, *how large a jump the options surface is pricing*, and *how the current Stock–Bond correlation regime conditions post-release continuation versus fade*.

[Open Macro Event Intelligence in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)

:::note[Probabilistic Context · Not Point Forecast]
Pre-release nowcast skew, cross-source dispersion, and Kalshi/Polymarket probabilities strictly quantify **asymmetric tail-risk context** ahead of official releases. They are never deterministic calls on the headline print.
:::

## 1. Pre-Release Nowcast Skew & Cross-Source Dispersion

Before CPI, Core CPI, Core PCE, GDP, FOMC, and NFP prints arrive, the engine aligns live real-time nowcasts and prediction-market probabilities against economist consensus using strictly causal point-in-time historical surprise volatility (`σ_PIT,≤t-1`):

$$
\text{NowcastSkewZ}_t = \frac{\text{EnsembleNowcast}_t - \text{Consensus}_t}{\sigma_{\text{PIT},\,\le t-1}}, \qquad \text{Dispersion}_t = \operatorname{Std}\bigl(\{\text{Source}_{j,t}\}\bigr)
$$

- **Official High-Frequency Nowcasts**: Cleveland Fed Inflation Nowcasting (`CLEVE:NOW_CPI_MOM`, `CLEVE:NOW_CORE_CPI_MOM`, `CLEVE:NOW_PCE_MOM`, `CLEVE:NOW_CORE_PCE_MOM`), Atlanta Fed GDPNow (`FRED:GDPNOW`), Philadelphia Fed Survey of Professional Forecasters, and CME FedWatch implied rate probabilities.
- **Prediction-Market Event Odds**: Kalshi regulated macro event contracts and Polymarket binary probabilities for FOMC, CPI, and recession themes.
- **Interpretation**: Elevated `|NowcastSkewZ| ≥ 1.0σ` paired with low cross-source dispersion flags concentrated directional surprise risk so position sizing and hedges can adjust before release time.

## 2. DJKS Options-Implied Event Jump (σ_J)

To measure how much jump risk the options market has already priced into an upcoming release, ΦARK WATCH implements the model-free **Dubinsky–Johannes–Kaeck–Seeger (2019, RFS)** variance-difference estimator across adjacent implied-volatility maturities:

$$
\sigma_J = \sqrt{\max\!\left(0,\;\frac{\sigma_1^2 - \sigma_2^2}{\tfrac{1}{T_1} - \tfrac{1}{T_2}}\right)}, \qquad \mathbb{E}\bigl[|r_J|\bigr] = \sqrt{\frac{2}{\pi}}\,\sigma_J \approx 0.798\,\sigma_J
$$

- **US Equities (`ES1`)**: Extracted from CBOE `VIX1D` / `VIX9D` against 30-day `VIXCLS`.
- **Institutional Crypto (`BTCUSD`, `ETHUSD`)**: Extracted from Deribit 7-day versus 30-day ATM implied volatility.
- **Pre-Event Uncertainty Filter (Hu–Pan–Wang–Zhu)**: Every `σ_J` reading is paired with its rolling 252-day pre-event IV percentile. High implied jump with IV above the 80th percentile highlights crowded pre-event hedging where in-line prints frequently trigger volatility crush.

## 3. Regime-Conditional Surprise Matrix (10 Release Families)

The event-study matrix covers **10 major US macro families** (`CPI`, `CORE_CPI`, `NFP`, `CORE_PCE`, `FOMC`, `ISM_MFG`, `ISM_SVC`, `RETAIL_SALES`, `JOBLESS_CLAIMS`, and `GDP`) alongside Treasury Auction Demand and weekly EIA petroleum releases, conditioning asset reaction slopes on four institutional filters:

```mermaid
flowchart LR
  S["PIT Expanding Surprise S_k"] --> R["Stock-Bond Correlation ρ_SB (60D)"]
  R -->|ρ_SB > +0.10| INF["Inflation / Rates Regime<br/>Hot Print Hurts Stocks & Bonds"]
  R -->|ρ_SB < -0.10| GRO["Growth Regime<br/>Strong Print Lifts Stocks"]
  INF --> C["CFTC COT Crowding (|z| >= 1.5)<br/>+ JK D0 Yield Retention & HAR-RV-J"]
  GRO --> C
```

1. **Stock–Bond Correlation Regime (ρ_SB)**: Separates **Inflation / Rates Regimes** (`ρ_SB > +0.10`, where stocks and bonds sell off together on hot prints) from **Growth Regimes** (`ρ_SB < -0.10`, where firm activity lifts equities while bond yields rise).
2. **Pre-Event Positioning Crowding (`COT_Z`)**: Tracks fade rates when a release hits crowded CFTC COT positioning (`|z| ≥ 1.5σ`).
3. **Jarociński–Karadi `D0` Yield Retention**: Compares initial release-day continuation versus reversal when front-end yield repricing holds or unwinds into the close.
4. **HAR-RV-J Jump Decay**: Separates discontinuous jump variance from diffusive realized volatility to measure how rapidly post-event volatility normalizes over `D+1` through `D+5`.

## 4. Related References & Live Tools

- **Companion Workbench**: [Event-Study CAR, Walk-Forward Audit & Stress Lab](/quant/events-audit-stress/) · [Anti Look-Ahead Protocol (PIT)](/backtest/protocol/)
- **Data Governance**: [Tier 0–2 Source Hierarchy & Release Lags](/governance/data-catalog/)
- **Live Terminal**: [Launch Macro Event Intelligence in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)
