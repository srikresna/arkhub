---
title: "39-Asset IMPACT Matrix & Calibration Changelog"
description: "Cross-asset IMPACT scoring equation covering 39 instruments (14 core PIT-calibrated assets + 25 G8 FX pairs), RQ-02/RQ-03 risk overlays, driver catalog, and I-075 calibration summary."
---

## IMPACT Context Score Equation

Layer 2 aggregates asset-specific macro, institutional flow, and sentiment drivers into a normalized score on `−100` to `+100`. Asymmetric tail-risk guards (`fed_ebp`, `vix_term` backwardation) carry weight `0` during calm regimes so they never inject constant directional drift.

$$
\text{IMPACT Score} = \operatorname{round}\!\left(\frac{\sum_i \text{impact}_i \cdot w_i}{\sum_i w_i} \cdot 100\right), \qquad \text{impact}_i \in \{-1, 0, +1\}
$$

- **TAILWIND**: `score ≥ +20`
- **MIXED**: `−20 < score < +20`
- **HEADWIND**: `score ≤ −20`

```mermaid
flowchart TD
  DRV["Active Macro, Flow & Sentiment Drivers<br/>impact_i in {-1, 0, +1} * weight w_i"] --> SUM["Weighted Sum / Sum(w_i) * 100"]
  GRD["Asymmetric Tail Guards<br/>fed_ebp >= 0.50 | vix_term backwardation<br/>(w=0 during calm regimes)"] --> SUM
  SUM --> BAND["IMPACT Score (-100 to +100)<br/>TAILWIND >= +20 | MIXED | HEADWIND <= -20"]
  BAND --> OV1["RQ-03 Crypto Risk Layer<br/>40% Target Vol + Pillar F/G3 Veto"]
  BAND --> OV2["RQ-02 Metals Overlay<br/>Dalio DEFLATION or EBP >= 0.50"]
```

## 39-Asset Coverage Matrix (14 Core Calibrated + 25 G8 FX Pairs)

The production IMPACT matrix covers **39 live instruments**: the **14 core PIT-calibrated macro assets** tabulated below plus **25 additional G8 FX majors and crosses** (`AUDUSD`, `USDCAD`, `USDCHF`, `NZDUSD`, and all 21 G8 crosses) scored via the [G8 FX & Central Banks Desk](/desks/g8-fx-central-banks/) (`DISPLAY_ONLY_RQ09_V2`: the 27-year strict-PIT `RQ-09v2` audit completed with 0/25 meeting `DSR > 0.95 & q < 0.05`).

