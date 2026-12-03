---
title: "Core Quantitative Methodologies"
description: "Documented problem statements, formulas, empirical evidence, implementation references, and known limitations across 8 core modules."
---

## Inflation Regimes & Underlying Persistence (Neville–Harvey + MCT)

- **ID**: `inflation_regimes` · **Category**: `MACRO` · **Status**: `ACTIVE`

**Problem Addressed:** Monthly headline CPI is distorted by transitory energy/food swings, whereas severe real portfolio losses hit when persistent inflation enters a sustained high regime above 2%.

```text
3m-ann SA = ((1+m1)(1+m2)(1+m3))^4 − 1 | Pillar C = 0.40·−z(|CorePCE−2%|,60m) + 0.35·−z(|MCT−2%|,60m) + 0.25·−z(|DallasTrim−2%|,60m) | Exit REACCEL(high): rate < 0.50 × peak_24m
```

**Empirical Evidence:** Neville et al. (2021, JPM, US/UK/Japan 1926–2021, 34 episodes): above the 8th decile (≥5%), real US equities return −7%/yr (t=−4.8), 60/40 −6% (t=−6.0), and 10Y Treasuries −5%, whereas Gold delivers +13%/yr (t=3.1) and Trend-Following +25%/yr (8/8). Below median starting inflation (2.6%), rising inflation acts as benign deflation relief.

**Production Implementation:** Pillar C scores stability via −z(|π − 2%|) (I-071) across 3 persistent core measures, exposes signed heat_z for the Dalio Quadrant, and runs the 3m-ann CPI overlay (3.0% early-warning D-004; 5.0% confirmation; 50% of 24m peak exit rule).

**Known Limitations:** Only 8 US inflation regimes occurred since 1926; realized ΔYoY cannot cleanly separate temporary vs permanent shocks; structural economic shifts make historical returns a directional prior rather than a forecast.

**References:**
- Neville, Draaisma, Funnell, Harvey & Van Hemert (2021), 'The Best Strategies for Inflationary Times', JPM 47(8)
- Almuzara, Audoly & Melcangi (2023), 'Multivariate Core Trend Inflation', NY Fed Liberty Street Economics
- Dolmas & Koenig, Federal Reserve Bank of Dallas Trimmed Mean PCE
- docs/methodology/inflation-regimes.md · config/params_block_c.yaml

---

## Excess Bond Premium — Asymmetric Credit Tail-Risk Switch (GZ / EBP)

- **ID**: `excess_bond_premium` · **Category**: `CREDIT` · **Status**: `ACTIVE`

**Problem Addressed:** Raw corporate bond spreads conflate issuer default risk with investor risk appetite. When financial intermediaries face balance-sheet stress, excess credit premia spike well before GDP reflects recession.

```text
GZ_Spread_t = Expected_Default_Risk_t + EBP_t | Guard Aktif jika EBP_t ≥ +0.50 pp (jeda publikasi +45 hari): INDICES −1 (w=18), CRYPTO −1 (w=12), XAUUSD +1 (w=16); normal → 0 (w=0)
```

**Empirical Evidence:** Gilchrist & Zakrajšek (2012, AER) proved EBP outperforms raw credit spreads and yield curves in forecasting contractions. Our 645-month PIT study (1973–2026) confirmed non-linearity: at EBP ≥ +0.50 pp (96 months), US500 1M return collapses to +0.03% with ~2× volatility (6.18% vs 3.63%), while XAUUSD returns triple (+1.03%/mo).

**Production Implementation:** Harvested directly from the Federal Reserve Board (FEDBOARD:EBP, GZ_SPREAD, EBP_RECPROB) back to 1973. Converted in I-075 from a constant linear signal to an asymmetric tail-risk guard with zero weight in normal regimes.

**Known Limitations:** Published monthly with ~45-day natural lag (mid-following month), so it cannot capture sudden intraday crashes and must be read alongside daily MOVE/VIX.

