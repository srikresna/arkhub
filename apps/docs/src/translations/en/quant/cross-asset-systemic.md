---
title: "Cross-Asset Correlation, Macro Betas & Systemic Risk"
description: "14x14 correlation and regime-break matrix, 14x8 macro factor betas, Stock-Bond regime beta, Kritzman Absorption Ratio, Turbulence Index, Diebold-Yilmaz 8-Hub GFEVD spillover, and statistically guarded Lead-Lag cross-correlation."
sidebar:
  order: 2
---

Modern macro swing trading cannot evaluate assets in isolation. When correlations snap, diversification collapses, or shocks spill across rates, currencies, credit, and equities, single-asset indicators lag behind the structural shift. The **Cross-Asset & Systemic Risk** workbench monitors six institutional frameworks simultaneously across all 14 core instruments.

[Open Cross-Asset Matrix & Systemic Risk in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)

## 1. 14×14 Correlation & Regime-Break Matrix

Tracks pairwise rolling return correlations across the complete 14-asset universe (`XAUUSD`, `XAGUSD`, `HG1`, `CL1`, `BZ1`, `ES1`, `NQ1`, `YM1`, `DXY`, `EURUSD`, `GBPUSD`, `USDJPY`, `BTCUSD`, `ETHUSD`).

- **Short vs Long Horizon Comparison**: Compares fast `60-day` rolling correlations against structural `252-day` (1-year) baselines to detect correlation regime breaks immediately.
- **Regime-Break Flagging**: Highlights pairs whose short-term correlation deviates sharply from their trailing annual norm (for example, when gold begins moving positively with equities or when crude oil decouples from the US dollar).
- **Portfolio Construction Use**: Prevents accidental concentration — holding two positions whose 60-day correlation has surged above `+0.75` is effectively running a single leveraged macro bet.

## 2. 14×8 Macro Factor Betas & Stock–Bond Regime Beta

Measures how sensitive each of the 14 assets is to eight core macro drivers: `DXY`, `DFII10` (10Y real yield), `DGS2` (2Y nominal yield), `T10YIE` (10Y breakeven inflation), `HY_OAS` (high-yield credit spread), `CL1` (WTI crude), `VIX`, and `NET_LIQ` (US Net Liquidity).

$$
r_{i,t} = \alpha_i + \beta_{i,f}\,\Delta f_t + \varepsilon_{i,t}, \qquad \beta_{\text{Stock–Bond}}(t) = \frac{\operatorname{Cov}_{60d}(r_{\text{ES1}}, \Delta y_{10Y})}{\operatorname{Var}_{60d}(\Delta y_{10Y})}
$$

### Stock–Bond Regime Beta Interpretation

| Stock–Bond Regime | Equity vs Yield Co-Movement | Economic Environment | Portfolio Implication |
|---|---|---|---|
| **Growth-Dominated** | Equities rise when yields rise (`β > 0`) | Low/anchored inflation; growth scares dominate | Sovereign bonds hedge equity drawdowns effectively |
| **Inflation / Rate-Shock** | Equities fall when yields rise (`β < 0`) | Elevated inflation or fiscal term-premium pressure | Bonds and equities sell off together; cash, commodities, or defensive gold carry diversification value |

## 3. Kritzman Absorption Ratio & Turbulence Index

Both metrics quantify **systemic fragility** across the 14-asset covariance matrix before headline indices fully reflect stress.

### Kritzman Absorption Ratio (AR)

Measures the fraction of total 14-asset variance explained by the top `n` principal components (eigenvectors). High absorption means markets are tightly coupled and vulnerable to contagion.

$$
\text{AR}_t = \frac{\sum_{i=1}^{n} \sigma^2_{E_i}}{\sum_{j=1}^{N} \sigma^2_{A_j}}, \qquad \Delta \text{AR}_{\text{shift}} = \frac{\text{AR}_{15d} - \text{AR}_{252d}}{\sigma_{\text{AR},252d}}
$$

- **Warning Threshold**: A standardized shift `ΔAR_shift > +1.0σ` warns that independent asset themes have collapsed into a single macro risk factor.

### Financial Turbulence Index

Computes the cross-asset Mahalanobis distance of today's multi-asset return vector `r_t` relative to its trailing mean `μ` and covariance matrix `Σ`.

