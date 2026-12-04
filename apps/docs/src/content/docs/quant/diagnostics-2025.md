---
title: "Structural Diagnostics: BSADF Explosiveness, Gold Paradox & BIS-105 FX"
description: "Phillips-Shi-Yu (2015) BSADF explosiveness monitor with finite-sample Monte Carlo critical values, Gold-Equity Safe-Haven Paradox taxonomy, and BIS Bulletin 105 FX Hedge-Ratio Rebalancing diagnostics."
sidebar:
  order: 3
---

Conventional linear macro models can break down during rare structural episodes: parabolic commodity rallies, simultaneous stock-and-gold surges, or dollar selloffs despite wide US interest-rate advantages. The **Structural Diagnostics** module implements three peer-reviewed econometric monitors designed specifically for these non-linear regimes.

[Open Structural Diagnostics in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)

## 1. Phillips–Shi–Yu (2015) BSADF Explosiveness Monitor

Detects whether an asset's price series has crossed from a standard random walk (unit root) into a **mildly explosive bubble or parabolic acceleration regime** in real time, without waiting for a crash to confirm it in hindsight.

$$
\text{BSADF}_{r_2}(r_0) = \sup_{r_1 \in [0,\, r_2 - r_0]} \text{ADF}_{r_1}^{r_2}, \qquad \text{GSADF}(r_0) = \sup_{r_2 \in [r_0,\, 1]} \text{BSADF}_{r_2}(r_0)
$$

### Finite-Sample Monte Carlo Critical Values

Asymptotic approximations or ad-hoc linear thresholds distort finite-sample bubble detection. ΦARK WATCH calibrates critical values via deterministic **finite-sample Monte Carlo random-walk simulations** matching exact window length (`T`) and minimum window fraction (`r_0`), separating two distinct statistical questions:

1. **Pointwise 95% BSADF Critical Value (Date-Stamping)**: Identifies the exact start and end dates of an explosive phase once an episode is underway.
2. **Family-Wise 95% GSADF Critical Value (Global Significance)**: Controls the family-wise false-positive rate at 5% across the entire historical sequence so ordinary trend rallies are not mislabeled as structural bubbles.

:::note[Data Provenance Badge]
When live pre-computed BSADF series are displayed, the terminal renders full finite-sample Monte Carlo critical bands. If an instrument falls back to client-side proxy estimation, the interface displays an explicit `PROXY` badge so analysts always know the exact provenance of the statistic.
:::

## 2. Gold–Equity Safe-Haven Paradox (`CO_MOVING` vs `EXPLOSIVE_PARADOX`)

Historically, gold acted primarily as a counter-cyclical hedge against equity selloffs and falling real yields. During 2024–2026, sovereign reserve diversification, fiscal debt concerns, and momentum inflows repeatedly drove gold and US equities higher *together*.

To prevent conflicting readings across panels, ΦARK WATCH enforces a unified three-state taxonomy combining the 60-day Gold–S&P 500 correlation (`ρ_60d`) with the gold PSY BSADF test:

| State | Quantitative Condition | Economic Interpretation | Swing Risk Implication |
|---|---|---|---|
| **`NORMAL`** | `ρ_60d(XAUUSD, ES1) < +0.30` and BSADF non-explosive | Gold behaves independently or negatively versus equities | Standard safe-haven diversification holds |
| **`CO_MOVING`** | `ρ_60d(XAUUSD, ES1) ≥ +0.30` and BSADF non-explosive | Gold and equities rally together on shared liquidity or debasement flows | Reduced hedge benefit during equity dips, but orderly trend structure |
| **`EXPLOSIVE_PARADOX`** | `ρ_60d(XAUUSD, ES1) ≥ +0.30` AND gold BSADF breaches 95% explosive threshold | Simultaneous positive equity correlation plus statistically explosive price acceleration | Elevated air-pocket and snap-reversal risk; tighten trailing risk and avoid chasing |

## 3. BIS Bulletin 105 FX Hedge-Ratio Rebalancing Diagnostic

Inspired by **Bank for International Settlements Bulletin No. 105 (2025)**, this diagnostic explains why the US dollar can weaken sharply even when US 2-year Treasury yields remain far above German, Japanese, and UK peers.

### Analytical Inputs

1. **ICE-Weighted 2Y Sovereign Yield Spread Basket**:
   $$
   \text{Spread}_{2Y,\text{ICE}} = 0.693\,(y_{2Y,\text{US}} - y_{2Y,\text{DE}}) + 0.164\,(y_{2Y,\text{US}} - y_{2Y,\text{JP}}) + 0.143\,(y_{2Y,\text{US}} - y_{2Y,\text{UK}})
   $$
   Weights mirror the major currency share of the ICE US Dollar Index (`DXY`).
2. **Equity Volatility Stress (`VIX`)**: Captures shifts in global portfolio risk budgets that prompt foreign pension funds and insurers holding US assets to raise FX hedge ratios.
3. **Exact Covered Interest Parity (CIP) EUR/USD Cross-Currency Basis**:
   $$
   b_{\text{CIP}} = \left(\frac{\frac{(1 + r_{\text{US}}\tau)\,S}{F_{\text{actual}}} - 1}{\tau} - r_{\text{EU}}\right) \times 10{,}000 \text{ bps}
   $$
   Computed using matched spot-to-IMM accrual strips so negative basis (`b_CIP < 0`) strictly reflects genuine offshore USD funding scarcity (`F_actual > F_cip`) with zero curve-leg mismatch.

```mermaid
flowchart TD
  IN["Inputs: ICE 2Y Spread Basket<br/>+ DXY 20D Move + VIX + Exact CIP Basis"] --> CHK{"Is DXY Diverging<br/>From ICE 2Y Spread?"}
  CHK -- "Aligned with 2Y Carry" --> RATE["RATE_DRIVEN<br/>Traditional Interest-Rate Transmission"]
  CHK -- "DXY Falling Despite Wide US Carry<br/>+ Elevated VIX / Hedging Stress" --> HEDGE["HEDGE_REBALANCING<br/>Foreign Portfolio USD Forward Selling"]
  CHK -- "No Material Divergence" --> NEUT["NEUTRAL<br/>Balanced FX Flow Regime"]
```

### Regime Taxonomy

- **`HEDGE_REBALANCING`**: Foreign institutional asset managers are actively selling USD forward to hedge existing US equity/bond holdings. Dollar weakness can persist independently of near-term Fed repricing.
- **`RATE_DRIVEN`**: DXY tracks the ICE-weighted 2Y yield differential normally; standard [IMPACT Matrix](/models/impact-matrix/) FX carry drivers operate cleanly.
- **`NEUTRAL`**: Neither carry momentum nor institutional hedging flows dominate near-term FX direction.

## 4. Related References & Terminal Links

- **Glossary**: [`bsadf_explosiveness`](/glossary/bsadf_explosiveness/) · [`fx_hedge_rebalancing`](/glossary/fx_hedge_rebalancing/) · [`xccy_basis`](/glossary/xccy_basis/)
- **Companion Workbench**: [Cross-Asset Correlation & Systemic Risk](/quant/cross-asset-systemic/) · [14-Asset IMPACT Matrix](/models/impact-matrix/)
- **Live Tool**: [Launch Structural Diagnostics in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)