**References:**
- Gilchrist & Zakrajšek (2012), 'Credit Spreads and Business Cycle Fluctuations', American Economic Review 102(4)
- Favara, Gilchrist, Lewis & Zakrajšek (2016), 'Updating the Recession Risk and the Excess Bond Premium', FEDS Notes
- docs/calibration_backtest_2026-12-02.md §6

---

## Financial Conditions Impulse on Growth (Fed FCI-G 3Y)

- **ID**: `fcig_impulse` · **Category**: `MACRO` · **Status**: `ACTIVE`

**Problem Addressed:** Traditional PCA financial conditions indices do not weight variables by actual macroeconomic GDP transmission elasticities or realistic transmission lags.

```text
FCI-G_t = Σ_{j=1..7} w_j(FRB/US) · Δ_3yr(X_{j,t}) [>0 ketat / headwind PDB, <0 longgar] | Sinyal CRYPTO: Δ3m(FCIG_3YR) ≤ −0.20 pp → +1; ≥ +0.20 pp → −1
```

**Empirical Evidence:** Ajello et al. (2023, Fed Board) weights 7 financial variables by FRB/US macroeconomic multipliers (3-year and 1-year lookbacks). Our I-075 PIT audit uncovered that raw FCI-G level < 0 produced inverted −0.155 IC in crypto because cumulative 3-year tightening peaked at the 2022–2023 cycle trough; using 3-month impulse restores causality with positive IC in BTCUSD (+0.051) and ETHUSD (+0.091).

**Production Implementation:** Harvested directly from Federal Reserve Board CSV (FEDBOARD:FCIG_3YR, FCIG_1YR, +20d lag) and wired as a weight-14 CRYPTO driver in asset_impact.py (minimum 2 prints required).

**Known Limitations:** Monthly cadence; FRB/US multiplier updates or structural shifts in mortgage/rate pass-through can alter point-in-time magnitude.

**References:**
- Ajello, Cavallo, Favara, Peterman, Schindler & Sinha (2023), 'A New Index to Measure U.S. Financial Conditions', FEDS Notes
- docs/calibration_backtest_2026-12-02.md §10

---

## Yield Curve Decomposition, r* & Term Premium (Litterman–Scheinkman + ACM)

- **ID**: `yield_curve_decomposition` · **Category**: `RATES` · **Status**: `ACTIVE`

**Problem Addressed:** Watching 10Y−2Y alone cannot distinguish a recessionary bull steepener (emergency rate cuts) from a fiscal bear steepener (rising long-end term premia).

```text
Nominal 10Y = Expected Short Path + ACM Term Premium = Real Yield (DFII10) + Breakeven (T10YIE) | Curvature 2s5s10s = 2·y5 − y2 − y10 | 20Y Kink = y20 − (y10+y30)/2
```

**Empirical Evidence:** Litterman & Scheinkman (1991) showed >98% of yield curve variance is captured by 3 orthogonal factors: Level, Slope, and Curvature. Engstrom & Sharpe (2019) proved near-term forward spreads outperform 10Y−2Y, while Adrian–Crump–Moench (2013) isolates arbitrage-free Term Premia.

**Production Implementation:** The MACRO tab plots the full 13-tenor US Treasury par curve (1M to 30Y), 1Y−3M, 3M−1M, 2s5s10s butterfly, 20Y kink, plus Fisher & NY Fed ACM10Y + HLW r* decompositions in Pillars A & B.

**Known Limitations:** HLW r* estimates release quarterly with a long lag (+150d) and historical revisions; ACM assumes stable bond covariance dynamics.

**References:**
- Litterman & Scheinkman (1991), 'Common Factors Affecting Bond Returns', Journal of Fixed Income
- Adrian, Crump & Moench (2013), Journal of Financial Economics 110(1)
- Holston, Laubach & Williams (2017; 2023), NY Fed Staff Report 1063
- Engstrom & Sharpe (2019), Financial Analysts Journal 75(4)

---

## Implied Policy Rate Paths (FedWatch & ESTRWatch Minimum-Norm SVD)

- **ID**: `implied_policy_paths` · **Category**: `RATES` · **Status**: `ACTIVE`

