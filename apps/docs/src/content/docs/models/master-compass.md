---
title: "Master Compass v2 & Dalio Quadrant v2"
description: "Active formulas, weights, winsorization bounds, and academic references for Pillars A–F and the 4-quadrant Growth × Inflation matrix."
---

## Composite Regime Score Equation

Master Compass v2 aggregates six orthogonal macro pillars into a bounded composite score from `−2.0` (restrictive / stress) to `+2.0` (accommodative / expansionary). Every sub-factor z-score is winsorized at `±3σ` before weighted aggregation so a single extreme observation cannot hijack the regime reading.

$$
\text{Regime Score} = \operatorname{clip}\!\left(\frac{\sum_{k \in \{A..F\}} W_k \cdot z_k}{\sum_{k \in \{A..F\}} W_k},\; -2,\; +2\right), \qquad z_i^{\text{clip}} = \operatorname{clip}(z_i, -3, +3)
$$

| Regime Band | Label | Interpretation |
|---|---|---|
| `score ≥ +0.30` | **RISK-ON** | Accommodative macro backdrop supporting cyclical risk exposure |
| `−0.30 < score < +0.30` | **NEUTRAL / TRANSITION** | Mixed pillar alignment; avoid directional extrapolation from broad score alone |
| `score ≤ −0.30` | **RISK-OFF** | Restrictive policy, liquidity contraction, or elevated credit stress |

:::caution[Empirical Boundary: Do Not Apply Linearly to XAUUSD]
CRITICAL FINDING: Master Compass (RISK-ON/OFF) is NON-DIRECTIONAL for XAUUSD (20d Sharpe −0.08, Win Rate 48.5%, hac_p 0.58) because Gold rallies during both growth slowdowns (negative Pillar D, IC −0.080) and liquidity easing. Rely on IMPACT XAUUSD + DEFLATION Quadrant + EBP.
:::

## Pillars A–F Specification

### Pillar A (20%): Monetary Policy & Curve Stance (r−r* Gap, Δ60d 2Y, 10Y−3M)

$$
z_A = 0.45\cdot\bigl(-z((r_{\text{DFF}} - \pi_{1Y}^{e}) - r^*_{\text{HLW}}, 1260d)\bigr) + 0.35\cdot\bigl(-z(\Delta_{60d}\text{DGS2}, 1260d)\bigr) + 0.20\cdot z(\text{T10Y3M}, 1260d)
$$

**Primary Series:** `FRED:DFF`, `CLEVE:EXPINF_1Y`, `NYFED:HLW_RSTAR`, `FRED:DGS2`, `FRED:T10Y3M`

**Glossary Reference:** [`pillar_a`](/glossary/pillar_a/)

Measures short-term real rate restrictiveness versus Holston–Laubach–Williams r* (45%), 60-day 2Y yield repricing free of long-end term premium noise (35%), and the 10Y−3M banking curve slope (20%) to prevent false Risk-On signals during pre-recession bull-steepening.

**References:**
- Holston, Laubach & Williams (2017; 2023), NY Fed Staff Report No. 1063
- Engstrom & Sharpe (2019), Financial Analysts Journal 75(4); FEDS Notes (2022)
- Estrella & Mishkin (1998), Review of Economics and Statistics

### Pillar B (20%): Real Yield & Term Premium (Δ60d DFII10, Level DFII10, Δ60d ACM10Y)

$$
z_B = 0.40\cdot\bigl(-z(\Delta_{60d}\text{DFII10}, 1260d)\bigr) + 0.30\cdot\bigl(-z(\text{DFII10}, 1260d)\bigr) + 0.30\cdot\bigl(-z(\Delta_{60d}\text{ACMTP10}, 1260d)\bigr)
$$

**Primary Series:** `FRED:DFII10`, `NYFED:ACMTP10`

**Glossary Reference:** [`pillar_b`](/glossary/pillar_b/)

Prioritizes the 60-day change in 10Y TIPS real yields (40%) over static level (30%) to remove ZIRP-era baseline distortion, paired with 60-day ACM 10Y Term Premium shocks (30%) to separate fiscal duration risk from policy rate expectations.

**References:**
- Adrian, Crump & Moench (2013), 'Pricing the Term Structure with Linear Regressions', JFE 110(1)
- Ilmanen, Maloney & Ross (2014), AQR / JPM 40(3)
- Erb & Harvey (2013), 'The Golden Dilemma', Financial Analysts Journal

### Pillar C (15%): Underlying Inflation Persistence vs 2% Mandate (Core PCE, NY Fed MCT, Dallas Trim)

$$
z_C = 0.40\cdot\bigl(-z(|\text{CorePCE}_{\text{YoY}} - 2\%|, 60m)\bigr) + 0.35\cdot\bigl(-z(|\text{MCT} - 2\%|, 60m)\bigr) + 0.25\cdot\bigl(-z(|\text{DallasTrim} - 2\%|, 60m)\bigr)
$$

**Primary Series:** `FRED:PCEPILFE`, `NYFED:MCT`, `FRED:DALLAS_TRIM_12M`, `FRED:CPIAUCSL`

**Glossary Reference:** [`pillar_c`](/glossary/pillar_c/)

Scores negative absolute deviation −z(|π − 2%|) around the Fed's 2% mandate (decision I-071) so both overheating and deflation penalize stability. Combines Core PCE (40%), NY Fed Bayesian MCT (35%), and Dallas Trimmed Mean PCE (25%) to filter volatile outliers, while exposing signed heat_z for the Dalio Quadrant Y-axis.