| Symbol | Group | Instrument | Active Drivers & Overlays |
|---|---|---|---|
| **XAUUSD** | METALS | Gold Spot | real_yield (20), broad_usd (18), fed_liquidity (15), fed_ebp guard (+16 at ≥0.50), geo_risk (12), move_vol, gvz_vol, china_fx_cny, copper_gold_ratio, cvol_skew (GCVL), cme_options_pcr (OG), pboc_gold_flow, cot_pos, cme_flow (GC), etf_flow (GOLD), news_sentiment + RQ-02 Metals Overlay |
| **XAGUSD** | METALS | Silver Spot | real_yield (20), broad_usd (18), fed_liquidity (15), cvol_skew (SIVL), cme_options_pcr (SO), cot_pos, cme_flow (SI), etf_flow (SILVER), news_sentiment + RQ-02 Metals Overlay |
| **HG1** | METALS | Copper Futures | broad_usd (18), fed_liquidity (15), macro_regime (18), china_fx_cny, copper_gold_ratio, cvol_skew (HGVL), cme_options_pcr (HXE), cot_pos, cme_flow (HG), news_sentiment |
| **CL1** | ENERGY | WTI Crude Oil | broad_usd (24), macro_regime (18), geo_risk (12), ovx_vol, cvol_skew (CLVL), cot_pos, cme_flow (CL), news_sentiment |
| **BZ1** | ENERGY | Brent Crude Oil | broad_usd (24), macro_regime (18), geo_risk (12), ovx_vol, news_sentiment |
| **NQ1** | INDICES | Nasdaq 100 | real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term (contango +10 / backwardation vol alert), fed_ebp guard (−18 at ≥0.50), vxn_ratio (16), cboe_skew (8), move_vol, equity_breadth, economic_surprise, cnn_fg (12), earnings_event_risk, cme_options_pcr (NQ, 14), cot_pos, cme_flow (NQ), finra_short (QQQ), news_sentiment |
| **ES1** | INDICES | S&P 500 | real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term (contango +10 / backwardation vol alert), fed_ebp guard (−18 at ≥0.50), cboe_skew (8), move_vol, equity_breadth, economic_surprise, cnn_fg (12), earnings_event_risk, cme_options_pcr (ES, 14), cot_pos, cme_flow (ES), finra_short (SPY), news_sentiment |
| **YM1** | INDICES | Dow Jones 30 | RQ-04 V3 Cyclical+Parity: real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term, fed_ebp guard (−18), fed_fcig (14), copper_gold_ratio (12), yield_curve_2s10s_impulse (12), move_vol (12), cboe_skew (8), equity_breadth, cme_flow (YM), finra_short (DIA), news_sentiment |
| **DXY** | FX | US Dollar Index | RQ-01a D7: dxy_yield_diff_2y_basket (24, ICE 0.693 DE / 0.164 JP / 0.143 UK), yield_curve_2s10s_impulse (14), xccy_basis, economic_surprise, cot_pos, news_sentiment (real_yield dropped) |
| **EURUSD** | FX | Euro / US Dollar | broad_usd (18), yield_diff_2y_eurusd (24), rate_diff_eur (6), xccy_basis (14), economic_surprise (inv), cvol_skew (EUVL), cot_pos, news_sentiment |
| **GBPUSD** | FX | British Pound / USD | RQ-01a G6: broad_usd (18), yield_diff_2y_gbpusd (24), copper_gold_ratio (14), cvol_skew (GBVL), cot_pos, news_sentiment (rate_diff_gbp dropped) |
| **USDJPY** | FX | US Dollar / Yen | real_yield (20, inv), broad_usd (18, inv), yield_diff_2y_usdjpy (24), rate_diff_jpy (8), move_vol (16), cvol_skew (JPVL inverted), cot_pos, news_sentiment |
| **BTCUSD** | CRYPTO | Bitcoin | g4_liquidity (20), fed_liquidity (15), fed_fcig 3M impulse (14), credit_oas (12), fed_ebp guard (−12 at ≥0.50), broad_usd (18), etf_flow (BTC, 16), cme_options_pcr (BTC), cme_flow (BTC), cot_pos, news_sentiment + RQ-03 Crypto Risk Layer |
| **ETHUSD** | CRYPTO | Ethereum | g4_liquidity (20), fed_liquidity (15), fed_fcig 3M impulse (14), credit_oas (12), fed_ebp guard (−12 at ≥0.50), broad_usd (18), etf_flow (ETH, 16), cot_pos, news_sentiment + RQ-03 Crypto Risk Layer |

## Active PIT Risk Overlays (RQ-02 & RQ-03)

### Crypto Risk Context (RQ-03 · BTCUSD, ETHUSD)

$$
\sigma_{20d,\text{ann}} = \operatorname{std}(r_{t-19..t})\cdot\sqrt{252}, \qquad \text{vol\_scale} = \min\!\left(1.0,\; \frac{0.40}{\max(\sigma_{20d,\text{ann}},\; 0.10)}\right)
$$

- **Long Veto**: Active when Pillar F `≤ −0.50` or G3 USD Liquidity 13w change `< −$150B`.
- **HEADWIND Policy**: Defensive cash or capped short exposure `≤ 0.25×` (eliminating negative-Sharpe symmetric short drawdowns).
- **Empirical Impact**: Cuts historical MaxDD from `85–87%` down to `30–45%` while keeping Sharpe intact across D=0, D+1, and 25 bps transaction costs. Full evidence in [RQ-02 & RQ-03 PIT Study](/backtest/studies/rq02-rq03-metals-crypto/).

### Precious Metals Defensive Overlay (RQ-02 · XAUUSD, XAGUSD)