**Problem Addressed:** ECB Governing Council meets 8×/year while quarterly 3M €STR futures (CME ESR) expire 4×/year, so each contract spans 1–2 meetings and naive OLS collapses (±362 bp noise).

```text
A_kj = |{d ∈ [max(s_k, a+1), e_k) : d ≥ t_j}| / N_k | min_δ Σ_k (A_k·δ − b_k)^2 via SVD lstsq (rcond=1e-6, rank 7/11) | E = |δ_j|/0.25 → P(k·25bp)=1−frac(E), P((k+1)·25bp)=frac(E)
```

**Empirical Evidence:** Live ESTRWatch verification (D-006): the design matrix is structurally rank-7 of 11 (4 exact null directions). Minimum-norm SVD achieves 0.68 bp RMS residual (well below the 3.0 bp quality gate) with exact Σ(ease+hold+hike) = 1.0 per meeting.

**Production Implementation:** arkwatch/transforms/fedwatch.py (30-day Fed Funds ZQ futures + QuikStrike cross-check) and arkwatch/transforms/ecbwatch.py (quarterly ESR + ECB:ESTR anchor; filters thin monthly prints and expired strips).

**Known Limitations:** Two meetings sharing one quarter experience 1/|w1−w2| (~1.86×) noise amplification; the €STR−DFR basis is frozen per snapshot; TARGET holidays are ignored in v1 (<0.5 bp/quarter).

**References:**
- CME Group FedWatch Tool Methodology (Characteristic/Mantissa 25bp Grid)
- CME Rulebook Ch. 480 (Three-Month €STR Futures Reference Quarter)
- docs/methodology/estrwatch.md · D-006

---

## US Net Liquidity & USD-Normalized G3 Central Bank Liquidity

- **ID**: `global_net_liquidity` · **Category**: `LIQUIDITY` · **Status**: `ACTIVE`

**Problem Addressed:** Fed total assets (WALCL) alone mislead when cash sits trapped in the Treasury General Account (TGA) or Reverse Repo (ON RRP). Global risk assets like crypto also respond to combined Fed + ECB + BoJ USD liquidity.

```text
US NetLiq ($M) = WALCL − TGA − (RRP_B × 1000) | G3 USD ($T) = WALCL_USD + ECBASSETSW_EUR × DEXUSEU + (JPNASSETS_JPY / DEXJPUS)
```

**Empirical Evidence:** In 1973–2026 PIT tests (I-074), Pillar E scored +0.51 on DXY (p=0.031) and +0.50 on BTCUSD, while G3 USD Liquidity emerged as the #1 crypto driver with IC +0.1693, FDR 0.0005, and ablation ΔSharpe +0.117.

**Production Implementation:** Pillar E computes 13w ΔNet Liquidity (60%) + 13w ΔWRESBAL (40%) with centralized $M unit conversions; ark_deep_builders.py builds strict-aligned G3 USD Liquidity via H.10 FX plus SOMA maturity roll-off ($65B p98) & 70%-cap repo specials.

**Known Limitations:** JPNASSETS releases monthly with ~35d lag, updating slower than weekly Fed/ECB prints; FX translation effects alter USD totals even when local balance sheets are unchanged.

**References:**
- Federal Reserve H.4.1 & NY Fed SOMA Holdings API
- Lopez-Salido & Vissing-Jorgensen (2023), 'Reserve Demand, Interest Rate Control, and QT'
- docs/explained/05-block-e-liquidity-fiscal.md

---

## Institutional Flow, CME Derivatives & Dark-Pool (COT, VOI, CVOL, PCR, FINRA)

- **ID**: `institutional_flow_derivatives` · **Category**: `FLOW` · **Status**: `ACTIVE`

**Problem Addressed:** Closing prices alone hide who is buying (hedgers vs leveraged speculators), whether Open Interest expands or merely covers shorts, and where institutions pay option skew premia.

```text
COT Z = (Net_t − μ_156w) / σ_156w | VOI 4-Quadrant = sign(ΔPrice) × sign(ΔOI) | CVOL Skew = UpVar − DnVar (dibalik pada JPVL→USDJPY) | FINRA Ratio = ΣShort / ΣTotal
```

