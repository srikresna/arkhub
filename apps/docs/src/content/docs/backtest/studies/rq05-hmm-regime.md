---
title: "PIT Quantitative Research Study: RQ-05: Out-of-Sample Test of 3-State Gaussian HMM vs. Primary Compass v2"
description: "2010–2026 out-of-sample PIT evaluation of 3-state GaussianHMM resulting in production rejection."
sidebar:
  order: 4
---

:::note[Empirical Study Note]
This point-in-time study report presents verified historical evaluation results free of look-ahead bias.
:::

**Date:** 2026-12-02
**PIT Engine:** HMM PIT study & calibration backtest engine (point-in-time framework, strictly filtered forward probability $P(S_t \mid x_{1:t})$, monthly expanding PIT refit, without *smoothed look-ahead*)
**Production Code Status:** **NOT ACTIVATED (REJECTED FOR PRODUCTION)**: the pillar signal module remains intact.

---

## Executive Summary & Pass Gate Verdicts

| Aspect | Result | Verdict |
|---|---|---|
| **Data Depth Audit (`PHILLY:ADS`)** | Only `16` realtime rows (`2026-08-22.. 2026-11-21`) in the production database: **fails depth-gate F0 (`2005+`)**. | **BLOCKED (literal 5-feature); tested 3 variants 2005–2026** |
| **RQ-05 Pass Gate** (`ΔSharpe OOS ≥ +0.10` or `MaxDD reduction ≥ 10%` over Primary Compass v2 across `≥ 3/5` major assets at `D=0` & `D+1`) | **0 of 12 combinations** (3 feature sets × 4 strategy modes) passed the `≥ 3/5` assets gate (maximum `2/5`). | **FAIL / REJECTED** |
| **US Equity Performance (`ES1`, `NQ1`)** | Standalone HMM posted negative Sharpe (`ES1 −0.284` to `−0.732` `p=0.030`; `NQ1 −0.258` to `−0.674`, MaxDD `58–70%`), and every HMM overlay degraded Primary Compass v2 Sharpe (`ES1 +0.212 → −0.128..+0.056`, `NQ1 +0.381 → −0.007..+0.163`). | **MATERIAL DEGRADATION** |
| **Diagnostic Gate E2 (HMM methodology note §8`)** | Agreement vs. Compass only `44.3%–61.2%` (target `≥ 70%`); refit stability `corr > 0.80` only `71.7%–77.0%` of months (mean `0.744–0.826`); `40–43` episodes of 3-consecutive-month drops in OOS log-likelihood. | **FAIL E2** |

---

## 1. Test Design & Anti-Look-Ahead Audit

1. **Data-Depth Audit:**
   - `PHILLY:ADS` only has `16` rows (`2026-08-22..2026-11-21`). Therefore, the study ran three full variants over `2005-01-07..2026-12-01` with a 5-year *burn-in* (`2005–2009`, capturing the 2008–2009 GFC in initial training) and out-of-sample evaluation **`2010-01-04.. 2026-12-01`** (`n = 4,238` US business days, `204` monthly refits):
     - **`spec_4f_no_ads`:** Exact 4 features from the RQ-05 specification available since 2005 (`FRED:CFNAI`, `FRED:T10Y3M`, `FRED:VIXCLS`, `EODHD:CMDI`).
     - **`surrogate_5f_icsa`:** 5 features using `FRED:ICSA` (weekly jobless claims, one of the core components of the ADS index) replacing `PHILLY:ADS`.
     - **`tier2_6f_usd`:** 5 features + dollar momentum `FRED:DTWEXBGS` (`Δ20d`, Tier-2 HMM methodology note §5.2`).
