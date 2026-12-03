---
title: "YAML Parameters & Calibration Provenance"
description: "Active signal thresholds synced from params_signals.yaml and params_block_c.yaml alongside empirical provenance status."
---

Every operational threshold in `ark-watch` lives in YAML configuration files rather than hardcoded magic constants. Each parameter carries an explicit provenance status (`EMPIRICALLY_VALIDATED`, `LITERATURE_PRIOR`, or `DAY1_PLACEHOLDER`).

## `config/params_signals.yaml`

| Parameter | Value | Status | Rationale | Reference |
|---|---|---|---|---|
| `cot_crowded_z` | `1.5` | `LITERATURE_PRIOR` | \|z\| > 1.5 flags crowded speculator positioning over a 3-year (156-week) rolling window. | docs/explained/07-block-g-positioning-cot.md · Cheng, Kirilenko & Xiong (2015) |
| `cot_z_window_weeks` | `156` | `LITERATURE_PRIOR` | 3-year (156 weekly CFTC prints) rolling window balances sample size with regime adaptability. | docs/explained/07-block-g-positioning-cot.md |
| `cot_z_min_weeks` | `60` | `LITERATURE_PRIOR` | Minimum ~1+ year (60 weeks) history floor before emitting COT z-scores. | arkwatch/signals/cot_signals.py |
| `surprise_window_years` | `5` | `LITERATURE_PRIOR` | 5-year rolling window for per-indicator historical surprise standard deviation. | arkwatch/qa/surprise.py · D-030 |
| `surprise_min_obs` | `30` | `EMPIRICALLY_VALIDATED` | Indicators with < 30 observations stay permanently low_conf and are excluded from ESI. | arkwatch/qa/surprise.py · docs/explained/09-block-i-calendar-surprise.md |
| `surprise_winsor_sigma` | `4` | `EMPIRICALLY_VALIDATED` | MAD-based ±4σ winsorization prevents masking distortion from extreme outliers such as 2020 COVID prints. | arkwatch/qa/surprise.py (MAD robust scale) |
| `surprise_esi_tau_days` | `90` | `LITERATURE_PRIOR` | Exponential decay constant τ = 90 days (half-life ≈ 62d) so surprises over the past quarter fade smoothly. | docs/explained/09-block-i-calendar-surprise.md §3.4 |
| `regime_risk_on` | `0.3` | `LITERATURE_PRIOR` | ±0.30 deadband (~15% of ±2 range) filters transition noise before labeling RISK-ON. | arkwatch/signals/pillars.py |
| `regime_risk_off` | `-0.3` | `LITERATURE_PRIOR` | Symmetric −0.30 lower bound for RISK-OFF labeling on the 6-Pillar Master Compass. | arkwatch/signals/pillars.py |
| `vix_backwardation_ratio` | `1` | `EMPIRICALLY_VALIDATED` | VIX/VXV > 1.0 marks inverted volatility term structure (acute short-term stress). | arkwatch/qa/watcher.py · CBOE Volatility Term Structure |
| `hy_extreme_pct_low` | `10` | `EMPIRICALLY_VALIDATED` | 10th percentile on 756-day (3y, D-032) window flags tight credit complacency. | D-032 · FRED:BAMLH0A0HYM2 |
| `hy_extreme_pct_high` | `90` | `EMPIRICALLY_VALIDATED` | 90th percentile on 756-day (3y, D-032) window flags elevated credit spread stress. | D-032 · FRED:BAMLH0A0HYM2 |
| `funding_extreme_bps` | `5` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `copper_drain_20d_pct` | `-0.15` | `EMPIRICALLY_VALIDATED` | ≥ 15% 20-day physical copper stock draw signals acute supply tightening. | arkwatch/qa/watcher.py (commit 7a2698d) |
| `copper_drain_streak_weeks` | `5` | `LITERATURE_PRIOR` | Alternative physical draw trigger: 5 consecutive weeks of copper stock declines. | arkwatch/qa/watcher.py |
| `soma_roll_off_7d_alert_b` | `65` | `EMPIRICALLY_VALIDATED` | Calibrated from 108 weeks of SOMA backfill (2024–2026): $20B fired on 46% of weeks (noise), p95 = $62B, setting $65B ≈ p98. | NY Fed SOMA CUSIP Distribution Audit (2026-09-03) |
| `soma_specials_new_par_b` | `10` | `EMPIRICALLY_VALIDATED` | Fires only for NEW 70%-capped Fed holdings exceeding $10B par (repo special risk); 1 true event in 104 weeks. | NY Fed SOMA 108-Week Audit (2026-09-03) |
| `soma_walcl_gap_alert_b` | `80` | `EMPIRICALLY_VALIDATED` | Data integrity tripwire \|ΔWALCL − ΔSOMA\| > $80B exceeds the full 108-week historical range (−$75.2B to +$59.4B), catching broken harvests with zero false positives. | NY Fed SOMA vs H.4.1 Integrity Calibration (2026-09-03) |
| `options_pcr_min_obs` | `20` | `DAY1_PLACEHOLDER` | Day-1 silence gate: options PCR trigger arms only after 20 daily CME option harvest sessions. | arkwatch/signals/options.py (PLAN-CME-OPTIONS) |
| `options_wall_min_oi_pct` | `3` | `DAY1_PLACEHOLDER` | Strikes holding ≥ 3% of front-month total Open Interest are marked as OI Walls; pending multi-quarter calibration. | arkwatch/signals/options.py |
| `options_pcr_extreme_ratio` | `0.3` | `DAY1_PLACEHOLDER` | 30% buffer outside trailing range prevents repeated alerts on marginal new highs/lows. | arkwatch/qa/watcher.py |
| `ops_explain_min_share` | `0.5` | `DAY1_PLACEHOLDER` | NY Fed outright operations explain weekly SOMA gross purchases when share ≥ 50%. | arkwatch/signals/soma.py (NY Fed v9) |
| `dealer_stress_z` | `1.5` | `DAY1_PLACEHOLDER` | Aligned with system \|z\| ≥ 1.5 crowded convention pending ≥ 26 within-break dealer observations. | arkwatch/signals/dealers.py |
| `dealer_stress_4w_pct` | `-3` | `DAY1_PLACEHOLDER` | −3.0% 4-week UST Primary Dealer inventory drop threshold (~−$13B), anchored to the Aug 2026 −5% live draw. | NY Fed Primary Dealer Statistics |
| `fed_ops_resume_quiet_days` | `30` | `DAY1_PLACEHOLDER` | 30 days (~1 monthly NY Fed schedule cycle) of absence before flagging an operation family as resumed. | arkwatch/qa/watcher.py |
| `fd_auction_weak_pct` | `10` | `DAY1_PLACEHOLDER` | 10th percentile bid-to-cover across full ~14,000 Treasury auction history (1979+) flags weak demand. | US Treasury FiscalData Auctions (1979+) |
| `cooldown_hours_default` | `6` | `LITERATURE_PRIOR` | Default 6-hour alert cooldown in calm regimes to prevent alert fatigue. | Cheng, Kirilenko & Xiong (2015) |
| `cooldown_hours_stress` | `1` | `LITERATURE_PRIOR` | Cooldown tightens to 1 hour when VIX > 25 or z-VIX(60d) > 1 as institutional repositioning accelerates. | Cheng, Kirilenko & Xiong (2015, RFS) |
| `vix_stress_level` | `25` | `LITERATURE_PRIOR` | VIX > 25 activates fast stress-cadence monitoring. | arkwatch/qa/watcher.py |
| `vix_z_stress` | `1` | `LITERATURE_PRIOR` | 60-day z-VIX > 1.0 catches relative vol spikes even while absolute VIX remains below 25. | arkwatch/qa/watcher.py |
| `esi_flip_min_abs` | `0.25` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `gold_ry_div_min_bp` | `5` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `cot_broad_div_min` | `3` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `cot_covering_net_min` | `50000` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `cot_covering_chg_min` | `10000` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `ecb_high_conviction_prob` | `0.85` | `DAY1_PLACEHOLDER` | ≥ 85% dominant hike/cut probability within 7 days of an ECB Governing Council decision. | D-006 ESTRWatch · docs/methodology/estrwatch.md |
| `ecb_high_conviction_days` | `7` | `DAY1_PLACEHOLDER` | 7-day pre-meeting window for ECB high-conviction rate pricing alerts. | D-006 ESTRWatch |
| `net_liq_min_abs_b` | `10` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `gold_ry_div_min_gold_pct` | `0.5` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `playbook_min_tp_distance_pct` | `0.15` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `playbook_suppress_resolved_entry` | `true` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `trigger_watch_enabled` | `true` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `trigger_watch_notify_setup` | `true` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `trigger_watch_notify_touch` | `true` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `trigger_watch_stale_quote_seconds` | `120` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `trigger_watch_provider_delay_seconds` | `900` | `UNCLASSIFIED` | — | config/params_signals.yaml |

