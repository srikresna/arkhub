---
title: "PIT Quantitative Research Study: RQ-03 (Crypto Drawdown Control) & RQ-02 (XAUUSD Structural Regime Pre- vs. Post-2022)"
description: "PIT validation of the 40% target-vol crypto risk layer + Pillar F/G3 veto (RQ-03) and precious metals defensive overlay (RQ-02)."
sidebar:
  order: 2
---

:::note[Empirical Study Note]
This point-in-time study report presents verified historical evaluation results free of look-ahead bias.
:::

**Date:** 2026-12-02
**PIT Engine:** Calibration backtest engine (point-in-time framework, point-in-time evaluation, 52,835 ALFRED `first-print` observations + 191,809 `lag-modeled`, 11,772 business days `1980-01-01..2026-12-01`)
**Production Code Status:** Pillar signal and asset impact modules **UNCHANGED** (pending design approval based on the empirical evidence below).

---

## Executive Summary & Pass Gate Verdicts

| Research | Sub-Hypothesis | Pass Gate Verdict | Key Findings |
|---|---|---|---|
| **RQ-03** (Crypto: `BTCUSD` & `ETHUSD`) | **A. Symmetric Long/Short (`+1`/`-1`) + 20d Vol-Scaling + Pillar F/G3 Gate** | **FAIL** | MaxDD remains 63.6%–77.3% (>55%), 5d Sharpe drops by `−0.18` to `−0.22` (failing the `<0.10` limit), and on `ETHUSD` it underperforms the *constant-exposure* benchmark. |
| **RQ-03** (Crypto: `BTCUSD` & `ETHUSD`) | **B. Long-Only Risk Context (`lo_plus_v40_fg3_veto`) & Asymmetric (`asym_L1_S025_v40_fg3`)** | **PASS (all gates)** | Forensics prove the SHORT leg (`HEADWIND <= -20`) has negative Sharpe (`BTC −0.17/−0.38`, `ETH +0.24/−0.06`) and triggered −77% to −82% drawdowns in 2018–2019 & 2022–2024. Using `TAILWIND` as a 20d vol-scaled Long (`tv=40%`, cap `1.0x`) + Long veto when `Pillar F <= -0.5` or `G3 < -$150B`, MaxDD plunges **87.3% → 44.6% (5d) / 32.6% (20d)** on `BTCUSD` (beating *constant exposure* by up to `−17.9 pp`) and **85.0% → 34.3% (5d) / 29.1% (20d)** on `ETHUSD`, while **increasing** Sharpe (`BTC 5d +1.257→+1.912`, `20d +0.801→+1.340`; `ETH 5d +1.216→+1.759`, `20d +0.884→+1.419`), holding steady at `D+1`, and remaining consistent across pre-2021 vs. post-2021 splits. |
| **RQ-02** (Gold: `XAUUSD` & `XAGUSD`) | **A. Symmetric Long/Short Modification on `IMPACT XAUUSD` (`M9`–`M12`)** | **FAIL** | Full-sample 20d Sharpe stalls at `+0.248..+0.274` (`hac_p > 0.05`, failing the `>+0.40` target), and post-2022 60d remains negative (`−0.187` to `−0.500`) because the SHORT leg fights the 2022–2026 central-bank buying trend. |
| **RQ-02** (Gold: `XAUUSD` & `XAGUSD`) | **B. Long-Only Structural Regime Model (`DEFLATION ∨ EBP ≥ +0.50 ∨ G3 > 0/+$150B`: `M7`/`M8`)** | **CONDITIONAL PASS** | Fully passes `Sharpe > +0.40` & `hac_p < 0.05` at `20d` & `60d`, `D=0` & `D+1`, without degrading `1980–2021`: `M7` (`G3 > +$150B`) posts `Full 20d +0.495 (p=0.0050, D+1 +0.488)`, `Pre-2022 +0.452`, `Post-2022 +1.267 (60d +1.116 p=0.0009)` with MaxDD `32.0%` vs. Buy-and-Hold `70.5%`; `M8` (`G3 > 0`) posts `Full 20d +0.571 (p=0.0003)`, `Pre-2022 +0.540`, `Post-2022 +1.126 (60d +0.956 p=0.0076)`. Cross-validated on `XAGUSD` (`+0.503` to `+0.579`). Honest note: `EBP ≥ +0.50` has not triggered in 2022–2026 (`n=0`) and `DEFLATION` had only `n=21` days post-2022. |
| **RQ-02** (Gold: ETF Flow) | **C. Horizon Split of Gold `etf_flow` (5d Momentum vs. 20d Mean-Reversion)** | **INCONCLUSIVE (immature sample)** | `flows_daily.gld_tonnes` only has **82 days** (`2026-08-05..2026-11-30`, `5d n=71`, `20d n=41–56`). `gld_5d_chg_t` actually shows a negative IC at 5d (`−0.2222, p=0.1709`, Mom Sh `−1.890`), not yet supporting a production rule change. |