2. **PIT & Anti-Leakage Protocol:**
   - All features were pulled via point-in-time framework (respecting ALFRED `first-print` vintages and official publication lag schedule: `CFNAI +60d`, `CMDI +21d`, `ICSA +5d`, `T10Y3M/VIXCLS 0d`).
   - Strictly causal 5-year rolling standardization (`window=1260`, `min_periods=252`, `ddof=0`, clip `±5σ`).
   - Each month (`204/204` converged), `DiagGaussianHMM` (`K=3`, diagonal covariance, variance-ordered `0=CALM`, `1=MID`, `2=STRESS`) was refit strictly on $X[t \le t_m]$ (multi-seed `(1, 7, 42)` at start and every 12 months, monthly warm-start).
   - Daily probabilities $P(S_t \mid x_{1:t})$ were computed using an *exact forward filter* with frozen parameters from $t_m \le t$ (verified by automated verification checks: mutating future data produces `0.0` bit-exact change).

---

## 2. Stability & Crisis Detection Diagnostics (`2010-01-04.. 2026-12-01`)

| Variant | Converged Refits | Median / Mean Refit Corr (`% > 0.80`) | OOS LL Mean (`3-step drops`) | Compass Agreement | COVID-19 Peak `P(STRESS)` (First `≥ 0.50`) | 2022 Peak `P(STRESS)` | Final Expected Duration `[CALM, MID, STRESS]` | Final Stationary Distribution |
|---|---:|---:|---:|---:|---|---:|---|---|
| `spec_4f_no_ads` | `204/204` | `0.9865` / `0.8259` (`77.0%`) | `−4.8418` (`43`) | `61.2%` | `1.000` (`2020-03-18`) | `1.000` | `[117.8d, 110.0d, 59.4d]` | `[27.9%, 46.2%, 25.9%]` |
| `surrogate_5f_icsa` | `204/204` | `0.9896` / `0.7679` (`73.2%`) | `−5.9564` (`40`) | `51.9%` | `1.000` (`2020-03-19`) | `1.000` | `[105.3d, 151.5d, 76.1d]` | `[35.9%, 42.9%, 21.2%]` |
| `tier2_6f_usd` | `204/204` | `0.9777` / `0.7435` (`71.7%`) | `−7.3285` (`43`) | `44.3%` | `1.000` (`2020-02-27`) | `1.000` | `[144.9d, 198.1d, 92.2d]` | `[35.4%, 44.0%, 20.6%]` |

**Root Cause of Structural Failure:** During the COVID-19 crisis, `spec_4f_no_ads` and `surrogate_5f_icsa` only crossed `P(STRESS) ≥ 0.50` on **March 18–19, 2020** (3 trading days before the March 23, 2020 S&P 500 bottom!) and then stayed sticky (`59–92` business days), thereby vetoing or shorting the entire V-shaped recovery phase. Furthermore, inter-refit correlation dropped below `0.80` in `23%–28%` of months due to shifting variance cluster boundaries.

---

## 3. Out-of-Sample Comparison vs. Primary Compass v2 (`20d`, `D=0`, `2010–2026`)

### 3.1 Variant `spec_4f_no_ads` (`CFNAI, T10Y3M, VIXCLS, CMDI`)

| Asset | Compass v2 Baseline (Sh / `hac_p` / MDD) | HMM Standalone (Sh / `hac_p` / MDD) | Compass + Stress Veto `P≥0.60` (Sh / MDD) | Compass + HMM Agree (Sh / `hac_p` / MDD) | Compass × `(1−P_stress)` (Sh / MDD vs. `cMDD`) |
|---|---|---|---|---|---|
| **`ES1`** | `+0.212` (`0.490` / `34.4%`) | `−0.284` (`0.285` / `58.3%`) | `−0.018` (`34.5%`) | `−0.112` (`0.745` / `37.6%`) | `+0.023` (`33.6%` vs. `28.8%`) |
| **`NQ1`** | `+0.381` (`0.215` / `46.1%`) | `−0.258` (`0.325` / `65.8%`) | `+0.163` (`46.1%`) | `+0.075` (`0.826` / `45.6%`) | `+0.158` (`45.9%` vs. `39.2%`) |
| **`XAUUSD`** | `−0.051` (`0.868` / `44.0%`) | `+0.228` (`0.398` / `38.6%`) | `−0.083` (`44.8%`) | `−0.106` (`0.756` / `45.5%`) | `+0.152` (`30.2%` vs. `38.0%`) |
| **`BTCUSD`** | `+0.618` (`0.064` / `92.5%`) | `+0.552` (`0.079` / `98.3%`) | `+0.539` (`92.5%`) | `+0.556` (`0.133` / `92.5%`) | `+0.529` (`92.5%` vs. `87.0%`) |
| **`DXY`** | `+0.134` (`0.655` / `15.7%`) | `+0.253` (`0.358` / `27.0%`) | `+0.200` (`15.7%`) | `+0.561` (`0.088` / `7.4%`) | `+0.044` (`14.0%` vs. `13.0%`) |

