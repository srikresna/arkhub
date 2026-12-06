---
title: "Model Parameters & Calibration Provenance"
description: "Active signal and inflation thresholds alongside empirical calibration provenance."
---

Every operational threshold in ΦARK WATCH is governed centrally rather than hidden in ad-hoc rules. Each parameter carries an explicit provenance tag (`EMPIRICALLY_VALIDATED`, `LITERATURE_PRIOR`, `OPERATIONAL_GUARD`, or `DAY1_PLACEHOLDER`).

## Core Signal & Regime Thresholds

| Parameter | Value | Status | Rationale | Reference |
|---|---|---|---|---|
| **CFTC COT Crowded Z-Score Threshold** | `1.5` | `LITERATURE_PRIOR` | \|z\| > 1.5 flags crowded speculator positioning over a 3-year (156-week) rolling window. | macro foundations curriculum · Cheng, Kirilenko & Xiong (2015) |
| **CFTC COT Rolling Window (Weeks)** | `156` | `LITERATURE_PRIOR` | 3-year (156 weekly CFTC prints) rolling window balances sample size with regime adaptability. | macro foundations curriculum |
| **CFTC COT Minimum History Floor (Weeks)** | `60` | `LITERATURE_PRIOR` | Minimum ~1+ year (60 weeks) history floor before emitting COT z-scores. | CFTC COT positioning model |
| **Economic Surprise Volatility Window (Years)** | `5` | `LITERATURE_PRIOR` | 5-year rolling window for per-indicator historical surprise standard deviation. | Economic Surprise Index (ESI) engine · D-030 |
| **Economic Surprise Minimum Sample Count** | `30` | `EMPIRICALLY_VALIDATED` | Indicators with < 30 observations stay permanently low_conf and are excluded from ESI. | Economic Surprise Index (ESI) engine · macro foundations curriculum |
| **Economic Surprise MAD Winsorization Cap (σ)** | `4` | `EMPIRICALLY_VALIDATED` | MAD-based ±4σ winsorization prevents masking distortion from extreme outliers such as 2020 COVID prints. | Economic Surprise Index (ESI) engine (MAD robust scale) |
| **Economic Surprise Index Decay Constant (Days)** | `90` | `LITERATURE_PRIOR` | Exponential decay constant τ = 90 days (half-life ≈ 62d) so surprises over the past quarter fade smoothly. | macro foundations curriculum §3.4 |
| **Master Compass RISK-ON Threshold (≥)** | `0.3` | `LITERATURE_PRIOR` | ±0.30 deadband (~15% of ±2 range) filters transition noise before labeling RISK-ON. | 6-Pillar Compass model |
| **Master Compass RISK-OFF Threshold (≤)** | `-0.3` | `LITERATURE_PRIOR` | Symmetric −0.30 lower bound for RISK-OFF labeling on the 6-Pillar Master Compass. | 6-Pillar Compass model |
| **VIX Term-Structure Backwardation Ratio (VIX/VXV)** | `1` | `EMPIRICALLY_VALIDATED` | VIX/VXV > 1.0 marks inverted volatility term structure (acute short-term stress). | Market Stress & Freshness Monitor · CBOE Volatility Term Structure |
| **High-Yield OAS Tight Complacency Percentile** | `10` | `EMPIRICALLY_VALIDATED` | 10th percentile on 756-day (3y, D-032) window flags tight credit complacency. | D-032 · FRED:BAMLH0A0HYM2 |
| **High-Yield OAS Stress Percentile** | `90` | `EMPIRICALLY_VALIDATED` | 90th percentile on 756-day (3y, D-032) window flags elevated credit spread stress. | D-032 · FRED:BAMLH0A0HYM2 |
| **Crypto Perpetual Funding Extreme Threshold (bps / 8h)** | `5` | `LITERATURE_PRIOR` | ±5 bps per 8-hour funding interval (~55% annualized) marks crowded leveraged positioning in BTC/ETH perpetual swaps. | Perpetual Futures Carry & Crowding Microstructure |
| **Physical Copper 20-Day Inventory Draw Threshold** | `-0.15` | `EMPIRICALLY_VALIDATED` | ≥ 15% 20-day physical copper stock draw signals acute supply tightening. | Market Stress & Freshness Monitor (calibrated release) |
| **Physical Copper Consecutive Weekly Draw Streak** | `5` | `LITERATURE_PRIOR` | Alternative physical draw trigger: 5 consecutive weeks of copper stock declines. | Market Stress & Freshness Monitor |
| **SOMA 7-Day Treasury Roll-Off Alert ($B)** | `65` | `EMPIRICALLY_VALIDATED` | Calibrated from 108 weeks of SOMA historical coverage (2024–2026): $20B fired on 46% of weeks (noise), p95 = $62B, setting $65B ≈ p98. | NY Fed SOMA CUSIP Distribution Audit (2026-09-03) |
| **SOMA 70%-Capped Repo Specials Par Threshold ($B)** | `10` | `EMPIRICALLY_VALIDATED` | Fires only for NEW 70%-capped Fed holdings exceeding $10B par (repo special risk); 1 true event in 104 weeks. | NY Fed SOMA 108-Week Audit (2026-09-03) |
| **SOMA vs H.4.1 Reconciliation Guard ($B)** | `80` | `EMPIRICALLY_VALIDATED` | Data integrity tripwire \|ΔWALCL − ΔSOMA\| > $80B exceeds the full 108-week historical range (−$75.2B to +$59.4B), catching broken harvests with zero false positives. | NY Fed SOMA vs H.4.1 Integrity Calibration (2026-09-03) |
| **CME Options PCR Minimum History Sessions** | `20` | `DAY1_PLACEHOLDER` | Day-1 silence gate: options PCR trigger arms only after 20 daily CME option harvest sessions. | CME Options OI & PCR model (PLAN-CME-OPTIONS) |
| **CME Options OI Wall Minimum Strike Share (%)** | `3` | `DAY1_PLACEHOLDER` | Strikes holding ≥ 3% of front-month total Open Interest are marked as OI Walls; pending multi-quarter calibration. | CME Options OI & PCR model |
| **CME Options PCR Trailing Range Buffer** | `0.3` | `DAY1_PLACEHOLDER` | 30% buffer outside trailing range prevents repeated alerts on marginal new highs/lows. | Market Stress & Freshness Monitor |
| **NY Fed Outright Ops Minimum SOMA Share** | `0.5` | `DAY1_PLACEHOLDER` | NY Fed outright operations explain weekly SOMA gross purchases when share ≥ 50%. | NY Fed SOMA operations monitor (NY Fed v9) |
| **Primary Dealer Inventory Stress Z-Score** | `1.5` | `DAY1_PLACEHOLDER` | Aligned with system \|z\| ≥ 1.5 crowded convention pending ≥ 26 within-break dealer observations. | Primary Dealer stress model |
| **Primary Dealer 4-Week UST Draw Threshold (%)** | `-3` | `DAY1_PLACEHOLDER` | −3.0% 4-week UST Primary Dealer inventory drop threshold (~−$13B), anchored to the Aug 2026 −5% live draw. | NY Fed Primary Dealer Statistics |
| **NY Fed Operation Resumption Quiet Window (Days)** | `30` | `DAY1_PLACEHOLDER` | 30 days (~1 monthly NY Fed schedule cycle) of absence before flagging an operation family as resumed. | Market Stress & Freshness Monitor |
| **US Treasury Auction Weak Demand Percentile** | `10` | `DAY1_PLACEHOLDER` | 10th percentile bid-to-cover across full ~14,000 Treasury auction history (1979+) flags weak demand. | US Treasury FiscalData Auctions (1979+) |
| **Calm-Regime Alert Cooldown (Hours)** | `6` | `LITERATURE_PRIOR` | Default 6-hour alert cooldown in calm regimes to prevent alert fatigue. | Cheng, Kirilenko & Xiong (2015) |
| **Stress-Regime Alert Cooldown (Hours)** | `1` | `LITERATURE_PRIOR` | Cooldown tightens to 1 hour when VIX > 25 or z-VIX(60d) > 1 as institutional repositioning accelerates. | Cheng, Kirilenko & Xiong (2015, RFS) |
| **VIX Absolute Stress Activation Level** | `25` | `LITERATURE_PRIOR` | VIX > 25 activates fast stress-cadence monitoring. | Market Stress & Freshness Monitor |
| **VIX 60-Day Relative Stress Z-Score** | `1` | `LITERATURE_PRIOR` | 60-day z-VIX > 1.0 catches relative vol spikes even while absolute VIX remains below 25. | Market Stress & Freshness Monitor |
| **Economic Surprise Index Regime-Flip Minimum Magnitude (σ)** | `0.25` | `OPERATIONAL_GUARD` | Requires \|ESI\| ≥ 0.25σ after a sign change so near-zero macro noise does not trigger spurious growth-surprise flip alerts. | Economic Surprise Index (ESI) Calibration |
| **Gold vs Real Yield Divergence Minimum Yield Move (bps)** | `5` | `OPERATIONAL_GUARD` | Requires at least a 5 bps daily shift in 10Y TIPS real yield before flagging a genuine gold-versus-real-yield decoupling session. | Precious Metals Cross-Asset Divergence Monitor |
| **Broad CFTC COT Divergence Minimum Contracts** | `3` | `OPERATIONAL_GUARD` | Requires simultaneous positioning extremes across at least 3 tracked futures markets before flagging a cross-asset crowding event. | Cross-Asset Positioning Concentration Guard |
| **COT Short-Covering Minimum Prior Net Position (Contracts)** | `50000` | `OPERATIONAL_GUARD` | Requires a substantial net short base (≥ 50,000 contracts) before classifying weekly buying as meaningful institutional short-covering. | CFTC COT Flow Classification Guard |
| **COT Short-Covering Minimum Weekly Change (Contracts)** | `10000` | `OPERATIONAL_GUARD` | Requires at least 10,000 contracts of weekly net short reduction to filter routine roll adjustments from active squeeze dynamics. | CFTC COT Flow Classification Guard |
| **ECB Rate Decision High-Conviction Probability** | `0.85` | `DAY1_PLACEHOLDER` | ≥ 85% dominant hike/cut probability within 7 days of an ECB Governing Council decision. | D-006 ESTRWatch · methodology reference |
| **ECB Pre-Meeting High-Conviction Window (Days)** | `7` | `DAY1_PLACEHOLDER` | 7-day pre-meeting window for ECB high-conviction rate pricing alerts. | D-006 ESTRWatch |
| **US Net Liquidity Weekly Impulse Minimum ($B)** | `10` | `OPERATIONAL_GUARD` | Filters routine weekly Fed balance-sheet/TGA settlement noise under $10B so liquidity alerts highlight material cash injections or drains. | US Net Liquidity Plumbing Monitor |
| **Gold vs Real Yield Divergence Minimum Gold Return (%)** | `0.5` | `OPERATIONAL_GUARD` | Requires at least a 0.50% spot gold move in the same direction as rising real yields before flagging a sovereign/safe-haven decoupling event. | Precious Metals Cross-Asset Divergence Monitor |
| **Inst Alert Cooldown Hours** | `12` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Basis Lev Z** | `-1.5` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Basis Dvp Sofr Bp** | `8` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Xccy Eur Gbp Bp** | `-25` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Xccy Usdjpy Bp** | `-45` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Xccy Proxy Bp** | `-35` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Repo Dvp Sofr Bp** | `15` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Repo Gcf Tri Bp** | `20` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Repo Fsi Funding** | `1.5` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Stable Peg Warn Bp** | `50` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Stable Peg Crit Bp** | `100` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Deribit Slope Min** | `-5` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Deribit Rr25 Min** | `-10` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Deribit Dvol Max** | `80` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Comex Reg Pct Min** | `15` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Comex Drop 5d Pct** | `-8` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Eia Seasonal Z** | `2` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |
| **Inst Alert Eia Cushing Min Mbbl** | `22` | `OPERATIONAL_GUARD` | Core Signal Calibration | Core Signal Calibration |