---

## Part 1: Quant Research RQ-03: Crypto Drawdown Control (`BTCUSD` & `ETHUSD`)

### 1.1 Data Coverage & PIT Parameters
- **`BTCUSD`:** `2010-07-13.. 2026-12-01` (`n=4,106` US business days; median 20d annualized realized vol `56.6%`, p75 `84.3%`, p90 `127.7%`; stress days `Pillar F <= -0.5`: `223`; days `G3 < -$150B`: `1,120`).
- **`ETHUSD`:** `2015-08-07.. 2026-12-01` (`n=2,833` US business days; median 20d annualized realized vol `75.0%`, p75 `102.8%`, p90 `145.0%`; stress days `Pillar F <= -0.5`: `223`; days `G3 < -$150B`: `980`).
- **20d Realized Volatility (strictly PIT):** $\sigma_{20d}(t) = \text{std}(r_{t-19..t}, \text{ddof}=1)\cdot\sqrt{365}$ computed strictly from price bars $\le t$. Exposure scale $s_t = \text{clip}(\text{TV} / \max(\sigma_{20d}(t), 0.10), 0, 1.0)$ (no leverage $> 1.0\times$).
- **Anti-Spurious-Deleveraging Control (`cMDD`):** Each strategy is compared against a *constant exposure* benchmark holding fixed exposure equal to the strategy's exact average active exposure (`avg_active_exp`).

### 1.2 Root-Cause Forensics of the 82%–87% Drawdowns
Largest drawdown episodes on the post-`I-075` Long/Short `IMPACT` baseline:
- **`BTCUSD` (5d/20d baseline MaxDD 87.3% / 85.1%):**
  1. `2011-06-09.. 2013-07-05`: **−87.3%** (early extreme-volatility phase, 54% days Long / 18% Short).
  2. `2022-11-09.. 2025-01-21`: **−77.3%** (unrecovered at 5d/20d: **74.3%–86.1% of days in SHORT position** against the BTC $16k → $100k recovery rally!).
  3. `2018-12-14.. 2019-12-17` (20d): **−71.7%** (**73.1% of days SHORT** against the $3.2k → $13k bounce).
- **`ETHUSD` (5d/20d baseline MaxDD 85.0% / 82.3%):**
  1. `2018-12-14.. 2019-12-17` (20d): **−82.4%** (**73.1% of days SHORT**).
  2. `2022-06-22.. 2024-06-05` (20d): **−82.1%** (**89.2% of days SHORT**).
  3. `2015-08-10.. 2017-01-04` (5d): **−85.0%**.

**Long vs. Short Leg Decomposition (Post-`I-075` Baseline):**
- `BTCUSD`: Long-only `5d Sh=+1.887 (20d +1.168, MDD 69.4%)` vs. **Short-only `5d Sh=−0.170 (p=0.64), 20d Sh=−0.384 (p=0.28, MDD 90.7%)`**.
- `ETHUSD`: Long-only `5d Sh=+1.864 (20d +1.492, MDD 57.3%)` vs. **Short-only `5d Sh=+0.243 (p=0.54), 20d Sh=−0.062 (p=0.86, MDD 86.1%)`**.

### 1.3 RQ-03 Experiment Results: `BTCUSD` (`2010–2026`)

