---
title: "Glass-Box Philosophy & System Architecture"
description: "EOD-first Glass-Box architecture, four analytical layers, and probabilistic boundaries of ΦARK WATCH."
---

ΦARK WATCH is built as a transparent EOD-first Glass-Box architecture for cross-asset swing trading. It strictly separates two analytical layers so broad macro regime signals are never conflated with asset-specific tailwinds and headwinds.

:::note[Probabilistic Boundary]
Both Master Compass v2 and the IMPACT Context Score are EOD-first probabilistic context scores, NOT automated entry, stop-loss, or take-profit signals. Execution timing and risk sizing remain the trader's responsibility.
:::

## End-to-End Analytical Flow

```mermaid
flowchart LR
  T0["Tier-0 Official Agencies<br/>Fed, NY Fed, FRED/ALFRED,<br/>ECB, BoE, BoJ, BIS, CFTC, FINRA, OFR"] --> STORE["Verified Historical Data Store<br/>Append-Only Official Vintages"]
  T1["Tier-1 Cross-Validation<br/>Market & EOD Price Feeds"] --> STORE
  T2["Tier-2 Secondary Feeds<br/>Options, ETF Flows, Sentiment"] --> STORE
  STORE --> L1["Layer 1: Master Compass v2<br/>Pillars A-F + Dalio v2"]
  STORE --> L1B["Layer 1B: Daily Pulse<br/>JK Shock + Repo Plumbing"]
  STORE --> L2["Layer 2: IMPACT 39 Assets<br/>14 Core + 25 G8 FX Pairs"]
  STORE --> L2B["Layer 2B: Shapley R2 D=0<br/>+ Fast Daily Bias 1-5D"]
  L1 --> UI["watch.srikresna.tech<br/>Interactive Terminal"]
  L1B --> UI
  L2 --> UI
  L2B --> UI
  STORE -. "Strict PIT Backtest<br/>1973-2026" .-> WIKI["research.srikresna.tech<br/>Quantitative Research Wiki"]
```

## Four Strictly Separated Analytical Layers

### Layer 1 · Master Compass v2 (Pillars A–F + Dalio Quadrant v2)

**Analytical Role:** Measures the aggregate US macro backdrop on a −2 to +2 scale and maps the economic regime onto 4 Growth × Inflation quadrants.

```text
Regime Score = clip(Σ(W_k · z_k) / ΣW_k, −2, +2); every sub-factor is winsorized at ±3σ prior to aggregation.
```

**Design Rationale:** Higher combined weight on Pillars A and B (40%) follows AQR and Federal Reserve FCI-G findings that real discount rates and policy curves lead growth and credit cycles. The Dalio Quadrant Y-axis uses signed heat_z (+ above 2%, − below 2%) so deflation is never confounded with overheating.

:::caution[Empirical Boundary]
Empirical boundary: never use the Risk-On/Risk-Off Master Compass directly for XAUUSD direction (1979–2026 backtest Sharpe −0.08). Gold requires IMPACT XAUUSD, DEFLATION quadrant context, and FEDBOARD:EBP.
:::

**References:**
- Ilmanen, Maloney & Ross (2014), 'Exploring Macroeconomic Sensitivities', Journal of Portfolio Management 40(3)
- Ajello, Cavallo, Favara, Peterman, Schindler & Sinha (2023), 'A New Index to Measure U.S. Financial Conditions', FEDS Notes
- Bridgewater All Weather Framework (Growth × Inflation 4-Quadrant Matrix)

### Layer 2 · IMPACT Context Score (14 Cross-Asset Symbols)

**Analytical Role:** Combines asset-specific macro, institutional flow (COT, CME VOI/CVOL/Options, FINRA, Spot ETF, PBoC), and NLP sentiment drivers into a −100 to +100 score (TAILWIND ≥ +20, HEADWIND ≤ −20, MIXED in between).

```text
Score = round((Σ(impact_i · weight_i) / Σ(weight_i)) · 100), with impact_i ∈ {−1, 0, +1}; asymmetric guards carry weight=0 in calm regimes to avoid constant drift.
```

**Design Rationale:** Each asset reacts to distinct macro channels (USDJPY responds to US−JP 2Y spreads and MOVE; crypto responds to G3 USD liquidity and 3-month FCI-G impulse; US indices respond to VXN/VIX and options PCR). Calibration I-075 aligned weights to 1973–2026 PIT evidence and dropped ablation-negative drivers.

:::caution[Empirical Boundary]
A high positive score reflects factor confluence, not a guaranteed win. For crypto, follow the active RQ-03 PIT risk layer (20d √252 40% target-vol scale, Pillar F/G3 veto, HEADWIND = cash or ≤ 0.25× short) cutting MaxDD from 82–85% to 30–45%; for precious metals, respect the RQ-02 Long-biased defensive overlay and Phase 1 sample maturity.
:::