- **Defensive Long Condition**: `Dalio Quadrant == DEFLATION` OR `FEDBOARD:EBP ≥ +0.50 pp`.
- **Empirical Impact (1980–2026)**: 20d Sharpe `+0.549` (`p = 0.0156`), cutting MaxDD from `70.5%` (Buy-and-Hold) to `32.0%`, cross-validated on XAGUSD (`+0.503` to `+0.579`).
- **Sample Maturity Guard**: `etf_flow` (`gld_tonnes` n=82) and `pboc_gold_flow` weight changes remain paused until `≥ 12` months of observations accumulate.

## Complete Driver Catalog

| Driver | Type | Evidence | Active Rule |
|---|---|---|---|
| US 10Y Real Yield (TIPS · DFII10) | `SYMMETRIC` | `CONDITIONAL_EDGE` | 20d ΔDFII10 ≤ −8 bp → +1 (bullish Metals & Indices, inverted for USDJPY); ≥ +8 bp → −1. Dropped from CRYPTO (I-075) and DXY (RQ-01a D7). |
| Fed Broad Dollar Index (DTWEXBGS) | `SYMMETRIC` | `CONFIRMED_EDGE` | 20d Δ ≤ −0.6% → +1 (inverted for USDJPY); ≥ +0.6% → −1. ENERGY weight raised 18 → 24 in I-075. |
| Fed Balance Sheet Flow 4W (WALCL) | `SYMMETRIC` | `CONDITIONAL_EDGE` | 4w ΔWALCL > +$15B → +1; < −$25B → −1 (METALS, INDICES, CRYPTO). |
| 6-Pillar Macro Regime (Linear) | `SYMMETRIC` | `REDUCED` | Linear confirmation band (Regime Score ≥ +0.40 → +1; ≤ −0.40 → −1; Master Compass classification bands are ≥ +0.30 RISK-ON / ≤ −0.30 RISK-OFF). Retained only for ENERGY & HG1; dropped from INDICES & CRYPTO in I-075. |
| US High-Yield Credit Spread (OAS) | `SYMMETRIC` | `CONFIRMED_EDGE` | 20d ΔHY OAS ≤ −15 bp → +1; ≥ +25 bp → −1 (INDICES, CRYPTO). Weight aligned 14 → 12 in I-075. |
| HYG / IEF Total-Return Ratio (HY Credit vs Treasuries) | `SYMMETRIC` | `CONFIRMED_EDGE` | BTCUSD only (w=12): 252d causal z-score of dividend-adjusted HYG/IEF total-return ratio ≥ +0.75σ → +1; ≤ −0.75σ → −1. Activated jointly with OFR_FSI_TOTAL in I-099 (RQ-06 + RQ-07). |
| OFR Financial Stress Index Total (Cross-Market Systemic Stress) | `SYMMETRIC` | `CONFIRMED_EDGE` | BTCUSD only (w=12): 252d causal z-score of OFR:FSI_TOTAL ≤ −0.75σ → +1 (benign); ≥ +0.75σ → −1 (systemic stress). Activated jointly with HYG/IEF in I-099 (RQ-06 + RQ-07). |
| VIX Term Structure (VIX9D / VIX) | `VOL_ALERT` | `ASYMMETRIC_GUARD` | INDICES only: Contango (< 0.85) → +1 (w=10). Backwardation (≥ 1.0) → imp=0, w=0 as '1–5d Vol Alert'. Dropped from CRYPTO in I-075. |
| Geopolitical Risk Index (GPRD) | `ASYMMETRIC_GUARD` | `CONDITIONAL_EDGE` | GPRD ≥ 140 or 10d Δ ≥ +35 → +1 for XAUUSD, CL1, BZ1; normal → 0. |
| ECB − Fed Policy Rate Spread | `SYMMETRIC` | `REDUCED` | ECBDFR − DFF > 0 → +1; ≤ −1.0% → −1 (EURUSD). Weight cut 18 → 6 in I-075. |
| BoE − Fed Policy Rate Spread | `SYMMETRIC` | `DROPPED_RQ01A` | Dropped from GBPUSD in RQ-01a G6 (superseded by US−UK 2Y sovereign spread w=24 + Copper/Gold ratio w=14 after static BoE policy rate dragged GBPUSD ablation Sharpe by −0.212). |
| Fed − BoJ Policy Rate Spread | `SYMMETRIC` | `REDUCED` | DFF − POLICY_BOJ ≥ +2.0% → +1; ≤ +0.75% → −1 (USDJPY). Weight cut 16 → 8 in I-075. |
| 2Y Sovereign Spread (US − Germany) | `SYMMETRIC` | `CONFIRMED_EDGE` | 20d Δ(US2Y − DE2Y) ≥ +12 bp → −1 (bearish EURUSD); ≤ −12 bp → +1. Weight raised 16 → 24 in I-075. |
| 2Y Sovereign Spread (US − UK) | `SYMMETRIC` | `CONFIRMED_EDGE` | 20d Δ(US2Y − UK2Y) ≥ +12 bp → −1 (bearish GBPUSD); ≤ −12 bp → +1. Weight raised 16 → 24 in I-075. |
| 2Y Sovereign Spread (US − Japan) | `SYMMETRIC` | `CONFIRMED_EDGE` | 20d Δ(US2Y − JP2Y) ≥ +12 bp → +1 (bullish USDJPY); ≤ −12 bp → −1. Weight raised 16 → 24 in I-075. |
| Global CB Liquidity (Fed + ECB + BoJ USD) | `SYMMETRIC` | `CONFIRMED_EDGE` | 13w Δ USD-normalized G3 balance sheets > +$150B → +1; < −$150B → −1. CRYPTO weight raised 14 → 20 in I-075. |
| Fed Financial Conditions Impulse (FCI-G 3Y · 3M Impulse) | `SYMMETRIC` | `CONFIRMED_EDGE` | Active on CRYPTO (BTCUSD, ETHUSD · I-075, w=14) & YM1 (Dow Jones 30 · RQ-04 V3 Cyclical+Parity, w=14): 3m ΔFCIG_3YR ≤ −0.20 pp (easing) → +1; ≥ +0.20 pp (tightening) → −1 (requires ≥ 2 prints). |
| Fed Excess Bond Premium (EBP · Asymmetric Guard) | `ASYMMETRIC_GUARD` | `ASYMMETRIC_GUARD` | Asymmetric (I-075): EBP ≥ +0.50 pp → −1 on INDICES (w=18) & CRYPTO (w=12), and +1 on XAUUSD (w=16). When EBP < +0.50 pp → imp=0, w=0 (no constant bias). |
| ICE BofA MOVE Index (Bond Volatility) | `SYMMETRIC` | `CONDITIONAL_EDGE` | MOVE ≥ 115 or 20d Δ ≥ +15 → −1; MOVE ≤ 85 → +1 (XAUUSD, ES1, NQ1, USDJPY). USDJPY weight raised 12 → 16 in I-075. |
| CBOE Gold Implied Volatility (GVZ) | `SYMMETRIC` | `CONDITIONAL_EDGE` | XAUUSD: GVZ ≥ 26 and 20d Δ ≥ +4 → −1; GVZ ≤ 15 → +1. |
| CBOE Crude Oil Implied Volatility (OVX) | `SYMMETRIC` | `CONDITIONAL_EDGE` | CL1/BZ1: OVX ≥ 45 and 20d Δ ≥ +6 → −1; OVX ≤ 28 → +1. |
| Nasdaq / S&P 500 Vol Ratio (VXN / VIX) | `SYMMETRIC` | `CONFIRMED_EDGE` | NQ1: VXN/VIX ≥ 1.38 → −1; ≤ 1.15 → +1. Weight raised 8 → 16 in I-075. |
| CBOE SKEW Index (Left-Tail Risk) | `SYMMETRIC` | `CONDITIONAL_EDGE` | ES1/NQ1: SKEW ≥ 148 → −1; ≤ 125 → +1. |
| S&P 500 Constituent Breadth & EW−CW Spread | `SYMMETRIC` | `CONDITIONAL_EDGE` | INDICES: BROAD_RALLY → +1; BROAD_SELLOFF or NARROW_LEADERSHIP → −1. |
| US Economic Surprise Index (ESI) | `SYMMETRIC` | `CONDITIONAL_EDGE` | ESI ≥ +0.40σ → +1; ≤ −0.40σ → −1 (inverted for EURUSD). |
| EUR/USD 3M Cross-Currency Basis | `SYMMETRIC` | `CONFIRMED_EDGE` | Basis ≤ −20 bp (offshore USD scarcity) → +1 DXY / −1 EURUSD; ≥ +5 bp → opposite. EURUSD weight raised 10 → 14 in I-075. |
| USD/CNY China FX Pulse (DEXCHUS) | `SYMMETRIC` | `CONDITIONAL_EDGE` | HG1: CNY strengthens (20d Δ ≤ −0.8%) → +1; weakens (≥ +0.8%) → −1. XAUUSD: CNY weakens ≥ +1.0% → +1 (Chinese gold hedging). |
| Copper / Gold Ratio (HG1 / XAUUSD) | `SYMMETRIC` | `CONDITIONAL_EDGE` | 20d Δ ≥ +3.0% → +1 HG1 / −1 XAUUSD; ≤ −3.0% → opposite. |
| CME CVOL Volatility Skew | `SYMMETRIC` | `CONFIRMED_EDGE` | CALL_SKEW → +1; PUT_SKEW → −1. For USDJPY (JPVL), sign is INVERTED because CME futures quote JPY/USD. |
| CME Options Front-Month Put/Call OI Ratio | `SYMMETRIC` | `CONFIRMED_EDGE` | PCR ≥ 1.35 → −1; ≤ 0.65 → +1. INDICES weight raised 10 → 14 in I-075. |
| PBoC Sovereign Gold Reserves (SAFE) | `SYMMETRIC` | `CONDITIONAL_EDGE` | XAUUSD: MoM Δ > +0.5 tonnes → +1; < −0.5 tonnes → −1. |
| CNN Fear & Greed Index (Contrarian) | `SYMMETRIC` | `CONFIRMED_EDGE` | ES1/NQ1: ≤ 22 (Extreme Fear) → +1; ≥ 78 (Extreme Greed) → −1. Weight raised 8 → 12 in I-075. |
| Mega-Cap Earnings Heavy Week | `VOL_ALERT` | `ASYMMETRIC_GUARD` | ES1/NQ1: triggers when ≥ 15% of index weight reports earnings within −6/+14 days (imp=0, w=8: scheduled gap-risk alert). |
| CFTC COT Positioning Z-Score (156w) | `SYMMETRIC` | `CONDITIONAL_EDGE` | z ≥ +1.8 (crowded long) → −1; z ≤ −1.5 (washed out) or +0.4 ≤ z < +1.8 → +1; otherwise → 0. |
| CME Futures Open Interest Flow (4-Quadrant) | `SYMMETRIC` | `CONFIRMED_EDGE` | NEW_LONGS or LONG_LIQUIDATION → +1; NEW_SHORTS or SHORT_COVERING → −1. |
| Spot ETF 5D Net Flow (BTC, ETH, GOLD, SILVER) | `SYMMETRIC` | `CONDITIONAL_EDGE` | BTC/ETH: 5d cumulative flow > +$25M → +1, < −$25M → −1. GOLD/SILVER: ACCUMULATION → +1, DISTRIBUTION → −1. |
| FINRA Dark-Pool Daily Short Volume Ratio | `SYMMETRIC` | `CONDITIONAL_EDGE` | SPY/QQQ/DIA: cross-venue aggregated short ratio ≥ 58% → −1; ≤ 44% → +1. |
| AI News Sentiment Radar (Half-Life Decay) | `SYMMETRIC` | `CONDITIONAL_EDGE` | Radar score ≥ +0.20 or BULLISH → +1; ≤ −0.20 or BEARISH → −1. |