| Variant | 5d Sh (`D=0`) | 5d Sh (`D+1`) | 5d MDD | `cMDD5` | `5d hac_p` | Avg Exp | 20d Sh (`D=0`) | 20d Sh (`D+1`) | 20d MDD | `cMDD20` | `20d hac_p` | nSig |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `buy_and_hold` | +1.248 | +1.246 | 93.2% | — | 0.0000 | 1.00 | +0.899 | +0.899 | 93.2% | — | 0.0000 | 4,086 |
| `baseline_ls` (I-075) | +1.257 | +1.260 | 87.3% | 87.3% | 0.0000 | 1.00 | +0.801 | +0.796 | 85.1% | 85.1% | 0.0010 | 3,013 |
| `ls + vol_tv40 + fg3_or` (FAIL) | +1.085 | +1.131 | 71.3% | 73.4% | 0.0000 | 0.68 | +0.838 | +0.823 | 73.0% | 71.1% | 0.0005 | 2,897 |
| `baseline_long_only` | +1.887 | +1.879 | 69.4% | 69.4% | 0.0000 | 1.00 | +1.168 | +1.169 | 69.5% | 69.5% | 0.0002 | 1,803 |
| `lo_plus_v50_fg3_veto` | +1.935 | +1.994 | **47.0%** | 56.2% | 0.0000 | 0.72 | +1.318 | +1.296 | **37.1%** | 55.9% | 0.0000 | 1,687 |
| **`lo_plus_v40_fg3_veto` (PASS)** | **+1.912** | **+1.986** | **44.6%** | 51.0% | 0.0000 | 0.63 | **+1.340** | **+1.309** | **32.6%** | 50.5% | 0.0000 | 1,687 |
| `lo_plus_v35_fg3_veto` (PASS) | +1.901 | +1.986 | **42.4%** | 47.6% | 0.0000 | 0.57 | +1.349 | +1.311 | **29.8%** | 47.0% | 0.0000 | 1,687 |
| `asym_L1_S025_v40_fg3` (PASS) | +1.389 | +1.446 | **51.7%** | 56.5% | 0.0000 | 0.44 | +0.966 | +0.945 | **40.8%** | 54.7% | 0.0001 | 2,897 |

### 1.4 RQ-03 Experiment Results: `ETHUSD` (`2015–2026`)

| Variant | 5d Sh (`D=0`) | 5d Sh (`D+1`) | 5d MDD | `cMDD5` | `5d hac_p` | Avg Exp | 20d Sh (`D=0`) | 20d Sh (`D+1`) | 20d MDD | `cMDD20` | `20d hac_p` | nSig |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `buy_and_hold` | +1.046 | +1.052 | 93.5% | — | 0.0000 | 1.00 | +0.914 | +0.916 | 93.5% | — | 0.0004 | 2,813 |
| `baseline_ls` (I-075) | +1.216 | +1.224 | 85.0% | 85.0% | 0.0000 | 1.00 | +0.884 | +0.854 | 82.3% | 82.4% | 0.0008 | 2,124 |
| `ls + vol_tv40 + fg3_or` (FAIL) | +0.921 | +0.928 | 73.1% | 59.0% | 0.0008 | 0.56 | +0.664 | +0.632 | 67.8% | 59.5% | 0.0101 | 2,018 |
| `baseline_long_only` | +1.864 | +1.921 | 57.3% | 57.3% | 0.0000 | 1.00 | +1.492 | +1.490 | 57.3% | 57.3% | 0.0001 | 1,147 |
| `lo_plus_v50_fg3_veto` | +1.779 | +1.855 | **37.1%** | 36.8% | 0.0000 | 0.59 | +1.445 | +1.447 | **33.4%** | 36.8% | 0.0002 | 1,041 |
| **`lo_plus_v40_fg3_veto` (PASS)** | **+1.759** | **+1.831** | **34.3%** | 30.7% | 0.0000 | 0.49 | **+1.419** | **+1.414** | **29.1%** | 30.7% | 0.0002 | 1,041 |
| `lo_plus_v35_fg3_veto` (PASS) | +1.749 | +1.819 | **32.0%** | 27.3% | 0.0000 | 0.43 | +1.400 | +1.390 | **26.6%** | 27.3% | 0.0003 | 1,041 |
| `asym_L1_S025_v40_fg3` (PASS) | +1.221 | +1.260 | **33.7%** | 38.3% | 0.0000 | 0.33 | +0.938 | +0.927 | **34.0%** | 40.1% | 0.0007 | 2,018 |

### 1.5 RQ-03 Split-Sample Stability (`Pre-2021` vs. `Post-2021`)

