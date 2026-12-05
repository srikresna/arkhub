---
title: "Event-Study CAR Fan, Live Walk-Forward Audit & Portfolio Stress-Test"
description: "Strictly causal PIT Event-Study CAR Fan (t-5 to t+10), Newey-West HAC Live Walk-Forward Signal Audit with sample guards, and Portfolio Stress-Test Lab for historical crisis replay and parametric macro shocks."
sidebar:
  order: 5
---

Before deploying real risk capital around macroeconomic catalysts or trusting a live directional signal, institutional workflows ask three hard questions: *How do assets actually trade before and after macro surprises? Are our live signals performing out-of-sample right now? And how much would a multi-asset portfolio lose in a crisis?* The **Events, Walk-Forward Audit & Stress-Test** workbench answers all three quantitatively.

[Open Events, Audit & Stress Lab in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)

## 1. Event-Study CAR Fan v2 (`t−5 → t+10` · Strict PIT)

Measures the **Cumulative Abnormal Return (CAR)** trajectory of all core assets plus **`TLT`** (20Y+ Treasury ETF) and **`XLE`** (Energy Select ETF) across the 16-business-day event window surrounding major scheduled catalysts: **US CPI**, **Non-Farm Payrolls (NFP)**, **Core PCE**, **FOMC Rate Decisions**, **Weekly EIA Petroleum Inventories (`EIA_WEEKLY`)**, and **US Treasury Auction Demand (`UST_AUCTION_DEMAND`)**.

$$
\text{CAR}_i(\tau) = \prod_{s=t_0}^{\tau} (1 + r_{i,s}) - 1, \qquad z_{\text{surprise}}(t) = \frac{\text{Actual}_t - \text{Consensus}_t}{\sigma_{\text{expanding},\,\le t-1}}
$$

### Institutional Statistical Safeguards

1. **Strictly Causal Expanding PIT Surprise Z-Score**: Standardizes every historical release solely with the trailing volatility observed *before* that event date (`≤ t−1`), eliminating future-variance leakage that distorts surprise bucket assignments.
2. **Completed Releases Only**: Unreleased future calendar rows (`actual` pending) are strictly excluded from historical CAR statistics.
3. **US Business-Day & Release-Date Alignment**: Asset return offsets (`t−5` through `t+10`) advance strictly on US business days. Weekly EIA survey dates (Friday) are aligned strictly to their Wednesday official release date (`+5` calendar days) with petroleum volumes standardized in million barrels (`M bbl`) and evaluated against 5-year seasonal expectations (`Heavy Draw` / `In-Line` / `Heavy Build`).
4. **Catalyst Polarity Awareness**: Distinguishes standard inflation/growth surprises (`Above` / `Inline` / `Below`) from **`UST_AUCTION_DEMAND`** composite investor demand (`0.6 × z_Indirect − 0.4 × z_Dealer`, bucketed into `Tail Shock` / `Normal` / `Strong Indirect`) and **`EIA_WEEKLY`** inventory draw polarity.
5. **Minimum-Sample Guard on P25–P75 Bands**: Interquartile envelopes (`P25–P75`) render only when a surprise bucket holds enough historical episodes to be statistically informative, preventing tiny-sample bands from looking falsely precise.

## 2. Live Walk-Forward Signal Audit (Newey–West HAC)

Continuously audits the realized out-of-sample performance of ΦARK WATCH's live [IMPACT Matrix](/models/impact-matrix/) signals across trailing rolling windows (`30D`, `90D`, `180D`, `365D`, and `ALL`) over `5D` and `20D` holding horizons.

$$
\widehat{\operatorname{Var}}_{\text{HAC}}(h) = \hat{\gamma}_0 + 2\sum_{\ell=1}^{h-1}\left(1 - \frac{\ell}{h}\right)\hat{\gamma}_\ell, \qquad \text{Sharpe}_{\text{HAC}} = \frac{\bar{r}_h}{\sqrt{\widehat{\operatorname{Var}}_{\text{HAC}}(h)}} \cdot \sqrt{\frac{252}{h}}
$$

