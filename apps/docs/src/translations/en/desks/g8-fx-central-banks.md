---
title: "G8 FX Institutional, Central Banks & Cross-Asset Spillover Desk"
description: "Institutional G8 central-bank scorecard, 5-mode 8x8 FX heatmap across 28 pairs, 7-pair XCCY CIP basis, anti-Epps daily EOD cross-asset correlation spillover, SNB weekly sight deposits, MoF Japan intervention, commodity terms of trade, and RQ-09b carry-crash risk overlays."
sidebar:
  order: 5
---

The **G8 FX Institutional & Central Banks Desk (I-102)** unifies monetary policy paths, yield-curve differentials, official commodity terms-of-trade indices, 7-pair offshore USD funding basis, and anti-Epps cross-asset correlation telemetry across all 8 G8 central banks (**Fed, ECB, BoE, BoJ, RBA, BoC, SNB, RBNZ**) plus PBoC context and all **28 G8 currency pairs** (7 USD majors + 21 crosses).

[Open G8 FX Institutional Desk in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)

## 1. End-to-End G8 Data-to-Delivery Pipeline

```mermaid
flowchart TD
  A["Official CB & Sovereign Feeds (FRED, ECB, BoE, MoF/BoJ, RBA, BoC Valet, SNB, RBNZ, BIS)"] --> B["Canonical Time-Series & Communications Store"]
  B --> C["Quantitative G8 FX Engine (Rate Path, Heatmap & Cross-Asset)"]
  C --> D1["8-CB Scorecard & Policy Diffusion"]
  C --> D2["5-Mode 8x8 Heatmap (28 Pairs + DOL/Carry Z)"]
  C --> D3["10x11 Daily EOD Spillover (Anti-Epps)"]
  C --> D4["SNB Sight Z, MoF FX, ToT & RQ-09b Carry-Crash Gate"]
  D1 --> E["Institutional Bundle & 39-Asset IMPACT Matrix"]
  D2 --> E
  D3 --> E
  D4 --> E
  E --> F["API Institutional Alerts (4 FX Triggers) & 5-Tab Terminal Desk"]
```

## 2. Eight Peer-Reviewed Quantitative Foundations

Every module in the G8 FX Desk maps directly to peer-reviewed empirical finance literature:

| Study | Core Mechanism Implemented in I-102 | Terminal Surface |
|---|---|---|
| **Lustig, Roussanov & Verdelhan (2011, RFS)** | Two-factor global FX decomposition: Dollar (`DOL`) and Carry (`HML_FX`) rolling 20D Z-scores | 8×8 Heatmap Header |
| **Menkhoff, Sarno, Schmeling & Schrimpf (2012, JF)** | Global FX volatility shocks drive negative carry skewness; informs `RQ-09b` Carry-Crash Veto | Intervention Tab & L3 IMPACT Overlay |
| **Brunnermeier, Nagel & Pedersen (2008, NBER)** | Carry crash unwind mechanics (`OFR FSI ≥ 2.0`, `VIX ≥ 28`, `MOVE ≥ 120`, `XCCY USD_SHORTAGE`) | Carry-Crash Gate & 1-Click Alert |
| **Chen, Rogoff & Rossi (2010, QJE)** | Country-specific export commodity prices forecast AUD, CAD, and NZD fundamentals (`RBA I2`, `BoC BCPI`, `RBNZ ToT`) | ToT Cards & 6-Factor Strength Score |
| **Chen & Tsang (2013, REStat)** | Relative Nelson–Siegel yield-curve level (`2Y`) and slope (`2s10s`) predict 1–12M FX excess returns | CB Scorecard & Heatmap Factor Inspector |
| **Du, Tepper & Verdelhan (2018, JF)** | Persistent Covered Interest Parity (CIP) violations reflect dealer balance-sheet dollar scarcity | 7-Pair XCCY Term Structure |
| **Epps (1979, JASA)** | Non-synchronous intraday trading biases cross-timezone correlations toward zero; solved via aligned daily EOD log-returns | 10×11 Cross-Asset Spillover & 60D Corr |
| **Clark & MacDonald (1998, IMF BEER)** | Structural REER valuation anchor via BIS broad real effective exchange rates across all G8 economies | 6-Factor Pair Macro Score |

## 3. 7-Pair XCCY CIP Term Structure

Building on the G4 CIP foundation (`EURUSD`, `GBPUSD`, `USDJPY`, `AUDUSD`), **I-102** extends cross-currency basis monitoring to **7 USD pairs** by adding official short-end anchors for **Canada, Switzerland, and New Zealand**:

