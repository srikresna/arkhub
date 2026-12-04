---
title: "Event-Study CAR Fan, Live Walk-Forward Audit & Portfolio Stress-Test"
description: "Strictly causal PIT Event-Study CAR Fan (t-5 to t+10), Newey-West HAC Live Walk-Forward Signal Audit with sample guards, and Portfolio Stress-Test Lab for historical crisis replay and parametric macro shocks."
sidebar:
  order: 5
---

Before deploying real risk capital around macroeconomic catalysts or trusting a live directional signal, institutional workflows ask three hard questions: *How do assets actually trade before and after macro surprises? Are our live signals performing out-of-sample right now? And how much would a multi-asset portfolio lose in a crisis?* The **Events, Walk-Forward Audit & Stress-Test** workbench answers all three quantitatively.

[Open Events, Audit & Stress Lab in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)

## 1. Event-Study CAR Fan (`t−5 → t+10` · Strict PIT)

Measures the **Cumulative Abnormal Return (CAR)** trajectory of every tracked asset across the 16-business-day event window surrounding major scheduled catalysts: **US CPI**, **Non-Farm Payrolls (NFP)**, **Core PCE**, **FOMC Rate Decisions**, and **US Treasury Auctions**.

$$
\text{CAR}_i(\tau) = \prod_{s=t_0}^{\tau} (1 + r_{i,s}) - 1, \qquad z_{\text{surprise}}(t) = \frac{\text{Actual}_t - \text{Consensus}_t}{\sigma_{\text{expanding},\,\le t-1}}
$$

### Institutional Statistical Safeguards

1. **Strictly Causal Expanding PIT Surprise Z-Score**: Standardizes every historical release solely with the trailing volatility observed *before* that event date (`≤ t−1`), eliminating future-variance leakage that distorts surprise bucket assignments.
2. **Completed Releases Only**: Unreleased future calendar rows (`actual` pending) are strictly excluded from historical CAR statistics.
3. **US Business-Day Alignment**: Asset return offsets (`t−5` through `t+10`) advance strictly on US business days so Friday releases like NFP map `t+1` accurately to Monday rather than weekend rows on 24/7 or FX feeds.
4. **Catalyst Polarity Awareness**: Distinguishes standard inflation/growth surprises (`Above` / `Inline` / `Below` consensus on CPI, NFP, PCE, FOMC) from **US Treasury Auction demand polarity** (strong bid-to-cover / stop-through vs weak tailing auctions).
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

### Two Stress Modes

1. **Historical Crisis Replay**: Applies actual realized multi-asset return paths from major historical dislocations — including the 2008 Global Financial Crisis, 2013 Taper Tantrum, 2020 Liquidity Shock, 2022 Inflation & Rate Shock, and regional banking stress — to your current weight vector.
2. **Parametric Macro Shocks**: Translates user-defined macro shocks (for example, `+50 bps` in 10Y Real Yields, `+3%` in DXY, `+150 bps` in High-Yield OAS, or `+15` points in VIX) through the live [14×8 Macro Factor Beta matrix](/quant/cross-asset-systemic/) to estimate instantaneous portfolio sensitivity and highlight hidden single-factor concentrations.

## 4. Related References & Terminal Links

- **Glossary**: [`event_study_car_fan`](/glossary/event_study_car_fan/) · [`economic_surprise`](/glossary/economic_surprise/) · [`lineage_l4`](/glossary/lineage_l4/)
- **Empirical Foundations**: [Anti Look-Ahead Protocol (Strict PIT)](/backtest/protocol/) · [1973–2026 PIT Backtest Results](/backtest/results/)
- **Live Tool**: [Launch Event-Study, Walk-Forward Audit & Stress Lab ↗](https://watch.srikresna.tech/?page=quant_events_audit)
