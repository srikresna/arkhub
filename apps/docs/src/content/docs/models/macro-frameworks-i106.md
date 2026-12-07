---
title: "Macro Frameworks (I-106): Sector Rotation, G8 Fiscal Divergence & Dollar Smile"
description: "Specifications, formulas, PIT data boundaries, and empirical caveats for three DISPLAY_ONLY macro overlays: 11-Sector GICS Investment Clock, IMF WEO G8 Fiscal Policy Divergence and CAPB Impulse, and Dollar Smile Theory."
---

Item `I-106` extends ΦARK WATCH with three institutional cross-asset analytical lenses: the **11-Sector GICS Investment Clock**, **G8 Fiscal Policy Divergence (IMF CAPB Impulse and Twin Deficits)**, and the **Dollar Smile Theory** framework. All three engines are strictly point-in-time (PIT), degrade gracefully if individual series are delayed, and operate as contextual diagnostics without altering the core Master Compass v2 pillar weights (`pillars.py`) or 39-asset IMPACT calibration.

[Open Sector Rotation Clock ↗](https://watch.srikresna.tech/?page=flow_equity) · [Open G8 Fiscal Divergence ↗](https://watch.srikresna.tech/?page=liq_fiscal) · [Open Dollar Smile (Policy Rates) ↗](https://watch.srikresna.tech/?page=macro_rates) · [Open Dollar Smile (G8 FX Desk) ↗](https://watch.srikresna.tech/?page=desk_global_fx)

:::caution[Governance Boundary: DISPLAY_ONLY Telemetry]
All three `I-106` modules carry `calibration_status: "DISPLAY_ONLY"`. They make zero changes to `pillars.py`, Master Compass v2 regime scores, or active position sizing multipliers. Use them for cross-asset confirmation, regime diagnostics, and relative-value context alongside PIT-calibrated signals.
:::

---

## 1. Sector Rotation & Investment Clock (11 GICS Sectors)

The Sector Rotation & Investment Clock maps internal US equity sector leadership across all **11 GICS sector ETFs** relative to `SPY`: Materials (`XLB`), Communication Services (`XLC`), Energy (`XLE`), Financials (`XLF`), Industrials (`XLI`), Information Technology (`XLK`), Consumer Staples (`XLP`), Real Estate (`XLRE`), Utilities (`XLU`), Health Care (`XLV`), and Consumer Discretionary (`XLY`).

### Relative Strength Rotation (RRG-Style Coordinates)

For each sector ETF `i`, the engine computes 1D, 5D, 20D, and 60D returns, 20D relative return against `SPY`, and bounded Relative Rotation Graph (RRG) coordinates centered at `100`:

$$
\begin{aligned}
R_{i,t} &= \frac{P_{i,t}}{P_{\text{SPY},t}} \\
\text{RS-Ratio}_{i,t} &= \operatorname{clip}\!\left(100 + 2 \cdot z_{60d}\bigl(R_{i,t}\bigr),\; 90,\; 110\right) \\
\text{RS-Momentum}_{i,t} &= \operatorname{clip}\!\left(100 + 2 \cdot z_{20d}\bigl(\Delta_{20d}\text{RS-Ratio}_{i,t}\bigr),\; 90,\; 110\right)
\end{aligned}
$$

| RRG Quadrant | Condition | Interpretation |
|---|---|---|
| `LEADING` | `RS-Ratio >= 100` and `RS-Momentum >= 100` | Positive relative trend with accelerating momentum |
| `WEAKENING` | `RS-Ratio >= 100` and `RS-Momentum < 100` | Still outperforming `SPY`, but relative momentum is rolling over |
| `IMPROVING` | `RS-Ratio < 100` and `RS-Momentum >= 100` | Underperforming on trend, but relative momentum is turning upward |
| `LAGGING` | `RS-Ratio < 100` and `RS-Momentum < 100` | Negative relative trend with deteriorating momentum |

### Cyclical vs Defensive Basket Ratio

To summarize equity risk appetite without single-sector concentration, the engine constructs an equal-weighted normalized ratio of six cyclical sectors (`XLY`, `XLI`, `XLF`, `XLK`, `XLB`, `XLE`) against three defensive sectors (`XLP`, `XLU`, `XLV`):

$$
\begin{aligned}
\text{CycDef}_t &= \frac{\frac{1}{6}\sum_{c \in \mathcal{C}} \tilde{P}_{c,t}}{\frac{1}{3}\sum_{d \in \mathcal{D}} \tilde{P}_{d,t}} \\
Z_{\text{CycDef},t} &= z_{252d}\bigl(\text{CycDef}_t\bigr)
\end{aligned}
$$

The resulting 252-day Z-score classifies internal breadth as `CYCLICAL_LEAD`, `NEUTRAL`, or `DEFENSIVE_LEAD`, accompanied by 20D and 60D percentage changes and a 120-session daily ratio trail.

### Investment Clock & Dalio 4-Quadrant Mapping

Greetham (2004) mapped sector leadership to the four growth-versus-inflation phases of the Investment Clock. ΦARK WATCH links this clock directly to the live Dalio Quadrant (`dalio_quadrant`) and Global Liquidity Index phase (`gli_phase`), computing `clock_alignment_pct` (the share of favored sectors either outperforming `SPY` over 20D or positioned in `LEADING`/`IMPROVING`) and an empirical historical `quadrant_matrix` displaying 20D median relative return, hit rate versus `SPY`, and observation count `n_obs`:

| Dalio Quadrant | Investment Clock Phase | Favored GICS Sectors | Core Macro Mechanism |
|---|---|---|---|
| `GOLDILOCKS` | Recovery / Disinflationary Growth | `XLK`, `XLY`, `XLC`, `XLI` | Expanding growth with falling inflation supports long-duration growth multiples and consumer demand |
| `REFLATION` | Overheat | `XLE`, `XLB`, `XLF`, `XLI` | Rising nominal growth, firmer commodity prices, and steeper curves favor real-asset and rate-sensitive cyclicals |
| `STAGFLATION` | Stagflation | `XLE`, `XLU`, `XLP`, `XLV` | Slowing real activity paired with persistent inflation pressures margins, shifting flows toward energy and defensive earnings |
| `DEFLATION` | Contraction | `XLU`, `XLP`, `XLV`, `XLRE` | Falling growth and declining yields favor bond-proxy dividend sectors and non-cyclical staples |

:::caution[Empirical Caveat: Stangl, Jacobsen & Visaltanachoti (2009)]
Peer-reviewed backtests by Stangl, Jacobsen & Visaltanachoti (2009) across US business cycles found that textbook sector rotation delivers only `1.1%` to `2.3%` per year net outperformance even under perfect hindsight of NBER turning points, and real-time dating lag erodes most of that edge. Never trade the Dalio Quadrant sector mapping mechanically on its own; combine quadrant alignment with live `RS-Ratio` / `RS-Momentum` confirmation and the Cyclical/Defensive ratio.
:::

**Glossary Reference:** [`sector_rotation_clock`](/glossary/sector_rotation_clock/) · [`sector_rotation_pe`](/glossary/sector_rotation_pe/) · [`dalio_quadrant`](/glossary/dalio_quadrant/)

**Live Terminal View:** [Open Equity Flows & Sector Clock in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_equity)

**References:**
- Greetham, T. (2004), *The Investment Clock: Making Money from Macro*, Merrill Lynch Global Asset Allocation
- Stangl, J., Jacobsen, B. & Visaltanachoti, N. (2009), *Sector Rotation over Business-Cycles*, Managerial Finance 35(10)
- S&P Dow Jones Indices, *Global Industry Classification Standard (GICS) Methodology*

---

## 2. G8 Fiscal Policy Divergence & IMF CAPB Impulse

Monetary policy differentials alone cannot explain sovereign bond term premia or structural FX trends when fiscal trajectories diverge sharply across major economies. The G8 Fiscal Divergence module ingests Tier-0 annual data from the **IMF World Economic Outlook (WEO)** and **Fiscal Monitor** DataMapper API across **10 major economies** (`USA`, `DEU`, `FRA`, `ITA`, `GBR`, `JPN`, `CAN`, `AUS`, `CHE`, `NZL`).

### Canonical IMF Series Registry

| IMF WEO Indicator | Canonical Series ID | Unit | Analytical Meaning |
|---|---|---|---|
| `GGXCNL_NGDP` | `IMF_FISCAL:{ISO3}_BALANCE_GDP` | `% GDP` | General government net lending/borrowing (headline fiscal balance) |
| `GGXWDG_NGDP` | `IMF_FISCAL:{ISO3}_DEBT_GDP` | `% GDP` | General government gross debt stock |
| `GGCBP_G01_PGDP_PT` | `IMF_FISCAL:{ISO3}_CAPB_GDP` | `% Potential GDP` | Cyclically adjusted primary balance (CAPB) |
| `GGXONLB_G01_GDP_PT` | `IMF_FISCAL:{ISO3}_PRIMARY_GDP` | `% GDP` | Primary net lending/borrowing (before net interest payments) |
| `BCA_NGDPD` | `IMF_FISCAL:{ISO3}_CA_GDP` | `% GDP` | External current account balance |
| `GGXCNL_NGDP` (`t+1`) | `IMF_FISCAL:{ISO3}_BALANCE_F1` | `% GDP` | Next-year WEO headline fiscal balance forecast (`2027F`) |
| `GGCBP_G01_PGDP_PT` (`t+1`) | `IMF_FISCAL:{ISO3}_CAPB_F1` | `% Potential GDP` | Next-year WEO CAPB forecast (`2027F`) |

### Fiscal Impulse (`-ΔCAPB`), Interest Burden & Twin Deficits

Headline deficits widen automatically during recessions because tax receipts drop and unemployment transfers rise. Following Blanchard (1990) and the IMF Fiscal Monitor convention, ΦARK WATCH isolates discretionary fiscal stance using the negated annual change in the **Cyclically Adjusted Primary Balance (CAPB)**:

$$
\begin{aligned}
\text{FI}_t &= -\bigl(\text{CAPB}_t - \text{CAPB}_{t-1}\bigr) \\
\text{FI}_{t+1}^{F} &= -\bigl(\text{CAPB}_{t+1}^{F} - \text{CAPB}_t\bigr) \\
\Delta \text{Debt}_{3Y,t} &= \text{Debt}_t - \text{Debt}_{t-3} \\
\text{IntBurden}_t &= \max\!\left(0,\; \text{PrimaryBalance}_t - \text{FiscalBalance}_t\right) \\
\text{TwinBalance}_t &= \text{FiscalBalance}_t + \text{CurrentAccount}_t
\end{aligned}
$$

- **Sign Convention**: A **positive** Fiscal Impulse (`FI_t > 0`) means the cyclically adjusted primary balance deteriorated (discretionary stimulus / fiscal expansion). A **negative** Fiscal Impulse (`FI_t < 0`) means discretionary fiscal consolidation (tightening).
- **Stance Classification**:
  - `EXPANSIONARY`: `FI_t >= +0.35` percentage points of potential GDP
  - `CONSOLIDATION`: `FI_t <= -0.35` percentage points of potential GDP
  - `NEUTRAL`: `-0.35 < FI_t < +0.35` percentage points
- **US vs G7 ex-US Divergence**: The engine aggregates `us_minus_g7_balance_pp` and `us_minus_g7_impulse_pp` to quantify whether US fiscal thrust is widening relative to peer G7 economies (`DEU`, `FRA`, `ITA`, `GBR`, `JPN`, `CAN`), creating upward pressure on US real yields and ACM term premia when paired with tight central bank policy.

:::caution[Strict PIT Separation: Actuals (`<= 2026`) vs WEO Forecasts (`2027F`)]
IMF WEO releases publish historical actuals alongside multi-year projections through `t+5`. To prevent look-ahead bias and forecast contamination in historical time-series tables, canonical `IMF_FISCAL:{ISO3}_{METRIC}` series store strictly `year <= current_year` (`<= 2026`), while next-year projections (`2027F`) are isolated into dedicated `*_F1` forecast series (`IMF_FISCAL:{ISO3}_BALANCE_F1` and `IMF_FISCAL:{ISO3}_CAPB_F1`).
:::

### Transmission Channels & State Dependence

- **Output Multiplier State Dependence (Auerbach & Gorodnichenko, 2012)**: Fiscal multipliers are substantially larger during economic recessions and high labor slack than during full-employment expansions. Expansionary fiscal impulses late in an expansion tend to lift inflation pressure, real yields, and term premia rather than real output.
- **Twin Deficits Transmission (Corsetti & Müller, 2006)**: Persistent fiscal deficits combined with external current account deficits (`TwinBalance_t < 0`) increase reliance on foreign capital inflows. In open economies with persistent deficits, fiscal expansion tends to crowd out private investment, steepen long-end yields, and create medium-term currency vulnerability whenever foreign funding appetite slows.

**Glossary References:** [`imf_fiscal_impulse_capb`](/glossary/imf_fiscal_impulse_capb/) · [`twin_deficits_g8`](/glossary/twin_deficits_g8/) · [`acm_term_premium`](/glossary/acm_term_premium/) · [`net_liquidity`](/glossary/net_liquidity/)

**Live Terminal View:** [Open Liquidity & G8 Fiscal Divergence in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_fiscal)

**References:**
- Blanchard, O. (1990), *Suggestions for a New Set of Fiscal Indicators*, OECD Economics Department Working Papers No. 79
- Auerbach, A. J. & Gorodnichenko, Y. (2012), *Measuring the Output Responses to Fiscal Policy*, American Economic Journal: Economic Policy 4(2)
- Corsetti, G. & Müller, G. J. (2006), *Twin Deficits: Squaring Theory, Evidence and Common Sense*, Economic Policy 21(48)
- International Monetary Fund (IMF), *World Economic Outlook & Fiscal Monitor DataMapper API*

---

## 3. Dollar Smile Theory & USD Global Risk Factor

The **Dollar Smile Theory**, introduced by Stephen Jen (2001, 2005), describes a non-linear U-shaped relationship between macroeconomic regimes and the US Dollar. Rather than moving monotonically with global growth, the Dollar strengthens in **two opposite environments** (acute global risk-off funding stress on the Left Wing, and superior US growth and yield exceptionalism on the Right Wing) while weakening in the middle **Trough** during synchronized global recoveries.

Subsequent Bank for International Settlements (BIS) research by Avdjiev, Du, Koch & Shin (2016/2019, BIS WP 592) and Avdjiev, Bruno, Koch & Shin (2019, BIS WP 695) formalized the Left Wing mechanism: because the US Dollar is the dominant invoicing and wholesale funding currency, broad USD appreciation tightens global bank leverage constraints, widens negative Covered Interest Parity (CIP) cross-currency basis spreads, and acts as an independent **global risk factor** that contracts cross-border credit and real investment.

### 2-Axis PIT Coordinate Specification

ΦARK WATCH constructs the Dollar Smile strictly point-in-time from live series in `raw_observations` and `instrument_prices`, using rolling 252-day Z-scores averaged across all available legs on each axis:

$$
\begin{aligned}
X_t &= \frac{1}{|L_X|} \sum_{k \in L_X} z_{252d}\bigl(\text{Leg}_{X,k,t}\bigr) \\
Y_t &= \frac{1}{|L_Y|} \sum_{j \in L_Y} z_{252d}\bigl(\text{Leg}_{Y,j,t}\bigr)
\end{aligned}
$$

| Axis | Factor Domain | Constituent Legs (252D Rolling Z-Score) | Polarity |
|---|---|---|---|
| **X-Axis (`x_us_exceptionalism_z`)** | US Growth & Rate Exceptionalism vs Rest of World | 1. US vs G7 2Y sovereign yield spread (`FRED:DGS2` minus mean of available `DE`, `UK`, `JP`, `CA`, `AU`, `CH` 2Y yields)<br/>2. US vs RoW Economic Surprise spread (`ESI:US_MINUS_EU` or `ESI:US` vs `EA`/`GB`/`JP`)<br/>3. US vs G7 Policy Rate spread (`FRED:DFF` minus mean of G7 policy rates)<br/>4. US vs Euro/G7 OECD CLI differential (when available) | Higher `X` = stronger US relative growth and rate advantage |
| **Y-Axis (`y_global_stress_z`)** | Global Risk-Off & USD Funding Squeeze | 1. `OFR:FSI_TOTAL` (OFR Financial Stress Index)<br/>2. `FRED:VIXCLS` and `YAHOO:MOVE` (equity and rate volatility)<br/>3. `FRED:BAMLH0A0HYM2` (US High-Yield credit OAS)<br/>4. Negated 3M XCCY CIP basis (`-XCCY_3M` across `EURUSD`, `USDJPY`, `GBPUSD`, `AUDUSD`, `USDCHF`, `USDCAD`) | Higher `Y` = acute risk aversion and offshore USD funding scarcity |

### Regime Thresholds & Smile Position Mapping

Global funding stress overrides relative growth differentials when liquidity breaks, so `Y` is evaluated first:

$$
\text{Regime}(X_t, Y_t) =
\begin{cases}
\text{LEFT\_WING\_SAFE\_HAVEN}, & Y_t \ge +0.75 \\
\text{RIGHT\_WING\_US\_EXCEPTIONALISM}, & Y_t < +0.75 \text{ and } X_t > +0.35 \\
\text{TROUGH\_GLOBAL\_RECOVERY}, & Y_t < +0.75 \text{ and } X_t \le +0.35
\end{cases}
$$

$$
\text{smile\_position}_t =
\begin{cases}
-\min(2.5,\; 0.75 + Y_t), & \text{Left Wing} \\
\min(2.5,\; X_t), & \text{Right Wing} \\
\operatorname{clip}(X_t,\; -0.50,\; +0.35), & \text{Trough}
\end{cases}
$$

The engine pairs live coordinates with the Broad Trade-Weighted US Dollar (`FRED:DTWEXBGS`), spot `DXY`, and a 12 to 24 month PIT historical trajectory (`trail`) where each month-end coordinate uses strictly observations available on or before that month-end date.

### Cross-Asset Playbook by Dollar Smile Zone

| Zone | USD Bias (`smile_usd_bias`) | Broad USD / DXY | US Equities | Gold & Metals | Crypto | G8 FX & EM |
|---|---|---|---|---|---|---|
| **Left Wing (`Y >= +0.75`)** | `USD_BULLISH_STRESS` | Strong bid on offshore funding squeeze and deleveraging | Broad drawdown pressure as financial conditions tighten | Mixed initially on liquidity dash, then supported as real yields fall | Severe headwind; high-beta liquidity drain | Funding currencies (`USD`, `JPY`, `CHF`) outperform carry and EM FX |
| **Trough (`Y < +0.75`, `X <= +0.35`)** | `USD_BEARISH_RECOVERY` | Broad USD softens as capital rotates outside the US | Supportive global breadth; non-US and cyclicals often catch up | Constructive tailwind from softer USD and calm funding | Strong tailwind from expanding global dollar liquidity | Pro-cyclical and carry currencies (`AUD`, `NZD`, `EUR`, EM) outperform |
| **Right Wing (`Y < +0.75`, `X > +0.35`)** | `USD_BULLISH_GROWTH` | Firm USD supported by carry, rate spreads, and capital inflows | Resilient US leadership, especially large-cap quality and growth | Headwind from firmer real yields and strong USD | Selective; depends on net liquidity vs real-yield pressure | USD outperforms lower-yielding G8 peers (`EUR`, `JPY`, `CHF`) |

**Glossary References:** [`dollar_smile_theory`](/glossary/dollar_smile_theory/) · [`xccy_basis`](/glossary/xccy_basis/) · [`ofr_stfm_fsi`](/glossary/ofr_stfm_fsi/) · [`lustig_verdelhan_dol_carry`](/glossary/lustig_verdelhan_dol_carry/)

**Live Terminal Views:** [Open Policy Rates & Dollar ↗](https://watch.srikresna.tech/?page=macro_rates) · [Open G8 FX & Central Banks Desk ↗](https://watch.srikresna.tech/?page=desk_global_fx)

**References:**
- Jen, S. (2001, 2005), *The Dollar Smile Theory*, Morgan Stanley Global Currency Research
- Avdjiev, S., Du, W., Koch, C. & Shin, H. S. (2016; 2019), *The Dollar, Bank Leverage and Deviations from Covered Interest Parity*, BIS Working Papers No. 592 / AER: Insights 1(2)
- Avdjiev, S., Bruno, V., Koch, C. & Shin, H. S. (2019), *The Dollar Exchange Rate as a Global Risk Factor: Evidence from Investment*, BIS Working Papers No. 695 / IMF Economic Review 67(1)