## Inflation Block Thresholds

| Parameter | Value | Status | Rationale | Reference |
|---|---|---|---|---|
| **Inflation Early-Warning Reacceleration Floor (%)** | `3` | `EMPIRICALLY_VALIDATED` | Decision D-004: 261-month as-of first-print CPI sweep (2005–2026) retained 3.0% as early-warning REACCEL tier above the 2% mandate (36 episodes, median 3 months). | D-004 (calibrated release) · inflation block parameters |
| **Inflation Material Disinflation Ceiling (%)** | `1` | `LITERATURE_PRIOR` | 3m-annualized SA CPI < 1.0% marks material disinflation below the 2010–2019 average (~1.8%) and 2% target. | inflation block parameters |
| **High-Inflation Regime Confirmation Threshold (%)** | `5` | `LITERATURE_PRIOR` | 5.0% inflation regime confirmation comes directly from Neville et al. (2021): the 8th decile of 1926–2021 US inflation where real equity (−7%), 60/40 (−6%), and bond (−5%) returns suffer while gold (+13%, t=3.1) and trend (+25%) shine. | Neville, Draaisma, Funnell, Harvey & Van Hemert (2021, JPM 47(8)) |
| **Confirm High Inflation via 3M Annualized SA CPI** | `true` | `LITERATURE_PRIOR` | Enables leading confirmation via 3-month annualized SA CPI to avoid 9-month YoY lag. | inflation block parameters · methodology reference |
| **Confirm High Inflation via Headline YoY CPI** | `true` | `LITERATURE_PRIOR` | Maintains direct comparability with the YoY regime definition in Neville et al. (2021). | Neville et al. (2021, JPM 47(8)) |
| **Minimum Consecutive Months for Inflation Regime** | `3` | `LITERATURE_PRIOR` | Minimum 3 monthly CPI prints (scaled from the paper's 6-month rule) to prevent quadrant whiplash. | Neville et al. (2021) · inflation block parameters |
| **Inflation Episode Trailing Peak Window (Months)** | `24` | `LITERATURE_PRIOR` | 24-month trailing peak window for inflation episode dating (mirroring paper episode lengths of 7–48 months). | Neville et al. (2021, JPM 47(8)) |
| **High-Inflation Regime Exit Ratio vs Peak** | `0.5` | `LITERATURE_PRIOR` | REACCEL(high) ends only after inflation drops below 50% of its trailing 24-month peak, preventing premature exit during high-level volatility. | Neville et al. (2021, JPM 47(8)) |

[Explore All 1,271 Live Series (1,200+) in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)