### 3.2 Variant `surrogate_5f_icsa` (`ICSA, CFNAI, T10Y3M, VIXCLS, CMDI`)

| Asset | Compass v2 Baseline | HMM Standalone | Compass + Stress Veto | Compass + HMM Agree | Compass × `(1−P_stress)` (vs. `cMDD`) |
|---|---|---|---|---|---|
| **`ES1`** | `+0.212` (`34.4%`) | **`−0.732` (`p=0.030` / `61.2%`)** | `−0.012` (`34.1%`) | `−0.088` (`36.3%`) | `−0.009` (`33.9%` vs. `30.9%`) |
| **`NQ1`** | `+0.381` (`46.1%`) | **`−0.674` (`p=0.046` / `70.0%`)** | `+0.162` (`46.1%`) | `+0.138` (`41.4%`) | `+0.120` (`48.6%` vs. `41.8%`) |
| **`XAUUSD`** | `−0.051` (`44.0%`) | `+0.219` (`27.5%`) | `−0.078` (`44.5%`) | `−0.119` (`45.9%`) | `+0.033` (`37.8%` vs. `41.9%`) |
| **`BTCUSD`** | `+0.618` (`92.5%`) | `+0.130` (`99.6%`) | `+0.525` (`92.5%`) | `+0.537` (`92.5%`) | `+0.515` (`92.5%` vs. `89.3%`) |
| **`DXY`** | `+0.134` (`15.7%`) | `+0.590` (`p=0.094` / `12.4%`) | `+0.204` (`15.7%`) | `+0.593` (`p=0.068` / `7.1%`) | `+0.056` (`15.1%` vs. `14.0%`) |

### 3.3 RQ-05 Gate Verdict Summary (Across All 3 Variants, `D=0` & `D+1`)

| Variant | Best Mode | Passing Assets (`ΔSh ≥ +0.10` ∨ `MDD ≥ 10%`) `D=0` / `D+1` | Gate `≥ 3/5` |
|---|---|---:|---|
| `spec_4f_no_ads` | `hmm_standalone` (`XAUUSD`, `DXY`) | `2/5` / `2/5` | **FAIL** |
| `surrogate_5f_icsa` | `hmm_standalone` (`XAUUSD`, `DXY`) | `2/5` / `2/5` | **FAIL** |
| `tier2_6f_usd` | `compass_hmm_agree` / `stress_scale` (`BTCUSD`, `DXY`/`XAUUSD`) | `2/5` / `2/5` | **FAIL** |

---

## 4. Operational Conclusions

1. **Keep HMM Rejected in Production (`REJECTED_OOS_FAIL`):** The 3-state Gaussian HMM fails both the RQ-05 gate and the E2 gate (HMM methodology note §8`). It enters late during rapid shocks, stays overly persistent during recoveries, sharply degrades US equity index Sharpe ratios, and underperforms transparent rule-based gates (`Primary Compass v2`, `Dalio Quadrants v2`, `FEDBOARD:EBP ≥ +0.50`, and `RQ-03` `Pillar F + G3 + Vol-Scaling 40%`).
2. **Only Minor Positive Note:** `compass_hmm_agree` improved `DXY` (`+0.134 → +0.403..+0.593`, MDD `15.7% → 6.8%–7.4%`), but `hac_p > 0.068` and it occurred in only 1/5 assets, which does not justify the complexity of 44 non-transparent parameters.
3. **Prerequisites if Reopened in the Future:** Requires historical historical coverage of `PHILLY:ADS` (1960–2026) and a redesigned regime model (e.g., a 2-state Markov-switching model specifically for expansion/recession), rather than a 3-state GaussianHMM on daily volatility z-scores.