| Pair | Domestic Short-End Anchor | Canonical Series | Primary Risk Read |
|---|---|---|---|
| **EURUSD** | ECB `€STR` + Eurosystem AAA short curve | `XCCY:EURUSD_3M` | Eurozone offshore USD funding tightness |
| **GBPUSD** | BoE SONIA OIS continuous log-DF curve | `XCCY:GBPUSD_3M` | UK dealer USD basis & Gilt stress |
| **USDJPY** | JSDA Tokyo GC Repo + MoF 1Y/2Y JGB | `XCCY:USDJPY_3M` | Japanese insurer USD hedge cost |
| **AUDUSD** | RBA Cash Target / AONIA & ACGB 2Y | `XCCY:AUDUSD_3M` | Asia-Pacific commodity-currency USD basis |
| **USDCAD** | Bank of Canada **CORRA** & GoC 2Y | `XCCY:USDCAD_3M` | North American repo & energy-FX funding |
| **USDCHF** | SIX/SNB **SARON** 1M/3M & Confed 2Y | `XCCY:USDCHF_3M` | Swiss safe-haven liquidity & SNB balance sheet |
| **NZDUSD** | RBNZ **OCR** & NZGB 2Y | `XCCY:NZDUSD_3M` | High-beta carry funding basis |

## 4. 5-Mode 8×8 Heatmap & 60D Overlap Guard

The interactive **8×8 Matrix** covers all 28 G8 pairs with strict antisymmetry (`Score(Q/B) = −Score(B/Q)`):

$$
\text{PairMacroScore}(B/Q) = \text{clip}\!\left(\frac{\text{Strength}(B) - \text{Strength}(Q)}{2},\, -100,\, +100\right)
$$

$$
\text{CarryToVol}(B/Q) = \frac{r_B - r_Q}{\max(\text{RV}_{20D,\text{ann}},\, 3.0\%)}
$$

1. **Macro Score (−100 to +100)**: 6-factor cross-sectional composite (`2Y Rate Diff`, `2s10s Curve Slope`, `Commodity ToT`, `BIS REER`, `CFTC COT`, and `CB Tone`). Tagged `DISPLAY_ONLY_RQ09_V2` after the 27-year strict-PIT `RQ-09v2` audit completed with 0/25 meeting `DSR > 0.95 & q < 0.05`.
2. **2Y Yield Spread (bp)**: Sovereign 2-year yield differential (`Base − Quote`) with 20-day spread impulse.
3. **Momentum (Live Today / 4H / 1D / 5D / 20D)**: Single-call FMP batch quote with automatic EOD fallback (`FMP_BATCH_1CALL_EOD_FALLBACK`).
4. **Carry / Vol**: Risk-adjusted interest-rate carry normalized by annualized 20-day realized volatility (3% floor).
5. **60D Correlation & Overlap Guard (`|r| ≥ 0.75`)**: Flags redundant FX positions that effectively double-up identical macro factor exposure.

## 5. Anti-Epps Daily EOD Spillover & Regime-Shift Detector

Computing correlations between Tokyo, London, and New York instruments from intraday bars introduces severe **Epps-effect downward bias** because closing times do not coincide. Therefore, ΦARK WATCH computes both the 28-pair FX correlation matrix and the **10 FX × 11 Non-FX** spillover grid (`ES1, NQ1, YM1, XAUUSD, XAGUSD, HG1, CL1, BZ1, BTCUSD, ETHUSD, TLT`) exclusively on **aligned daily EOD log-returns**, supplemented by a 15-day EWMA correlation:

$$
\Delta r = r_{20D} - r_{60D}, \qquad \text{RegimeShift} \iff |\Delta r| \ge 0.35
$$

When `|Δr| ≥ 0.35`, the terminal emits an anomaly card highlighting whether a historical relationship (such as `USDJPY ↔ NQ1` or `DXY ↔ XAUUSD`) has strengthened or decoupled.

## 6. SNB Sight Deposits, MoF Intervention, RQ-09b Carry-Crash & Alerts

- **SNB Weekly Sight Deposits (`SNB:SIGHT_DEPOSITS_TOTAL`)**: Measures the rolling 4-week deposit change standardized over a 52-week lookback (`Z_4W`). A jump of `Z_4W ≥ +2.0σ` flags likely CHF-selling FX intervention ahead of quarterly official releases.
- **MoF Japan Official FX Intervention (`MOF_BOJ:FX_INTERVENTION_JPY_100M`)**: Tracks non-zero official intervention totals within a trailing 14-day window alongside BoJ verbal intervention flags on the live CB wire.
- **RQ-09b Carry-Crash Veto (`DISPLAY_ONLY_RQ09_V2`)**: Activates on high-beta carry pairs (`AUD/NZD/CAD` vs `JPY/CHF/USD` plus `USDJPY`/`USDCHF`) whenever `OFR FSI ≥ +2.0`, `VIX ≥ 28`, `MOVE ≥ 120`, or any G8 XCCY pair enters `USD_SHORTAGE` (held display-only after the 27-year strict-PIT `RQ-09v2` audit completed with 0/25 meeting `DSR > 0.95 & q < 0.05`).
- **4 Institutional 1-Click Alerts**: `fx_snb_sight_dep_surge`, `fx_mof_jpy_intervention`, `fx_carry_crash_gate`, and `fx_cb_verbal_intervention` are wired directly into both the FX Desk and the terminal Alert Center.