**References:**
- ΦARK WATCH Empirical PIT Calibration Backtest (1973–2026, I-074 & I-075)
- Gilchrist & Zakrajšek (2012), 'Credit Spreads and Business Cycle Fluctuations', American Economic Review 102(4)
- Favara, Gilchrist, Lewis & Zakrajšek (2016), 'Updating the Recession Risk and the Excess Bond Premium', FEDS Notes

### Layer 1B · Daily Policy & Liquidity Pulse (Daily)

**Analytical Role:** Tracks daily monetary policy shocks (FedWatch Δ1d/Δ5d, pure 2Y expectations DGS2 − ACMTP02, 1Y−3M front-end path, and Jarociński–Karadi daily shock regimes) alongside a daily funding-price thermometer and conditional cash-drain monitor (SOFR−IORB, P99−P1 dispersion, TGCR−BGCR, SRF, OFR DVP bilateral repo, PDFTR-USTET fails, MOVE, EUR/USD xccy, and 5-business-day Treasury settlement calendar).

```text
JK Shock 60d z(ΔDGS2, ΔES1, ΔT10YIE, ΔDFII10); Plumbing Status ∈ {ABUNDANT, WATCH, TIGHTENING, ACUTE_SCARCITY}; Cash-Drain Flag = (ONRRP < $150B) ∧ FundingTight ∧ (Settle5BD ≥ $50B ∨ NetIssuance5D ≥ $25B).
```

**Design Rationale:** Monthly/weekly macro pillars react slowly to abrupt FOMC repricing or bilateral repo scarcity. Layer 1B surfaces daily policy and plumbing telemetry while keeping Master Compass v2 (6-Pillar Compass model) locked.

:::caution[Empirical Boundary]
Daily shock regimes and plumbing statuses are contextual diagnostics, not automated trade triggers. The cash-drain flag activates only conditionally when ON RRP buffers are low and funding prices tighten.
:::

**References:**
- Jarociński & Karadi (2020), 'Deconstructing Monetary Policy Surprises', AEJ: Macroeconomics 12(2)
- Office of Financial Research (OFR) Short-Term Funding Monitor (Cleared Bilateral DVP Repo)
- Lopez-Salido & Vissing-Jorgensen (2023), 'Reserve Demand, Interest Rate Control, and Quantitative Tightening'

### Layer 2B · Active Macro Drivers (Exact Shapley R²) & Fast Daily Bias (1–5D)

**Analytical Role:** Strictly separates contemporaneous D=0 diagnostics (Exact Shapley R² + 18d half-life EWMA standardized beta, using lag-0 daily DXY and excluding own-asset vol like VIX on indices / GVZ on gold) from Fast Daily Bias (1–5D) built solely from persistent/conditional state variables.

```text
φ_i = Σ_{S⊆F\{i}} [|S|!(K−|S|−1)!/K!] · (R²_w(S∪{i}) − R²_w(S)); Fast Bias (1–5D) = round(Σ(impact_i · w_i)/Σw_i · 100).
```

**Design Rationale:** D=0 attribution answers 'what is moving the asset right now', whereas 1–5D directional bias must come strictly from persistent/conditional state variables (JK shock, FedWatch Δ1d/Δ5d, DXY Δ5d, 2Y spread Δ5d, SOFR−IORB scarcity, Spot ETF 5d, CME VOI/CVOL, News Radar, and credit/liquidity-conditioned gold geo/energy channel per BIS WP 1380).

:::caution[Empirical Boundary]
Strictly separated from the calibrated 20D swing score (I-075..I-082). PIT validation (D=0 & D+1, HAC, BH-FDR) in PIT backtest framework prevents live-vs-research drift.
:::

**References:**
- Lindeman, Merenda & Gold (1980) / Shapley (1953) Exact R² Decomposition
- BIS Working Papers No. 1380 (Gold Safe-Haven Conditioning under Credit/Liquidity Regimes)
- ΦARK WATCH I-083 Layer 1B & Layer 2B Architecture

## Next Reading Paths

- [Master Compass v2 & Dalio Quadrant](/models/master-compass/): Pillar A–F equations and weights
- [Macro Foundations Curriculum](/start-here/explained/00-overview/): Zero-to-one educational guide covering Blocks A–I and EOD provenance
- [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/): Asset-specific scoring (14 core + 25 G8 FX pairs) and risk overlays
- [Institutional Quant Workbench](/quant/analogues-pit/): Historical Regime Analogues, GFEVD Spillover, BSADF, BIS-105 FX, Seasonality, GLI, & Event-Study CAR
- [Institutional Desks (5 Desks)](/desks/treasury-plumbing/): Treasury Plumbing, Global Dollar, G8 FX & Central Banks, Crypto Institutional, & Physical Commodities
- [Empirical PIT Results (1973–2026)](/backtest/results/): Verified Sharpe, IC, HAC, and BH-FDR evidence
- [Complete Glossary](/glossary/): Definitions for all 128 system terms
- [Open Today's Overview in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)
