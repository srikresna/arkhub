---
title: "Layers 1B & 2B: Daily Pulse, Exact Shapley R² & Fast Bias 1–5D"
description: "Daily Policy & Liquidity Pulse (Jarociński–Karadi shock, OFR DVP repo, conditional 5BD cash-drain), contemporaneous Exact Shapley R² attribution, and Fast Daily Bias 1–5D."
---

## Layer 1B · Daily Policy & Liquidity Pulse

Tracks daily monetary policy shocks (FedWatch Δ1d/Δ5d, pure 2Y expectations DGS2 − ACMTP02, 1Y−3M front-end path, and Jarociński–Karadi daily shock regimes) alongside a daily funding-price thermometer and conditional cash-drain monitor (SOFR−IORB, P99−P1 dispersion, TGCR−BGCR, SRF, OFR DVP bilateral repo, PDFTR-USTET fails, MOVE, EUR/USD xccy, and 5-business-day Treasury settlement calendar).

```mermaid
flowchart LR
  IN["Daily Market & Repo Inputs<br/>FedWatch, DGS2, ES1, SOFR-IORB, OFR DVP"] --> L1B["Layer 1B: Daily Pulse<br/>JK Shock (60d) + Repo Plumbing"]
  IN --> D0["Layer 2B (D=0 Contemporaneous)<br/>Exact Shapley R2 (half-life 18d)"]
  IN --> D15["Layer 2B (1-5D Persistent State)<br/>Fast Daily Bias (-100 to +100)"]
  D0 -. "Strict Isolation:<br/>Never leaked to 1-5D" .-> D15
```

### 1. Daily Policy Pulse & Jarociński–Karadi Shock Classification (60d)

Tracks daily monetary repricing without altering Master Compass v2 weights: FedWatch `Δ1d` / `Δ5d`, pure 2Y expectations (`DGS2 − ACMTP02`), front-end slope (`1Y − 3M`), and 60-day standardized co-movement of `ΔDGS2`, `ΔES1`, `ΔT10YIE`, and `ΔDFII10` following Jarociński & Karadi (2020).

| Daily Regime | ΔDGS2 | ΔES1 | Economic Meaning |
|---|---|---|---|
| `MONETARY_HAWKISH` | `+` (`z ≥ +0.75`) | `−` (`z ≤ −0.50`) | Pure hawkish policy tightening shock (`z_DFII10 ≥ z_T10YIE`); real rates rise while equities sell off |
| `DOVISH_EASING` | `−` (`z ≤ −0.75`) | `+` (`z ≥ +0.50`) | Pure dovish easing shock; front-end yields fall while equities rally |
| `GROWTH_UP` | `+` (`z ≥ +0.50`) | `+` (`z ≥ +0.50`) | Positive growth and demand surprise lifting both yields and equities simultaneously |
| `INFLATION_SUPPLY` | `+` / `0` (`z_T10YIE ≥ +0.75..1.0`) | `−` (`z ≤ −0.35`) | Supply-side inflation shock where breakevens outpace real yields while equities fall |
| `RISK_OFF_FLIGHT` | `−` (`z ≤ −0.50`) | `−` (`z ≤ −0.50`) | Flight-to-safety or growth scare pulling both yields and equities lower |
| `QUIET` | `|z| < 0.75` | `|z| < 0.75` | No statistically significant daily shock across 2Y yields, breakevens, or equities |

### 2. Daily Liquidity Plumbing & Conditional 5BD Cash-Drain

Monitors daily funding-price scarcity across `SOFR − IORB`, rate dispersion (`P99 − P1`), `TGCR − BGCR`, Standing Repo Facility (`SRF`), Tier-0 Office of Financial Research cleared bilateral repo (`OFR:REPO_DVP_RATE`, `OFR:REPO_DVP_VOL`), primary dealer settlement fails (`PDFTR-USTET`), `MOVE`, `EUR/USD` cross-currency basis, and the 5-business-day Treasury auction settlement calendar.