**Empirical Evidence:** I-074 PIT results confirmed strong options and flow signal content: cme_options_pcr (INDICES IC +0.5128, FDR 0.0032; CRYPTO IC +0.3302, FDR 0.0413), FX cvol_skew (FDR 0.0018), CRYPTO cme_flow (IC +0.2809, FDR 0.0059), and crypto Spot ETF 5D flow (IC +0.4379).

**Production Implementation:** Sourced from CFTC Socrata (13 contracts, +3d lag), CME settlements/VOI/CVOL/options (chronological expiry sort, I-069), multi-venue FINRA aggregation (I-070), Farside/SPDR/SLV ETFs, and SEC EDGAR Form 4 (joint-owner deduplicated, I-070).

**Known Limitations:** Phase 1 datasets (CVOL, CME Options, Breadth, FINRA) began accumulating in Aug–Oct 2026 (~3 months overlap), so multi-cycle validity is not yet mature and requires recalibration in Mar–Sep 2027.

**References:**
- Cheng, Kirilenko & Xiong (2015), 'Convective Risk Flows in Commodity Futures Markets', Review of Financial Studies
- CME Group CVOL & VOI Specifications · FINRA Reg SHO · CFTC Disaggregated/TFF
- docs/explained/07-block-g-positioning-cot.md · docs/explained/08-block-h-flows.md

---

## NLP News Intelligence (Active) & HMM Regime Detection (Rejected Post RQ-05)

- **ID**: `nlp_and_hmm` · **Category**: `INTEL_EXPERIMENTAL` · **Status**: `PARTIAL_EXPERIMENTAL`

**Problem Addressed:** Macro news and central bank communications (FOMC, Beige Book, SLOOS) arrive as unstructured prose; meanwhile, latent statistical regime models (HMM) raised the question of whether unsupervised states add OOS lift over Master Compass v2.

```text
NLP Decay = Σ (sign(stance) · magnitude · confidence · exp(−ln(2) · Δt / T_half)) | HMM (Ditolak RQ-05): K=3 DiagGaussianHMM, filtered P(S_t | x_{1:t}), expanding PIT 2010–2026
```

**Empirical Evidence:** NLP News Sentiment runs live in production (FX overlap IC +0.3989, FDR 0.0060) under strict L1/L2 separation. Our RQ-05 OOS PIT study (2010–2026, n=4,238 days, 204 monthly refits, strictly filtered P(S_t|x_{1:t}) across 3 feature sets) proved 3-state GaussianHMM FAILS production gates (0/12 combinations reached ≥3/5 assets): standalone HMM scored negative Sharpe on ES1 (−0.28 to −0.73, p=0.030) and NQ1 (−0.26 to −0.67), overlays degraded equity Sharpe, and Kompas agreement was only 44–61%. Production stays on Chauvet–Piger (FMP:RECESSION_PROB) and transparent EBP/Pillar F/G3 gates.

**Production Implementation:** arkwatch/signals/sentiment.py enforces exact ln(2) half-life decay (I-069) + 6 Fed communications tone series. HMM audit code lives read-only in arkwatch/qa/hmm_pit_study.py as negative empirical evidence and is NOT deployed to production.

**Known Limitations:** NLP depends on LLM endpoint uptime (degradable, logged in fetch_log since I-066). In HMM, sticky state persistence (59–92 days) causes late crisis entry (COVID-19 Mar 18–19, 2020) and vetoes rebounds; additionally PHILLY:ADS only has 16 DB rows (2026-08+).

**References:**
- Tetlock (2007), 'Giving Content to Investor Sentiment', Journal of Finance 62(3)
- Hamilton (1989), Econometrica 57(2) · Kim & Nelson (1999) · Chauvet & Piger (2008, JMCB)
- docs/methodology/ai-agent-architecture.md · docs/methodology/hmm-regime-detection.md
- docs/research/rq05_hmm_pit_study_2026-12-02.md