**References:**
- Almuzara, Audoly & Melcangi (2023), NY Fed Multivariate Core Trend
- Neville, Draaisma, Funnell, Harvey & Van Hemert (2021), Man AHL / JPM 47(8)
- Dolmas & Koenig (Federal Reserve Bank of Dallas Trimmed Mean PCE)

### Pillar D (15%): Broad Economic Growth & Labor Slack (CFNAI-MA3, Sahm Rule, ICSA, CCSA)

$$
z_D = 0.45\cdot z(\text{CFNAI-MA3}, 60m) + 0.20\cdot\bigl(-z(\text{Sahm}, 60m)\bigr) + 0.20\cdot\bigl(-z(\text{ICSA}, 260w)\bigr) + 0.15\cdot\bigl(-z(\text{CCSA}, 260w)\bigr)
$$

**Primary Series:** `FRED:CFNAIMA3`, `FRED:SAHMREALTIME`, `FRED:ICSA`, `FRED:CCSA`

**Glossary Reference:** [`pillar_d`](/glossary/pillar_d/)

Combines the 85-series Chicago Fed CFNAI-MA3 composite (45%), real-time Sahm Rule recession indicator (20%), initial jobless claims ICSA (20%), and continuing claims CCSA (15%). In 1973–2026 PIT tests, Pillar D is one of the strongest alpha contributors for US equities and crypto.

**References:**
- Stock & Watson (1999), 'Forecasting Inflation / Principal Component Activity Indexes' (basis CFNAI)
- Sahm (2019), 'Direct Stimulus Payments to Individuals', Brookings / Hamilton Project (Sahm Rule ≥ 0.50)

### Pillar E (15%): US Net Liquidity & Bank Reserves (WALCL − TGA − RRP, WRESBAL)

$$
z_E = 0.60\cdot z\bigl(\Delta_{13w}(\text{WALCL} - \text{TGA} - 1000\cdot\text{RRP}), 260w\bigr) + 0.40\cdot z(\Delta_{13w}\text{WRESBAL}, 260w)
$$

**Primary Series:** `FRED:WALCL`, `FISCAL:TGA_DAILY`, `FRED:RRPONTSYD`, `FRED:WRESBAL`

**Glossary Reference:** [`pillar_e`](/glossary/pillar_e/)

Tracks 13-week (quarterly) changes in US Net Liquidity (WALCL − TGA − RRP, 60%) and bank reserve balances WRESBAL (40%) over a 5-year (260-week) rolling window. Quarterly liquidity flows capture QE/QT shifts and Treasury General Account drains.

**References:**
- Federal Reserve H.4.1 Statistical Release & U.S. Treasury Daily Treasury Statement (DTS)
- Lopez-Salido & Vissing-Jorgensen (2023), 'Reserve Demand, Interest Rate Control, and Quantitative Tightening'

### Pillar F (15%): Credit Stress, Financial Conditions & Volatility (ANFCI, CMDI, VIX/VXV)

$$
z_F = 0.45\cdot\bigl(-z(\text{ANFCI}, 520w)\bigr) + 0.35\cdot\bigl(-z(\text{CMDI}, 520w)\bigr) + 0.20\cdot\bigl(-z(\text{VIX}/\text{VXV}, 1260d)\bigr)
$$

**Primary Series:** `FRED:ANFCI`, `EODHD:CMDI`, `FRED:VIXCLS`, `FRED:VXVCLS`

**Glossary Reference:** [`pillar_f`](/glossary/pillar_f/)

Combines the 105-series Chicago Fed ANFCI (45%, 520w), NY Fed / EODHD Corporate Market Distress Index CMDI (35%, 520w) to overcome FRED HY OAS 3-year ICE license truncation (D-032), and VIX/VXV term structure (20%, 1260d). Empirically the strongest crash-avoidance pillar for crypto (Sharpe +0.82).

**References:**
- Brave & Butters (2011; 2012), Chicago Fed Adjusted National Financial Conditions Index (ANFCI)
- Boyarchenko, Kovner & Shachar (2022), NY Fed Corporate Bond Market Distress Index (CMDI)

## Dalio Quadrant v2 (Growth × Signed Inflation Heat)

Pillar C's stability score penalizes absolute deviation `|π − 2%|` because both overheating and deflation destabilize risk assets. The Dalio Quadrant Y-axis explicitly separates sign via `heat_z` (`+` above 2% mandate, `−` below 2% mandate) crossed against Pillar D real growth.

$$
X = z_D, \qquad Y = \text{heat\_z} = 0.40\cdot z(\text{CorePCE} - 2\%) + 0.35\cdot z(\text{MCT} - 2\%) + 0.25\cdot z(\text{DallasTrim} - 2\%)
$$

```mermaid
flowchart TD
  X["Axis X: Pillar D (CFNAI-MA3 + Sahm + Claims)"] --> Q1["GOLDILOCKS<br/>X >= 0, Y < 0<br/>Equities, Crypto, Duration"]
  X --> Q2["REFLATION<br/>X >= 0, Y >= 0<br/>Commodities, Cyclicals, USD"]
  X --> Q3["STAGFLATION<br/>X < 0, Y >= 0<br/>Defensive Cash, Gold, Energy"]
  X --> Q4["DEFLATION<br/>X < 0, Y < 0<br/>Sovereign Duration, Gold (Top Quadrant)"]
  Y["Axis Y: Signed heat_z (Core PCE, MCT, Dallas Trim vs 2%)"] --> Q1
  Y --> Q2
  Y --> Q3
  Y --> Q4
```

See full 1973–2026 empirical quadrant returns on [PIT Backtest Results](/backtest/results/) or inspect live pillar readings on [Regime Compass & Dalio in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass).