$$
\text{Turbulence}_t = (r_t - \mu)^{\top} \Sigma^{-1} (r_t - \mu)
$$

- **Why It Matters**: Turbulence spikes not only during large directional moves, but whenever *relative relationships break* (for example, safe havens falling alongside risk assets). Readings above the 90th historical percentile signal acute regime stress.

## 4. Diebold–Yilmaz 8-Hub GFEVD Spillover Network (TCI)

While correlation is symmetric, shock transmission is directional. The workbench fits a Vector Autoregression (VAR) over eight macro hubs — `ES1`, `DFII10`, `DXY`, `XAUUSD`, `CL1`, `HY_OAS`, `BTCUSD`, and `VIX` — and applies order-invariant **Generalized Forecast Error Variance Decomposition (GFEVD)** following Diebold & Yilmaz (2012).

$$
\theta_{ij}^{g}(H) = \frac{\sigma_{jj}^{-1}\sum_{h=0}^{H-1}\bigl(e_i^{\top} A_h \Sigma e_j\bigr)^2}{\sum_{h=0}^{H-1} e_i^{\top} A_h \Sigma A_h^{\top} e_i}, \qquad \text{TCI} = \frac{1}{N}\sum_{i \ne j}\tilde{\theta}_{ij}^{g}(H)
$$

```mermaid
flowchart LR
  HUBS["8 Macro Hubs<br/>ES1, DFII10, DXY, XAUUSD,<br/>CL1, HY_OAS, BTCUSD, VIX"] --> VAR["VAR + Order-Invariant GFEVD<br/>Forecast Horizon H"]
  VAR --> TCI["Total Connectedness Index (TCI)<br/>Systemic Contagion Gauge"]
  VAR --> NET["Directional Net Spillover<br/>Net_i = To_Others_i - From_Others_i"]
  NET --> TX["Net Transmitters (+)<br/>Primary Shock Origin"]
  NET --> RX["Net Receivers (-)<br/>Downstream Impacted Assets"]
```

- **Total Connectedness Index (TCI)**: Percentage of total forecast error variance driven by cross-market spillovers rather than idiosyncratic shocks.
- **Net Transmitters vs Net Receivers**: Identifies whether bond yields (`DFII10`), credit spreads (`HY_OAS`), the dollar (`DXY`), or equity volatility (`VIX`) is currently exporting shocks to the rest of the market.

## 5. Lead–Lag Cross-Correlation (±20D · Bartlett & Bonferroni)

Scans cross-correlations `ρ(k) = Corr(ΔX_t, ΔY_{t+k})` across `41` daily lags (`k = −20` through `+20` business days) to test whether one macro driver genuinely leads another asset.

$$
\text{SE}_{\text{Bartlett}} \approx \frac{1}{\sqrt{N}}, \qquad \text{Threshold}_{\text{95\% Pointwise}} = \pm \frac{1.96}{\sqrt{N}}, \qquad \text{Threshold}_{\text{Bonferroni (41 lags)}} = \pm \frac{z_{1 - 0.05/(2 \times 41)}}{\sqrt{N}} \approx \pm \frac{3.23}{\sqrt{N}}
$$

- **Strict Business-Day Alignment & Change Mode**: Both series are aligned onto a uniform US business-day grid with series-appropriate transformations (percentage returns for prices and macroeconomic levels like CPI, payrolls, central bank assets, and FX; basis-point or level differences for yields and spreads).
- **Anti-Noise Guard**: A candidate lead-lag peak is labeled statistically significant only when it clears the Bonferroni multiple-testing band, preventing traders from acting on spurious lag illusions.

## 6. Related References & Terminal Links

- **Glossary**: [`absorption_ratio`](/glossary/absorption_ratio/) · [`diebold_yilmaz_gfevd`](/glossary/diebold_yilmaz_gfevd/) · [`lead_lag_correlation`](/glossary/lead_lag_correlation/)
- **Companion Workbench**: [2025–2026 Structural Diagnostics (BSADF & BIS-105)](/quant/diagnostics-2025/)
- **Live Tool**: [Launch Cross-Asset Matrix & Systemic Risk ↗](https://watch.srikresna.tech/?page=quant_matrix)