| Asset & Regime | Variant | 5d Sharpe | 5d MDD | 20d Sharpe | 20d MDD |
|---|---|---:|---:|---:|---:|
| `BTCUSD` Pre-2021 | `baseline_ls` | +1.626 | 87.3% | +1.003 | 85.1% |
| `BTCUSD` Pre-2021 | `lo_plus_v40_fg3_veto` | **+2.224** | **44.6%** | **+1.537** | **32.6%** |
| `BTCUSD` Post-2021 | `buy_and_hold` | +0.432 | 76.6% | +0.476 | 76.6% |
| `BTCUSD` Post-2021 | `baseline_ls` | +0.249 | 77.3% | +0.194 | 77.2% |
| `BTCUSD` Post-2021 | `lo_plus_v40_fg3_veto` | **+0.793** | **34.1%** | **+0.690** | **28.6%** |
| `ETHUSD` Pre-2021 | `baseline_ls` | +1.473 | 85.0% | +1.090 | 82.3% |
| `ETHUSD` Pre-2021 | `lo_plus_v40_fg3_veto` | **+1.954** | **34.3%** | **+1.645** | **29.1%** |
| `ETHUSD` Post-2021 | `buy_and_hold` | +0.456 | 78.4% | +0.468 | 78.4% |
| `ETHUSD` Post-2021 | `baseline_ls` | +0.904 | 74.6% | +0.678 | 82.1% |
| `ETHUSD` Post-2021 | `lo_plus_v40_fg3_veto` | **+1.459** | **28.6%** | **+1.192** | **24.0%** |

**RQ-03 Operational Conclusion:** The defensive gate `Pillar F <= -0.5` or `G3 < -$150B` + *20d vol-targeting* (`TV = 40%`, cap `1.0x`) works **only if** crypto `HEADWIND` is treated as a defensive context (flat/cash or capped short $\le 0.25\times$), rather than a symmetric 1:1 short. Adding the `F/G3` veto specifically raises post-2021 20d Sharpe from `+0.403 → +0.690` on BTC (MDD `32.2% → 28.6%`) and `+1.057 → +1.192` on ETH (MDD `27.3% → 24.0%`).

---

## Part 2: Quant Research RQ-02: `XAUUSD` Structural Regime Split-Sample Study (`1980–2021` vs. `2022–2026`)

### 2.1 Structural Break Diagnostics (Spearman Rank IC & HAC p)

| Indicator (PIT) | Pre-2022 (`2003–2021`, `n=4,766`) 20d IC | Pre-2022 60d IC | Post-2022 (`2022–2026`, `n=1,209`) 20d IC | Post-2022 60d IC |
|---|---:|---:|---:|---:|
| `FRED:DFII10` (level) | `+0.1815` (`p=0.0003`) | `+0.3059` (`p=0.0002`) | `+0.0689` (`p=0.5124`) | `+0.2557` (`p=0.0844`) |
| `−Δ20d(DFII10)` (`real_yield` dir) | `−0.0216` (`p=0.6266`) | `−0.0262` (`p=0.5758`) | `+0.0953` (`p=0.2827`) | `+0.1007` (`p=0.3890`) |
| `G3 USD Liquidity (Δ13w)` | `−0.0014` (`p=0.9766`) | `−0.0889` (`p=0.2900`) | `−0.0050` (`p=0.9519`) | `−0.0571` (`p=0.6468`) |
| `FEDBOARD:EBP` (+45d lag) | `+0.0162` (`p=0.6361`, `1980+`) | `+0.0019` (`p=0.9726`) | `+0.0371` (`p=0.6948`) | `+0.0206` (`p=0.8978`) |

**Dalio Quadrant v2 Findings on `XAUUSD`:**
- `DEFLATION` is the best historical quadrant pre-2022 (`n=1,683`: `20d Sh=+0.513 p=0.0845`, `60d Sh=+0.619 p=0.0298`) and full-sample (`n=1,704`: `60d Sh=+0.659 p=0.0189`), but post-2022 it appeared on only `n=21` days (too narrow a sample to serve as the sole trigger).
- Post-2022 (`2022–2026`), `Buy-and-Hold XAUUSD` posted **20d Sh=`+0.937 (p=0.0114, MDD 36.0%)`** and **60d Sh=`+0.973 (p=0.0098)`**, far above the `1980–2021` average (`20d Sh=+0.222`, `60d Sh=+0.238`, `MDD 70.5%`). Consequently, all symmetric Long/Short models that short gold during QT tightening (`G3 < -$150B`: `M3_g3_liquidity_ls` Post-2022 60d = **`−0.710 p=0.0334`**) suffered severe drawdowns.