$$
\text{CashDrainFlag} = (\text{ONRRP} < 150\text{B}) \land \text{FundingTight} \land \bigl(\text{Settle}_{5\text{BD}} \ge 50\text{B} \lor \text{NetIssuance}_{5\text{D}} \ge 25\text{B}\bigr)
$$

- **Plumbing States**: `ABUNDANT`, `WATCH`, `TIGHTENING`, `ACUTE_SCARCITY`.
- **Glossary Links**: [`daily_policy_pulse`](/glossary/daily_policy_pulse/), [`jk_daily_shock`](/glossary/jk_daily_shock/), [`daily_liquidity_pulse`](/glossary/daily_liquidity_pulse/), [`ofr_dvp_repo`](/glossary/ofr_dvp_repo/).

## Layer 2B · Strict Separation of D=0 Attribution vs 1–5D Directional Bias

Strictly separates contemporaneous D=0 diagnostics (Exact Shapley R² + 18d half-life EWMA standardized beta, using lag-0 daily DXY and excluding own-asset vol like VIX on indices / GVZ on gold) from Fast Daily Bias (1–5D) built solely from persistent/conditional state variables.

### 1. Active Macro Drivers Now (Exact Shapley R² · D=0)

Decomposes contemporaneous variance explained (`R²`) across up to `K ≤ 7` daily macro factor returns using EWMA weighting (`half-life = 18` trading days, minimum `25` observations, maximum `90` observations) with `1e-6` ridge regularization. Exact Shapley values guarantee non-negative shares summing cleanly to total `R²` even when factors are correlated.

$$
\phi_i = \sum_{S \subseteq F \setminus \{i\}} \frac{|S|!\,(K - |S| - 1)!}{K!}\Bigl(R^2_w(S \cup \{i\}) - R^2_w(S)\Bigr), \qquad w_a = 2^{-a / 18}
$$

| Target Asset | Excluded Own-Asset Factor | Reason |
|---|---|---|
| `ES1`, `US500`, `NQ1`, `YM1` | `vix_vol` | Prevents tautological equity-index volatility self-explanation |
| `XAUUSD`, `XAGUSD` | `gvz_vol` | Prevents gold implied vol from dominating precious-metals R² |
| `CL1`, `BZ1` | `oil_cl1` | Prevents crude price self-regression |
| `DXY` | `dxy_daily` | Prevents DXY self-regression |

### 2. Fast Daily Bias (1–5D)

Constructed strictly from persistent and conditional state variables (`JK shock`, `FedWatch Δ1d/Δ5d`, `DXY Δ5d`, `2Y spread Δ5d`, `SOFR − IORB` scarcity, `Spot ETF 5d`, `CME VOI/CVOL`, `News Radar`, and credit/liquidity-conditioned gold geopolitical/energy channel per BIS WP 1380). Contemporaneous D=0 Shapley shares are NEVER leaked into 1–5D directional bias.

:::caution[PIT Validation Status (2015–2026)]
Production PIT backtest (2015–2026, n=3,231 days, 5d horizon) confirms moderate positive fast_daily_bias in EURUSD (D0 +0.49, p=0.046), USDJPY (D0 +0.44 / D1 +0.18), HG1 (D0 +0.33 / D1 +0.23), XAUUSD (D0 +0.23 / D1 +0.25), BZ1 (+0.25 / +0.20), and YM1 (+0.21 / +0.19), with fdr_p > 0.05 across all 14 assets: confirming its role as daily directional context rather than a mechanical execution signal.
:::

See full 14-asset 1–5D PIT table on [Backtest Results](/backtest/results/), explore glossary pages [`active_drivers_shapley`](/glossary/active_drivers_shapley/) & [`fast_daily_bias`](/glossary/fast_daily_bias/), or inspect live telemetry on [Liquidity Plumbing ↗](https://watch.srikresna.tech/?page=liq_plumbing) & [Policy Rates ↗](https://watch.srikresna.tech/?page=macro_rates).