## Calibration Summary (I-075 · 2026-12-02)

First empirical calibration of IMPACT driver weights and rules based on the 1973–2026 strict PIT backtest (I-074). Master Compass v2 (6-Pillar Compass model) remained untouched.

| Action | Driver | Scope | Before | After | Empirical Rationale |
|---|---|---|---|---|---|
| `INCREASE` | `g4_liquidity` | CRYPTO (BTCUSD, ETHUSD) | w=14 | w=20 | #1 confirmed crypto edge (IC +0.1693, FDR 0.0005, ablation ΔSharpe +0.117). |
| `ADD` | `fed_fcig` | CRYPTO (BTCUSD, ETHUSD) | Inactive | w=14 (3M impulse ±0.20 pp) | Activates Phase 2 FEDBOARD:FCIG_3YR using 3-month impulse (avoiding −0.155 raw-level sign inversion; positive IC on BTC +0.051 & ETH +0.091). |
| `INCREASE` | `vxn_ratio` | NQ1 | w=8 | w=16 | Only multi-decade equity driver passing BH-FDR (IC +0.1244, FDR 0.0192) with highest positive ablation ΔSharpe (+0.089). |
| `INCREASE` | `cme_options_pcr` | INDICES (ES1, NQ1) | w=10 | w=14 | IC +0.5128 (FDR 0.0032) in the CME options overlap cohort. |
| `INCREASE` | `cnn_fg` | ES1, NQ1 | w=8 | w=12 | Confirmed contrarian signal (IC +0.2681, FDR 0.0120, n=572). |
| `REDUCE` | `credit_oas` | INDICES, CRYPTO | w=14 | w=12 | Aligned so credit_oas cannot trigger ±20 solo without confirming drivers. |
| `INCREASE` | `yield_diff_2y_*` | EURUSD, GBPUSD, USDJPY | w=16 | w=24 | Replaces static policy rate dominance; US−JP 2Y spread delivered +0.215 ablation ΔSharpe (FDR 0.0442). |
| `REDUCE` | `rate_diff_eur / gbp / jpy` | EURUSD, GBPUSD, USDJPY | w=18 / 18 / 16 | w=6 / 6 / 8 | Static policy rate levels are priced in and dragged GBPUSD ablation Sharpe by −0.212. |
| `INCREASE` | `xccy_basis / move_vol / broad_usd` | EURUSD / USDJPY / ENERGY | w=10 / 12 / 18 | w=14 / 16 / 24 | xccy_basis IC +0.2909 (FDR 0.0127), ENERGY broad_usd IC +0.109 (FDR 0.0036, ΔSharpe +0.216). |
| `ASYMMETRIC` | `fed_ebp` | INDICES, CRYPTO, +XAUUSD | Linear +1 at ≤ −0.10; absent on XAUUSD | Guard ≥ +0.50 pp: INDICES −1 (w18), CRYPTO −1 (w12), XAUUSD +1 (w16); calm 0/w0 | 645-month study proved EBP ≥ +0.50 pp collapses US500 return to +0.03% (2× vol) and triples XAUUSD monthly return (+1.03%/mo). |
| `ASYMMETRIC` | `vix_term` | INDICES (dropped from CRYPTO) | Backwardation → −1 (w=14); active on CRYPTO | Backwardation → 0/w0 (1–5d Vol Alert); Contango < 0.85 → +1 (w10); dropped from CRYPTO | 20d bearish signals on backwardation had significant negative IC (−0.082, FDR 0.0009) from selling capitulation lows. |
| `DROP` | `macro_regime / real_yield / vix_term` | macro_regime (INDICES & CRYPTO); real_yield & vix_term (CRYPTO) | Active linear on INDICES & CRYPTO | Dropped from IMPACT score (Master Compass shown separately) | Dropping these lifted historical ablation Sharpe: macro_regime INDICES (+0.112), CRYPTO (+0.073), real_yield CRYPTO (+0.066), vix_term CRYPTO (+0.101). |

Post-I-075 follow-up calibrations completed via PIT studies: [RQ-01a (DXY D7 & GBPUSD G6)](/backtest/studies/rq01a-fx-long-history/) and [RQ-04 (YM1 V3 Cyclical+Parity)](/backtest/studies/rq04-ym1-cyclical/). See full Before/After statistics in [Backtest Results](/backtest/results/) or open the live [39-Asset Overview ↗](https://watch.srikresna.tech/?page=overview) & [Asset Deep-Dive ↗](https://watch.srikresna.tech/?page=asset_deepdive).