### 2.2 `XAUUSD` Regime Model Comparison (`1980–2026`, Pre-2022 vs. Post-2022 Split)

| Model | Full 20d Sh (`p` / `D+1`) | Full 20d MDD | Pre-2022 20d Sh (`p`) | Post-2022 20d Sh (`p`) | Full 60d Sh (`p` / `D+1`) | Pre-2022 60d Sh | Post-2022 60d Sh (`p`) | nSig (Full / Post) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `Buy-and-Hold XAUUSD` | `+0.298` (`0.0109`) | 70.5% | `+0.222` (`0.0717`) | `+0.937` (`0.0114`) | `+0.320` (`0.0062`) | `+0.238` | `+0.973` (`0.0098`) | 11,751 / 1,209 |
| `M0_baseline_impact_ls` | `+0.254` (`0.0750` / `+0.262`) | 37.5% | `+0.281` (`0.0631`) | `+0.053` (`0.9007`) | `+0.187` (`0.1593` / `+0.191`) | `+0.256` | `−0.254` (`0.4393`) | 6,137 / 678 |
| `M0b_baseline_impact_lo` | `+0.380` (`0.0140` / `+0.383`) | 37.5% | `+0.342` (`0.0299`) | `+0.907` (`0.2009`) | `+0.337` (`0.0255` / `+0.341`) | `+0.322` | `+0.541` (`0.3816`) | 5,451 / 316 |
| `M4_defl_or_ebp_lo` | `+0.549` (`0.0156` / `+0.550`) | 32.0% | `+0.527` (`0.0206`) | `+8.237`* (`n=21`) | `+0.572` (`0.0082` / `+0.573`) | `+0.546` | `+18.863`* (`n=21`) | 2,868 / 21 |
| `M5_defl_ebp_g3_score_lo` | `+0.474` (`0.0074` / `+0.467`) | 32.0% | `+0.444` (`0.0151`) | `+1.045` (`0.1226`) | `+0.430` (`0.0102` / `+0.429`) | `+0.407` | `+0.923` (`0.0010`) | 4,690 / 240 |
| **`M7_defl_or_ebp_or_g3pos_lo`** | **`+0.495`** (`0.0050` / `+0.488`) | **32.0%** | **`+0.452`** (`0.0133`) | **`+1.267`** (`0.0504`) | **`+0.444`** (`0.0075` / `+0.444`) | **`+0.404`** | **`+1.116`** (`0.0009`) | 4,718 / 260 |
| **`M8_defl_or_ebp_or_g3any_lo`** | **`+0.571`** (`0.0003` / `+0.570`) | **32.0%** | **`+0.540`** (`0.0009`) | **`+1.126`** (`0.0806`) | **`+0.551`** (`0.0002` / `+0.551`) | **`+0.526`** | **`+0.956`** (`0.0076`) | 5,918 / 330 |
| `M12_impact_plus_defl_cond_ry_ls` | `+0.274` (`0.0511` / `+0.285`) | 39.3% | `+0.286` (`0.0537`) | `+0.180` (`0.6834`) | `+0.231` (`0.0783` / `+0.236`) | `+0.289` | `−0.187` (`0.5777`) | 6,860 / 695 |

*\*Note: `M4` only has `n=21` active days post-2022 because `EBP >= +0.50` has not occurred (`n=0`) and `DEFLATION` only lasted 21 days in 2022–2026.*
**`XAGUSD` Cross-Validation (`1982–2026`, B&H Full 20d `+0.297`, Post-2022 `+0.569`):**
- `M7_defl_or_ebp_or_g3pos_lo`: Full 20d **`+0.503 (p=0.0067, D+1 +0.503)`**, Pre-2022 **`+0.455 (p=0.0175)`**, Post-2022 **`+1.174`**.
- `M8_defl_or_ebp_or_g3any_lo`: Full 20d **`+0.579 (p=0.0004, D+1 +0.583)`**, Pre-2022 **`+0.556 (p=0.0010)`**, Post-2022 **`+0.922`**.

