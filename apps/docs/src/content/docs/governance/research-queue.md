---
title: "Open Research Queue & Empirical Study Tracker"
description: "Structured queue (RQ-01 through RQ-05) tracking hypotheses, empirical outcomes, activation triggers, and statistical pass criteria."
---

| ID | Priority | Status | Assets | Title |
|---|---|---|---|---|
| **RQ-01** | `HIGH` | `QUEUED_DATA_ACCUMULATION` | DXY, GBPUSD, EURUSD, ES1, NQ1, XAUUSD | Phase 1 Recalibration + DXY & GBPUSD Sign Audit |
| **RQ-02** | `HIGH` | `CONDITIONAL_PASS_OVERLAY_IMPLEMENTED` | XAUUSD, XAGUSD | Dedicated Post-2022 Structural Regime Overlay for XAUUSD & XAGUSD |
| **RQ-03** | `HIGH` | `PASSED_IMPLEMENTED` | BTCUSD, ETHUSD | Crypto Drawdown Control (PIT Risk Layer √252 · 40% Target Vol · Pillar F + G3 Veto) |
| **RQ-04** | `MEDIUM` | `PASSED_IMPLEMENTED` | YM1 | Dedicated Driver Architecture Review for YM1 (Dow Jones 30) |
| **RQ-05** | `LOW` | `REJECTED_OOS_FAIL` | ES1, NQ1, XAUUSD, BTCUSD, DXY | Out-of-Sample PIT Benchmark of Experimental HMM Regime Detection |
| **RQ-06** | `MEDIUM` | `PARTIAL_PASS_AWAITING_ABLATION` | AUDUSD, EURUSD, USDJPY, SPX, GOLD, BTC, COPPER | PIT Empirical Evaluation of 5 I-092 Expansion Signals (GBOND, 40Y HQM, HYG/IEF, Sector Rotation) |

### RQ-01: Phase 1 Recalibration + DXY & GBPUSD Sign Audit

- **Priority**: `HIGH` · **Status**: `QUEUED_DATA_ACCUMULATION` · **Assets**: `DXY`, `GBPUSD`, `EURUSD`, `ES1`, `NQ1`, `XAUUSD`

**Hypothesis:** Measure out-of-sample stability of Phase 1 drivers (cvol_skew, cme_options_pcr, equity_breadth, finra_short, pboc_gold_flow) and audit GBPUSD overlap inversion (IC −0.779) and DXY long-history (−0.19).

**Empirical Outcome:** SUB-STUDY RQ-01a COMPLETED (IMPROVED, 1990–2026 PIT): Long-history RQ-01a FX PIT audit showed DXY dragged by real_yield (−0.181) and GBPUSD dragged by rate_diff_gbp (−0.154). Deploying D7_ICE_CARRY_2S10S on DXY (−real_yield + ICE-weighted dxy_yield_diff_2y_basket w=24 + 2s10s flatten impulse w=14) lifted 20d Sharpe −0.191 → +0.364 (5d +0.578, IC +0.083, hac_p=0.0053, MaxDD 28.5%→21.3%). Deploying G6 on GBPUSD (−rate_diff_gbp + copper_gold_ratio w=14) lifted 20d Sharpe +0.264 → +0.397 (D1 +0.393, hac_p=0.0135, MaxDD 16.4%→10.8%). Phase 1 overlap audit remains queued for ≥ 6–12 months (~2027).

**Re-Evaluation Trigger:** At least 6–12 months of Phase 1+2 overlap accumulated (~Mar–Sep 2027, 20d n_obs ≥ 120).

**Pass Criteria:** Drivers pass BH-FDR < 0.05 over ≥ 6 months with D=0/D+1 sign consistency and non-negative ablation ΔSharpe.

**Full PIT Study Report:** [Read RQ-01 Study](/backtest/studies/rq01a-fx-long-history/)

### RQ-02: Dedicated Post-2022 Structural Regime Overlay for XAUUSD & XAGUSD

- **Priority**: `HIGH` · **Status**: `CONDITIONAL_PASS_OVERLAY_IMPLEMENTED` · **Assets**: `XAUUSD`, `XAGUSD`

**Hypothesis:** Since 2022, central-bank buying broke gold's old linear inverse TIPS correlation (raw IC +0.175). Test a regime model combining DEFLATION Quadrant + EBP ≥ +0.50 + G3 USD Liquidity + split etf_flow horizon (5d momentum vs 20d mean-reversion).