- **Overlapping-Horizon Variance Correction**: Multi-day forward returns (`5D` and `20D`) overlap across consecutive trading days. Computing naive standard deviations underestimates true variance and artificially inflates Sharpe ratios. The audit enforces **Newey–West / Hansen–Hodrick HAC** variance with lag `h − 1`.
- **Minimum-Sample Guard (`nSignals ≥ max(15, h)`)**: Whenever a short trailing window (such as `30D` evaluated at a `20D` horizon) contains fewer than `max(15, horizon)` non-trivial directional signals, the audit explicitly returns `insufficient sample` (`—`) instead of printing explosive, misleading Sharpe ratios.
- **Information Coefficient (IC) & Hit Rate**: Pairs HAC-adjusted Sharpe with rank Information Coefficient (`Spearman IC`) and directional win rate so model decay or regime shifts surface transparently.

## 3. Portfolio Stress-Test Lab

Simulates multi-asset portfolio drawdown and cross-asset diversification under both **historical crisis replays** and **custom parametric macro shocks** before risk is put on the book.

```mermaid
flowchart LR
  PORT["User Portfolio Weights<br/>Long / Short Across 14 Core Assets"] --> H["Historical Crisis Replay<br/>2008 GFC, 2020 COVID, 2022 Tightening, etc."]
  PORT --> P["Parametric Macro Shock<br/>Custom ΔDFII10, ΔDXY, ΔHY OAS, ΔVIX"]
  H --> OUT["Expected P&L, Peak-to-Trough Drawdown<br/>& Worst Contributor Attribution"]
  P --> BETA["14x8 Rolling Macro Factor Betas<br/>Linear & Stress Covariance Transmission"]
  BETA --> OUT
```

### Two Stress Modes & Institutional Stress Diagnostics

1. **Historical Crisis Replay (6 Episodes)**: Applies actual realized multi-asset return paths from major historical dislocations — including the **2019 Repo Funding Spike** (`2019-09-12` to `2019-09-25`), **2020 Dash-for-Cash**, **2022 QT Rate Shock**, **2023 SVB Banking Stress**, **2024 Yen Carry Unwind**, and **2025 Tariff & Treasury Basis Shock** (`2025-04-02` to `2025-04-11`) — to your current weight vector.
2. **Parametric Macro & Institutional Stress Shocks (7 Scenarios)**: Translates core macro shocks (`EBP +50bp`, `DFII10 +50bp`, `VIX → 35`, `DXY +3%`) plus three institutional plumbing and volatility shocks (**`OFR FSI +2.0`**, **`MOVE → 140`**, and **`COR1M → 70`**) through the `14×8` Macro Factor and `14×6` Institutional Stress Factor (`OFR_FSI`, `VVIX`, `COR1M`, `MOVE`, `BAA_AAA`, `BTC_DVOL`) beta matrices.
3. **5-Regime Institutional Stress Diagnostics Strip**: Summarizes live structural fragility across **Repo Plumbing**, **Vol Surface**, **Basis-Trade Fragility**, **Crypto Leverage**, and **Physical Scarcity** directly alongside BSADF and BIS-105 diagnostics.

## 4. Related References & Terminal Links

- **Glossary**: [`event_study_car_fan`](/glossary/event_study_car_fan/) · [`economic_surprise`](/glossary/economic_surprise/) · [`lineage_l4`](/glossary/lineage_l4/)
- **Empirical Foundations**: [Anti Look-Ahead Protocol (Strict PIT)](/backtest/protocol/) · [1973–2026 PIT Backtest Results](/backtest/results/)
- **Live Tool**: [Launch Event-Study, Walk-Forward Audit & Stress Lab ↗](https://watch.srikresna.tech/?page=quant_events_audit)