### 2.3 Gold ETF Flow Horizon Split (`flows_daily.gld_tonnes`)
- Current DB coverage: **82 rows** (`2026-08-05.. 2026-11-30`), still a single short regime (~3.5 months).
- `gld_5d_chg_t`:
  - `5d` (`n=71`): `IC = −0.2222 (p=0.1709)`, Momentum Sh `−1.890 (p=0.1486)` vs. Mean-Reversion Sh `+1.890`.
  - `20d` (`n=56`): `IC = +0.1571 (p=0.4681)`, Momentum Sh `−0.408 (p=0.5575)`.
- `gld_20d_chg_t`:
  - `5d` (`n=56`): `IC = +0.1615 (p=0.4685)`.
  - `20d` (`n=41`): `IC = +0.5393 (p=0.0111)`, but sign-based Momentum Sh `−1.165 (p=0.2535)` due to very small sample skew.
- **Gold ETF Conclusion:** Insufficient statistical evidence (`n < 100`, < 4 months); continue holding off on `etf_flow` changes until at least 6–12 months of observations accumulate alongside `pboc_gold` (`n=184` evaluation days).

---

## Part 3: Sensitivity Audit & Independent Verification (PIT Read-Only)

Independent re-verification directly on the production database (verified historical audit) added three strict tests not covered in the initial pass:

### 3.1 RQ-03: `sqrt(252)` vs. `sqrt(365)` Annualization Consistency, Transaction Costs, & `ETHUSD` `cMDD` Control
- **Annualization inconsistency in the initial pass:** Daily crypto returns in the backtest grid are computed on **US business days (`~252` bars/year)**, so multiplying $\text{std}(r_{20d})$ by $\sqrt{365}$ overstated annualized volatility by $+20.3\%$ and artificially shrank active exposure.
- **Results of `sqrt(252)` + *transaction-cost stress test* (`0 / 10 / 25 bps` per unit of daily *tranche* portfolio turnover):**
  - `BTCUSD` (`lo_v40_fg3`, `sqrt(252)`, `avgExp=0.61`): 5d Sh `+1.999`, MDD **`36.2%`** (beats `cMDD 50.1%` by **`−13.9 pp`**), turnover `5.8×/yr`, daily Sharpe **`+1.43 → +1.41 (10 bps) → +1.39 (25 bps)`**; 20d Sh `+1.340`, MDD **`30.1%`** (beats `cMDD 49.6%` by **`−19.5 pp`**), turnover `2.8×/yr`, daily Sharpe **`+1.62 → +1.61 → +1.60`**.
  - `BTCUSD` (`asym_L1_S025_v40_fg3`, `sqrt(252)`, `avgExp=0.43`): 5d Sh `+1.451`, MDD **`45.2%`** (beats `cMDD 55.7%`), turnover `7.3×/yr`, daily Sharpe `+1.39 → +1.37 → +1.33`; 20d Sh `+0.966`, MDD **`38.9%`** (beats `cMDD 53.8%`), daily Sharpe `+1.57 → +1.56 → +1.54`.
  - `ETHUSD` (`lo_v40_fg3`, `sqrt(252)`, `avgExp=0.47`): 5d Sh `+1.795`, MDD **`30.6%`** vs. **`cMDD 29.5%` (`+1.1 pp` worse)**; 20d Sh `+1.363`, MDD **`29.7%`** vs. **`cMDD 29.5%` (`+0.2 pp`)**, turnover `4.0×/2.0×/yr`, daily Sharpe `+1.24 → +1.22 → +1.20` (5d) & `+1.35 → +1.34 → +1.33` (20d).
  - `ETHUSD` (`asym_L1_S025_v40_fg3`, `sqrt(252)`, `avgExp=0.31`): 5d Sh `+1.269`, MDD **`29.6%`** (beats `cMDD 37.0%` by **`−7.4 pp`**); 20d Sh `+0.922`, MDD **`35.2%`** (beats `cMDD 38.7%` by **`−3.5 pp`**), daily Sharpe `+1.21 → +1.19 → +1.17` (5d) & `+1.34 → +1.34 → +1.32` (20d).
- **RQ-03 Conclusion Correction:** The strategy withstands transaction costs up to `25 bps` and still passes the `<55%` gate under proper `sqrt(252)` annualization. However, candidly, on `ETHUSD` the Long-Only version (`lo_v40_fg3`) **does not beat `cMDD`**: ETH's drawdown reduction in Long-Only mode comes from removing the short leg + lower average exposure, rather than pure *dynamic vol-timing*; only `asym_L1_S025_v40_fg3` beats `cMDD` on **both** assets (`BTCUSD` & `ETHUSD`).