**Empirical Outcome:** CONDITIONAL PASS (Context Overlay Active in IMPACT): 3-era PIT audit (1980–2002 vs 2003–2021 vs 2022–2026) proved symmetric Long/Short FAILS (post-2022 60d −0.19 to −0.50) and active G3 timing trails Buy-and-Hold in 2003–2026; excess alpha comes from the Long-biased defensive filter DEFLATION ∨ EBP ≥ +0.50 (1980–2026: 20d Sh +0.549 p=0.0156, MaxDD 32.0% vs 70.5% B&H; cross-validated on XAGUSD +0.503..+0.579). Deployed as metals_regime_context on XAUUSD & XAGUSD with base 6-Pillar Compass model weights untouched; etf_flow (gld_tonnes n=82) & pboc_gold_flow changes held until ≥ 12 months of samples accumulate.

**Re-Evaluation Trigger:** Re-evaluate etf_flow & pboc_gold_flow once ≥ 12 months of observations accumulate (~Q4 2027).

**Pass Criteria:** Lift XAUUSD 20d/60d PIT Sharpe above +0.40 with Newey-West hac_p < 0.05 without degrading 1980–2021.

**Full PIT Study Report:** [Read RQ-02 Study](/backtest/studies/rq02-rq03-metals-crypto/)

### RQ-03: Crypto Drawdown Control (PIT Risk Layer √252 · 40% Target Vol · Pillar F + G3 Veto)

- **Priority**: `HIGH` · **Status**: `PASSED_IMPLEMENTED` · **Assets**: `BTCUSD`, `ETHUSD`

**Hypothesis:** Layer 20d realized-volatility risk scaling and a defensive Pillar F (Credit Stress) + G3 Liquidity gate to cut extreme 82–85% BTCUSD/ETHUSD MaxDD while preserving +0.80 to +1.24 Sharpe.

**Empirical Outcome:** PASSED & IMPLEMENTED in IMPACT (`crypto_risk_context`): PIT forensics (BTC 2010–2026, ETH 2015–2026) proved symmetric shorting carries negative Sharpe and drives 85–87% MaxDD. Using business-day √252 realized vol, 40% target-vol scaling (cap 1.0×), Pillar F ≤ −0.5 / G3 < −$150B long veto, and HEADWIND = defensive/cash or capped short ≤ 0.25×: BTCUSD MaxDD drops 87.3% → 36.2% (5d, Sh +1.999, beating cMDD by −13.9 pp) / 30.1% (20d, Sh +1.340, −19.5 pp vs cMDD); asymmetric ETHUSD (≤0.25× short) drops to 29.6% (5d, −7.4 pp vs cMDD) / 35.2% (20d, −3.5 pp vs cMDD), intact at D+1 and resilient up to 25 bps transaction costs. Base 6-Pillar Compass model weights untouched.

**Re-Evaluation Trigger:** Fully validated in PIT backtest framework (BTC 2010+, ETH 2015+); live in IMPACT matrix snapshot.

**Pass Criteria:** Relative MaxDD reduction ≥ 30% (< 55%) with Sharpe degradation < 0.10 and intact D+1 stability.

**Full PIT Study Report:** [Read RQ-03 Study](/backtest/studies/rq02-rq03-metals-crypto/)

### RQ-04: Dedicated Driver Architecture Review for YM1 (Dow Jones 30)

- **Priority**: `MEDIUM` · **Status**: `PASSED_IMPLEMENTED` · **Assets**: `YM1`

**Hypothesis:** Post-I-075, YM1 Sharpe dipped (+0.418→+0.254) despite higher IC because it lacks NQ1/ES1 option/vol drivers. Test cyclical/value drivers (industrial/financial ratios, breadth, 2s10s slope) tailored to Dow 30.

**Empirical Outcome:** PASSED (1990–2026 PIT, n=9,258 days): Data audit showed DIA/XLI/XLF have 0 rows and breadth/FINRA DIA only span 1.5–2.5 months, so testing focused on deep PIT macro/cyclical series. I-075 baseline scored 20d D0 Sharpe +0.2513 (hac_p=0.1346, FAIL), while V3_CYCLICAL_PLUS_PARITY (real_yield 20 + move_vol 12 + cboe_skew 8 + cyclical fed_fcig 14 + copper_gold_ratio 12 + yield_curve_2s10s_impulse 20d Δ ±15 bp w=12) passed all 7 RQ-04 gates: 20d D0 Sharpe +0.6230, D1 +0.6203, 5d +0.5816, IC +0.0450, hac_p=0.0000, nonoverlap_p=0.0006, MaxDD 31.6%, L/S/N 46.3%/15.0%/38.7%, Pre-2015 +0.7022 & Post-2015 +0.3980. Implemented in IMPACT Matrix model & PIT backtest framework (rejecting NFCI/10y3m for negative IC & always-long bias).