## `config/params_block_c.yaml`

| Parameter | Value | Status | Rationale | Reference |
|---|---|---|---|---|
| `reaccel_low_pct` | `3` | `EMPIRICALLY_VALIDATED` | Decision D-004: 261-month as-of first-print CPI sweep (2005–2026) retained 3.0% as early-warning REACCEL tier above the 2% mandate (36 episodes, median 3 months). | D-004 (commit 3e141bf) · config/params_block_c.yaml |
| `cooling_pct` | `1` | `LITERATURE_PRIOR` | 3m-annualized SA CPI < 1.0% marks material disinflation below the 2010–2019 average (~1.8%) and 2% target. | config/params_block_c.yaml |
| `confirm_pct` | `5` | `LITERATURE_PRIOR` | 5.0% inflation regime confirmation comes directly from Neville et al. (2021): the 8th decile of 1926–2021 US inflation where real equity (−7%), 60/40 (−6%), and bond (−5%) returns suffer while gold (+13%, t=3.1) and trend (+25%) shine. | Neville, Draaisma, Funnell, Harvey & Van Hemert (2021, JPM 47(8)) |
| `confirm_on_3m_ann` | `true` | `LITERATURE_PRIOR` | Enables leading confirmation via 3-month annualized SA CPI to avoid 9-month YoY lag. | config/params_block_c.yaml · docs/methodology/inflation-regimes.md |
| `confirm_on_yoy` | `true` | `LITERATURE_PRIOR` | Maintains direct comparability with the YoY regime definition in Neville et al. (2021). | Neville et al. (2021, JPM 47(8)) |
| `min_months` | `3` | `LITERATURE_PRIOR` | Minimum 3 monthly CPI prints (scaled from the paper's 6-month rule) to prevent quadrant whiplash. | Neville et al. (2021) · config/params_block_c.yaml |
| `peak_window_m` | `24` | `LITERATURE_PRIOR` | 24-month trailing peak window for inflation episode dating (mirroring paper episode lengths of 7–48 months). | Neville et al. (2021, JPM 47(8)) |
| `peak_exit_ratio` | `0.5` | `LITERATURE_PRIOR` | REACCEL(high) ends only after inflation drops below 50% of its trailing 24-month peak, preventing premature exit during high-level volatility. | Neville et al. (2021, JPM 47(8)) |