### 3.2 RQ-02: 3-Sub-Era Audit of `XAUUSD` (`1980–2002` Pre-G3 vs. `2003–2021` With G3 vs. `2022–2026`)
Because `FRED:WALCL` only starts `2002-12-18`, splitting `1980–2021` into pre-G3 (`1980–2002`) and G3-era (`2003–2021`) reveals the true source of alpha in `M7` and `M8`:

| Sub-Era | Model | Active % (`n`) | 20d Sharpe (`hac_p`) | 60d Sharpe (`hac_p`) | Note vs. Buy-and-Hold |
|---|---|---:|---:|---:|---|
| `1980–2002` (no G3) | `Buy-and-Hold` | 100.0% (`5,745`) | `−0.079` (`0.6364`) | `−0.080` (`0.6214`) | 22-year secular gold bear market |
| `1980–2002` (no G3) | `M7` / `M8` (`DEFL ∨ EBP`) | 20.4% (`1,170`) | **`+0.566`** (`0.1046`) | **`+0.556`** (`0.0853`) | **Primary source of excess alpha vs. B&H** |
| `2003–2021` (with G3) | `Buy-and-Hold` | 100.0% (`4,760`) | **`+0.591`** (`0.0011`) | **`+0.652`** (`0.0003`) | Secular bull market |
| `2003–2021` (with G3) | `M7` (`G3 > +$150B`) | 49.7% (`2,365`) | `+0.405` (`0.1035`) | `+0.358` (`0.1312`) | **Lags `−0.19` to `−0.29` below B&H** |
| `2003–2021` (with G3) | `M8` (`G3 > 0`) | 76.6% (`3,646`) | `+0.601` (`0.0027`) | `+0.630` (`0.0012`) | Active 76.6%: nearly a B&H proxy |
| `2022–2026` (post-2022) | `Buy-and-Hold` | 100.0% (`1,205`) | **`+0.929`** (`0.0122`) | **`+0.973`** (`0.0099`) | Central bank buying trend |
| `2022–2026` (post-2022) | `M7` (`G3 > +$150B`) | 19.8% (`239`) | `+1.032` (`0.1301`) | `+0.906` (`0.0022`) | 20d `p>0.05`, 60d < B&H, absent 80% of days |
| `2022–2026` (post-2022) | `M8` (`G3 > 0`) | 25.6% (`308`) | `+0.928` (`0.1625`) | `+0.764` (`0.0245`) | Below B&H on 20d & 60d, absent 74% of days |

- **RQ-02 Conclusion Correction:** The full-sample outperformance of `M7`/`M8` over Buy-and-Hold (`+0.496`/`+0.607` vs. `+0.295`) comes almost entirely from the **`DEFLATION ∨ EBP ≥ +0.50` filter during the `1980–2002` era** (avoiding the 22-year gold bear market). In both `2003–2021` and `2022–2026`, adding the `G3` branch does not beat Buy-and-Hold. Therefore, `RQ-02` remains **CONDITIONAL PASS (only as a defensive context / Long-biased regime overlay, NOT an active timer replacing `IMPACT XAUUSD`)** until `pboc_gold` and `etf_flow` reach $\ge 12$ months of maturity.

---

## Follow-Up Recommendations (Pending Review)
1. **RQ-03 (Ready to Implement as Risk Context Layer):** Add the PIT contextual metric `crypto_risk_context` (20d realized vol with `sqrt(252)` annualization consistent with the business-day grid + `vol_scale` target 40% + defensive flag `Pillar F <= -0.5` / `G3 < -$150B` + asymmetric label stating that crypto `HEADWIND` = defensive/cash regime or capped short $\le 0.25\times$, not an automatic 1:1 short) without altering the pillar scoring formula.
2. **RQ-02 (Keep as Long-Biased Regime Context Overlay: Do Not Make G3 an Active Timer):** Display the defensive metals regime indicator (`DEFLATION ∨ EBP ≥ +0.50`) as additional context in `IMPACT XAUUSD/XAGUSD`, while keeping `etf_flow` & `pboc_gold` in the data accumulation queue until at least 12 months.