**Re-Evaluation Trigger:** Fully validated in RQ-04 YM1 PIT audit (1990–2026) & live in IMPACT matrix; revisit XLI/XLF/breadth once history reaches >= 6 months.

**Pass Criteria:** Restore YM1 20d PIT Sharpe > +0.45 with hac_p < 0.05 and positive IC without reintroducing always-long bias.

**Full PIT Study Report:** [Read RQ-04 Study](/backtest/studies/rq04-ym1-cyclical/)

### RQ-05: Out-of-Sample PIT Benchmark of Experimental HMM Regime Detection

- **Priority**: `LOW` · **Status**: `REJECTED_OOS_FAIL` · **Assets**: `ES1`, `NQ1`, `XAUUSD`, `BTCUSD`, `DXY`

**Hypothesis:** Test whether a 3-state GaussianHMM (ADS, CFNAI, T10Y3M, VIX, CMDI on expanding 2005+ window using strictly filtered probabilities) adds measurable confirmation over Master Compass v2 + Dalio v2.

**Empirical Outcome:** REJECTED (FAIL OOS PIT 2010–2026): Depth audit found PHILLY:ADS has only 16 rows (2026-08-22..2026-11-21). Testing 3 full 2005–2026 variants (spec_4f_no_ads, surrogate_5f_icsa, tier2_6f_usd; 204 monthly refits, n=4,238 OOS days, strictly filtered P(S_t|x_{1:t})) proved 0/12 combinations met the ≥3/5 asset gate (max 2/5): standalone HMM delivered negative Sharpe on ES1 (−0.28 to −0.73, p=0.030) & NQ1 (−0.26 to −0.67, MDD 58–70%), all overlays hurt US equity Sharpe, Compass agreement was 44.3%–61.2% (<70%), and refit stability >0.80 held on only 71.7%–77.0% of months. Remains rejected for production.

**Re-Evaluation Trigger:** PIT benchmark completed (2010–2026); reopen only if PHILLY:ADS is populated historically 1960+ with a redesigned regime architecture.

**Pass Criteria:** Deliver ≥ +0.10 OOS ΔSharpe or ≥ 10% MaxDD reduction above Master Compass v2 across ≥ 3 core assets.

**Full PIT Study Report:** [Read RQ-05 Study](/backtest/studies/rq05-hmm-regime/)

### RQ-06: PIT Empirical Evaluation of 5 I-092 Expansion Signals (GBOND, 40Y HQM, HYG/IEF, Sector Rotation)

- **Priority**: `MEDIUM` · **Status**: `PARTIAL_PASS_AWAITING_ABLATION` · **Assets**: `AUDUSD`, `EURUSD`, `USDJPY`, `SPX`, `GOLD`, `BTC`, `COPPER`

**Hypothesis:** Evaluate causal D+1 predictive power (2005–2026, Newey-West HAC + Stationary Block Bootstrap + BH-FDR q < 0.10 across 22 hypotheses) for AUDUSD 2Y Carry, BTP–Bund 10Y, 40Y HQM IG Spread, HYG/IEF total-return ratio, and Sector Rotation before promoting any weights to IMPACT.

**Empirical Outcome:** 2 PASS / 20 FAIL (PIT 2005–2026, n=5,514 business days): Only HYG_IEF_TR_RATIO → BTC passed all gates across both horizons (5d: N=4,105, IC +0.0480, t_HAC +4.13, p_Boot 0.0020, q_BH 0.0008; 20d: N=4,090, IC +0.0453, t_HAC +2.80, p_Boot 0.0120, q_BH 0.0555). AUDUSD_2Y_CARRY was directionally consistent (5d IC +0.0567, t_HAC +2.02, p_Boot 0.0299) but failed BH-FDR (q_BH 0.3148). BTP_BUND_10Y, HQM_40Y_IG_SPREAD, HYG_IEF_TR_RATIO→SPX, and SECTOR_ROTATION_CYC_DEF failed (q_BH >= 0.68) and remain regime/display-only monitors. Base 6-Pillar Compass model and publishers/impact/ weights remain untouched pending drop-one ablation of HYG/IEF vs BTCUSD credit_oas.

**Re-Evaluation Trigger:** Drop-one ablation of HYG/IEF vs BTCUSD credit_oas prior to owner sign-off for IMPACT weight promotion.

**Pass Criteria:** q_BH < 0.10, |t_HAC| >= 2.0, N >= 120, directional consistency, and non-negative ablation ΔSharpe vs existing credit drivers.
