---
title: "Pre-Event Scenarios, Strict-PIT Nowcasts & Breaking News Catalysts"
description: "From-zero institutional guide to strict-PIT macro nowcast ensembles (NFP, ISM Manufacturing, Retail Sales, Japan Core CPI, and 7 non-US central banks) with RQ-10 OOS validation, the 1-Click Pre-Event Scenario Playbook across 16 assets, Global G8+China Event Studies, 8-ETF intraday 08:30/14:00 ET windows, and the empirical Breaking News Catalyst Impact Engine."
---

Every scheduled macroeconomic release and sudden geopolitical headline forces markets to reprice expectations in seconds. Before the print hits the wire, traders face two practical questions: **does live high-frequency data point away from economist consensus**, and **if the number surprises hot, in-line, or cold, how much could each asset and my open book realistically move?**

This page walks from first principles through the five pillars of the **I-107 Event Scenarios, Strict-PIT Nowcast & Breaking Catalyst** engine in ΦARK WATCH. It extends the [Macro Event Intelligence & DJKS Jump](/quant/event-intelligence/) foundation with causal statistical nowcasting, interactive 1-click scenario pricing across 16 cross-asset markets (including all 7 FX Majors), dedicated Global G8+China event studies, 8-ETF intraday release dissection, and a deterministic breaking-news impact table.

[Open Event Scenarios & Nowcast in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit) · [Open Breaking Catalyst Feed ↗](https://watch.srikresna.tech/?page=events_news)

:::caution[Probabilistic Context · Not Point Forecast (DISPLAY_ONLY)]
Every nowcast card, pre-event scenario row, global event study, and breaking news catalyst table carries `displayOnly: true` (`DISPLAY_ONLY`). None of these modules alter `arkwatch/signals/pillars.py`, Master Compass v2 regime weights, or calibrated 14-asset IMPACT sizing until separate out-of-sample PIT validation (`RQ-10`) passes. Treat every number here as **probabilistic pre-event risk context**, never as a deterministic point forecast of the upcoming release print or exact target price.
:::

---

## 1. Strict-PIT Macro News Nowcast Ensembles & `RQ-10` Validation

### Starting from Zero: Why Nowcasts Beat Waiting for Consensus

Economist consensus is simply the average guess published by bank analysts several days before an official data release. Because markets already bake consensus into prices before the clock strikes `08:30 ET` (`19:30 WIB` during US daylight saving time, `20:30 WIB` during standard time), prices move only on the **surprise** (actual minus consensus). If you have never studied economic surprises before, start with [Block I: Calendar, Events & Surprise Index](/start-here/explained/09-block-i-calendar-surprise/).

A **nowcast** estimates the current-month release *before* it is published by combining real-time economic footprints that arrive earlier in the month: private payroll trackers, weekly jobless claims, regional Federal Reserve factory surveys, consumer sentiment, and Tokyo price prints. However, naive statistical models often look brilliant on paper only because they accidentally peek at future data revisions or future variance (**look-ahead bias**).

ΦARK WATCH enforces **Strict Point-in-Time (PIT)** discipline across every release date `ev_day`:

1. **Strict Causal Training (`train_date < ev_day`)**: The regression is re-estimated from scratch before every historical release using only observations published strictly prior to `ev_day`, with a minimum training depth of `min_train = 24` releases.
2. **In-Window Standardization & Winsorization**: Predictor means and standard deviations are computed strictly inside the training window, and extreme predictor outliers are winsorized to `[-4, +4]` so one crisis month never hijacks the slope.
3. **Closed-Form Ridge Regularization (`λ = 10.0`)**: Instead of unconstrained Ordinary Least Squares (which overfits small macro samples), the engine applies a closed-form Ridge penalty to shrink noisy predictor weights toward zero:

$$
\begin{aligned}
\hat{\beta}_{<t} &= \left(X_{<t}^{\top} X_{<t} + \lambda I\right)^{-1} X_{<t}^{\top} y_{<t}, \qquad \lambda = 10.0 \\
\text{NowcastSkewZ}_t &= \frac{\hat{y}_t - \text{Consensus}_t}{\sigma_{\text{PIT},\,\le t-1}}
\end{aligned}
$$

4. **Calendar Deduplication & Strict Unit Guard**: Economic calendars sometimes store 2 to 3 duplicate rows for the same indicator on the same release date. Before computing the expanding 36-release historical surprise standard deviation (`σ_PIT`), the engine deduplicates strictly per `(canonical_key, release_date)` so duplicate prints never artificially shrink `σ_PIT` or inflate sample count `n`. Likewise, if a nowcast unit and consensus unit do not match (for instance `%` versus `K`), the engine strictly returns `nowcastSkewZ = None` instead of dividing incompatible scales.

### The 4 Strict-PIT Statistical Nowcast Ensembles + 7 Non-US Central Banks

Alongside official US nowcasts (Cleveland Fed Inflation Nowcasting, Atlanta Fed GDPNow, CME FedWatch) and full Kalshi/Polymarket prediction-market distribution moments (mean, standard deviation, skew, and tail probabilities), the `macro_news_nowcast.py` engine runs four strictly causal Ridge ensembles plus implied rate paths for seven major non-US central banks:

| Release Family | Economy & Unit | Target Series | Strictly Causal Leading Predictors (`ts < ev_day`) | Key Institutional Safeguard |
|---|---|---|---|---|
| **`NFP`** | US (`K`, thousands of jobs) | `NON FARM PAYROLLS` (pre-2021 history stitched via `ΔFRED:PAYEMS` for 100+ months) | `Δ(FRED:ADPMNUSNERSA / 1000.0)`, `ΔFRED:IC4WSA`, `NYFED:ESMS_EMPLOYMENT`, `RICHMOND:MFG_EMPLOYMENT`, `PHILLY:ADS`, `FRED:WEI`, lagged `ΔPAYEMS` (`lag 1`) | **ADP `/1000` Unit Alignment**: FRED stores ADP private payrolls in single persons (around `133,028,000`), while NFP is reported in thousands (`K`). Dividing ADP by `1000.0` before differencing eliminates a `1000x` scale distortion. |
| **`ISM_MFG`** | US (`pts`) | `ISM MANUFACTURING PMI` | Regional Fed manufacturing surveys released 1 to 2 weeks ahead: `NYFED:ESMS_HEADLINE`, `NYFED:ESMS_NEW_ORDERS`, `FRED:GACDFSA066MSFRBPHI` (Philly), `RICHMOND:MFG_COMPOSITE`, `FRED:BACTSAMFRBDAL` (Dallas) | Same-month surveys publish strictly before national ISM (`ts < ev_day`), capturing factory order momentum with zero look-ahead. |
| **`RETAIL_SALES`** | US (`%`, MoM) | `RETAIL SALES MOM` | `FRED:WEI` (4-week delta), `PHILLY:ADS`, `ΔFRED:UMCSENT`, `ΔFRED:IC4WSA` | Combines weekly real activity, labor claims, and consumer confidence to detect spending inflection points before Census prints. |
| **`JP_CORE_CPI`** | Japan (`%`, YoY) | `JP:CORE INFLATION RATE YOY` | `JP:TOKYO CORE CPI YOY` (published roughly 3 weeks earlier) plus lagged national `JP:CORE INFLATION RATE YOY` | Tokyo Core CPI tracks metropolitan price changes weeks ahead of the national print, making it Japan's highest-signal causal inflation lead. |
| **7 Non-US CB Paths** | `EU`, `UK`, `JP`, `AU`, `CA`, `CH`, `NZ` | `ECB_RATE`, `BOE_RATE`, `BOJ_RATE`, `RBA_RATE`, `BOC_RATE`, `SNB_RATE`, `RBNZ_RATE` | Implied meeting-by-meeting rate paths from `g7_cb_watch` (OIS, ESTR, SONIA, Tokyo GC Repo, AONIA, CORRA, SARON, OCR strips) | Aligns market-implied hike/cut odds against economist policy-rate consensus across every G8 central bank. |

### `RQ-10` Expanding Out-of-Sample (OOS) Validation Gate

A statistical nowcast earns trust only if it beats or adds directional skill over economist consensus **out-of-sample**, meaning on releases the model had never seen when it made the prediction. Every statistical nowcast card surfaces its live `RQ-10` OOS validation metrics:

$$
\begin{aligned}
\text{RMSE} &= \sqrt{\frac{1}{n_{\text{OOS}}} \sum_{k=1}^{n_{\text{OOS}}} \left(\hat{y}_k - y_k\right)^2} \\
\text{Skill}_{\text{vs Cons}}(\%) &= \left(1 - \frac{\text{RMSE}_{\text{model}}}{\text{RMSE}_{\text{consensus}}}\right) \times 100\% \\
\text{DirectionHitRate}(\%) &= \frac{1}{n_{\text{sig}}} \sum_{\substack{k:\; |\hat{y}_k - c_k| \ge 0.5\,\sigma_{\text{PIT},k}}} \mathbf{1}\!\left[\operatorname{sign}(\hat{y}_k - c_k) = \operatorname{sign}(y_k - c_k)\right] \times 100\%
\end{aligned}
$$

- **`nOos`**: Count of strictly causal out-of-sample releases evaluated after the initial `min_train = 24` warm-up.
- **`RMSE vs Consensus` & `Skill %`**: Positive `skillVsConsensusPct > 0` means the PIT model produced smaller squared forecast errors than Wall Street consensus; negative skill means consensus remained more accurate on raw level.
- **`Direction Hit Rate %`**: Measures how often the model correctly predicted the *side* of the surprise (hotter vs colder than consensus) specifically when the signal was large enough to matter (`|Nowcast - Consensus| >= 0.5 * σ_PIT`).

| Validation Pill | Qualification Rule | How to Use It Before a Release |
|---|---|---|
| **`VALIDATED`** | `nOos >= 12` AND (`skillVsConsensusPct > 0` OR `directionHitRatePct >= 55.0%`) | Verified historical edge; usable as a probabilistic skew input when sizing pre-event hedges or reviewing scenarios. |
| **`EXPERIMENTAL`** | `nOos >= 12`, but `skillVsConsensusPct <= 0` AND `directionHitRatePct < 55.0%` | Informational context only; model has sufficient OOS history but has not yet demonstrated consistent outperformance over consensus. |
| **`LOW_SAMPLE`** | `nOos < 12` | Too few completed out-of-sample releases for statistical confidence; rely on the full scenario range (`Hot / In-Line / Cold`) rather than leaning on nowcast direction. |

---

## 2. 1-Click Pre-Event Scenario Playbook (`Hot +1.5σ / In-Line 0σ / Cold -1.5σ`)

### Starting from Zero: Why Prepare an If-Then Map Before the Print

When a major release drops, spreads widen and candles whip in milliseconds. Trying to calculate pip distances, check option implied moves, and estimate open-book P&L *after* the headline flashes guarantees emotional execution. The **1-Click Pre-Event Scenario Playbook** (`packages/shared/src/watchEventScenario.ts`) runs the exact same pure math across both the API and the terminal UI so you can inspect three canonical outcomes (`HOT +1.5σ`, `IN_LINE 0σ`, `COLD -1.5σ`) or type any custom print value before the release.

```mermaid
flowchart TD
  RAW["Raw Print or Slider Z (-3σ to +3σ)<br/>z = clip((RawPrint - Consensus) / σ_PIT, -5, +5)"] --> BETA["Regime-Conditional Slope β (%/σ)<br/>Active ρ_SB Regime (n >= 5) or Pooled Fallback (LOW_SAMPLE)"]
  BETA --> MOVE["Estimated D0 Move %, Target Price & FX Pips<br/>16 Assets incl. All 7 FX Majors"]
  MOVE --> VOL["DJKS σ_J Vol Pricing (18 Assets)<br/>UNDERPRICED_VOL / FAIRLY_PRICED / IV_CRUSH_RISK"]
  MOVE --> COT["Inverse-FX CFTC COT Crowding<br/>Negate 6J, 6C, 6S -> SQUEEZE_RISK / CROWDED_TAILWIND"]
  MOVE --> GEX["Dealer GEX Gamma Amplifier<br/>NEG_GAMMA_ACCEL / POS_GAMMA_DAMPEN / NEUTRAL"]
  VOL --> BOOK["Open CRM Book P&L Impact<br/>Estimated Dollar PnL and % Equity across HOT / IN_LINE / COLD"]
  COT --> BOOK
  GEX --> BOOK
```

### Step 1: Translating a Raw Print into Surprise `Z`, Target Price & FX Pips

Suppose US Core CPI consensus is `0.3%` MoM and historical expanding surprise volatility `σ_PIT` is `0.10%`. Typing a hypothetical raw print of `0.45%` into the Playbook converts it automatically into `+1.5σ` (the `HOT` scenario). The engine guards against zero or non-finite `σ_PIT` (returning `null`) and clamps extreme custom inputs to `[-5, +5]`:

$$
\begin{aligned}
z &= \operatorname{clip}\!\left(\frac{\text{RawPrint} - \text{Consensus}}{\sigma_{\text{PIT}}},\; -5,\; +5\right) \\
\widehat{\Delta P}_{D0}(\%) &= \beta_{\text{selected}} \cdot z \\
\widehat{P}_{\text{target}} &= P_{\text{spot}} \cdot \left(1 + \frac{\widehat{\Delta P}_{D0}}{100}\right) \\
\widehat{\text{Pips}} &= \frac{\widehat{P}_{\text{target}} - P_{\text{spot}}}{\text{PipSize}}, \qquad \text{PipSize} = \begin{cases} 0.01 & \text{JPY pairs (USDJPY)} \\ 0.0001 & \text{non-JPY FX majors} \end{cases}
\end{aligned}
$$

- **16-Asset Cross-Asset Coverage (`INTEL_ASSETS`)**: `ES1`, `NQ1`, `XAUUSD`, `XAGUSD`, `CL1`, `DXY`, all **7 FX Majors** (`EURUSD`, `USDJPY`, `GBPUSD`, `AUDUSD`, `USDCAD`, `USDCHF`, `NZDUSD`), `BTCUSD`, `ETHUSD`, and `TLT`.
- **Transparent Regime Fallback (`ACTIVE_REGIME` vs `POOLED_FALLBACK`)**: Macro sensitivity `β` (`%/σ`) depends on whether markets currently trade in an **Inflation / Rates Regime** (`ρ_SB > +0.10`) or a **Growth Regime** (`ρ_SB < -0.10`). However, splitting history into regimes can leave a specific event-regime cell with very few observations. Whenever the active regime cell has `n >= 5` episodes, the Playbook uses the active regime slope (`slopeSource: "ACTIVE_REGIME"`). Whenever `n < 5`, it transparently switches to the all-regime pooled slope (`slopeSource: "POOLED_FALLBACK"`) and sets `lowSample: true` so noisy tiny-sample slopes never distort your scenario table.

### Step 2: DJKS Options-Implied Vol Pricing (`σ_J`, 18 Assets)

An estimated `+0.90%` move in `EURUSD` means something completely different depending on whether the options market is already pricing a `1.10%` jump (expensive protection) or only a `0.55%` jump (cheap convexity). The Playbook compares the scenario's historical move magnitude against the **Dubinsky-Johannes-Kaeck-Seeger (DJKS)** expected absolute event jump `E[|r_J|] ≈ 0.798 * σ_J` across **18 assets** (adding `USDCAD` via CME `CAVL`, `USDCHF` via `FXVL`/20D realized vol proxy, and `NZDUSD` via 20D realized vol fallback to the core 15-asset surface):

$$
\text{ImpliedMoveRatio} = \frac{\left|\widehat{\Delta P}_{D0}\right|}{\mathbb{E}\bigl[|r_J|\bigr]}
$$

| Vol Pricing Tag | Trigger Condition | Practical Trading Meaning |
|---|---|---|
| **`UNDERPRICED_VOL`** | `ImpliedMoveRatio >= 1.15` | Historical macro sensitivity implies a move at least 15% larger than the options market is pricing; breakout acceleration and long-gamma structures carry favorable asymmetry. |
| **`IV_CRUSH_RISK`** | `|z| < 0.35` AND `preEventIvPctl >= 75` | Pre-event implied volatility sits in the top quartile of its trailing 252-day range; an in-line print typically drains option premium rapidly and traps late breakout chasers. |
| **`FAIRLY_PRICED`** | All other states | Options-implied jump aligns closely with historical beta; focus on positioning skew and post-release confirmation rather than expecting a pure volatility mispricing. |

### Step 3: Inverse-FX CFTC COT Crowding & Squeeze Asymmetry

Institutional positioning acts like dry fuel around news events. If leveraged funds are already heavily net long an asset (`cotZ >= +1.5σ`) and a macro shock pushes price *against* them, forced liquidations amplify the initial move (**squeeze risk**).

There is a classic operational trap in FX data that trips up many retail and quant systems: **CME FX futures for Yen (`6J`), Canadian Dollar (`6C`), and Swiss Franc (`6S`) quote foreign currency per US Dollar**, which is the exact mathematical reciprocal of standard spot quotes (`USDJPY`, `USDCAD`, `USDCHF`). If leveraged funds are heavily long `6J` futures (betting on a stronger Yen), they are actually **short spot `USDJPY`**. Failing to invert the sign flips `CROWDED_LONG` into `CROWDED_SHORT` and points every squeeze warning backward.

ΦARK WATCH fixes this permanently at the data layer (`INVERSE_SPOT_COT_ASSETS = {"USDJPY", "USDCAD", "USDCHF"}`, mapped to verified CFTC contract codes `EURUSD: 099741`, `USDJPY: 097741`, `GBPUSD: 096742`, `AUDUSD: 232741`, `USDCAD: 090741`, `USDCHF: 092741`, `NZDUSD: 112741`, plus `XAGUSD: 084691`, `CL1: 067651`, `ETHUSD: 146021`):

$$
z_{\text{COT,spot}} = \begin{cases} -z_{\text{COT,CME}} & \text{if } \text{sym} \in \{\text{USDJPY},\, \text{USDCAD},\, \text{USDCHF}\} \\ +z_{\text{COT,CME}} & \text{otherwise} \end{cases}
$$

With polarity unified so `+z` **always** means **Crowded Long Spot** (`>= +1.5σ` = `CROWDED_LONG`, `<= -1.5σ` = `CROWDED_SHORT`, else `NEUTRAL`), the Playbook assigns three crowding flags per scenario:

- **`SQUEEZE_RISK`**: `|cotZ| >= 1.5` and the estimated scenario move opposes the crowded side (for example, crowded long spot hit by a negative-move shock), creating forced stop-out fuel.
- **`CROWDED_TAILWIND`**: `|cotZ| >= 1.5` and the estimated move runs *with* the crowded side (smooth initial push, but watch closely for profit-taking fades into the close).
- **`NEUTRAL`**: Positioning sits inside `(-1.5σ, +1.5σ)` without extreme crowding asymmetry.

### Step 4: Dealer GEX Gamma Amplifier & Open CRM Book P&L

Options dealers continuously delta-hedge their inventory across strikes (explained in full in [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)). Combining live Black-76 Dealer GEX with macro scenarios reveals whether derivatives market makers will **accelerate** or **absorb** the news shock:

- **`NEG_GAMMA_ACCEL`**: Spot sits below the Zero-Gamma Flip (`Net GEX < 0`). Dealers must sell into drops and buy into rallies to stay delta-neutral, mechanically amplifying post-event trends.
- **`POS_GAMMA_DAMPEN`**: Spot sits above the Zero-Gamma Flip (`Net GEX > 0`). Dealers sell rallies and buy dips, pinning price near OI Call/Put Walls and encouraging post-spike fades.
- **`NEUTRAL`**: Spot sits near neutral gamma or no listed CME options surface applies.

Finally, `computePortfolioEventScenarioImpact` projects every scenario (`HOT`, `IN_LINE`, `COLD`, `CUSTOM`) directly onto your active open trades from the CRM book using canonical FX quote-currency notional safety:

$$
\begin{aligned}
\widehat{\text{PnL}}_{\$,\,s} &= \sum_{i \in \text{OpenBook}} \text{SignedNotional}_{i} \cdot \frac{\widehat{\Delta P}_{i,s}}{100} \\
\widehat{\text{PnL}}_{\%,\,s} &= \frac{\widehat{\text{PnL}}_{\$,\,s}}{\text{AccountEquity}} \times 100\%
\end{aligned}
$$

Seeing before the release that a `HOT +1.5σ` print implies `-2.4%` equity drawdown across three correlated long-gold and long-EURUSD tickets lets you trim or hedge calmly *before* liquidity thins.

---

## 3. Global G8+China Event Studies & 8-ETF Intraday `08:30 / 14:00 ET`

### Why Non-US Releases Matter & Dedicated Snapshot Architecture

US CPI and NFP dominate global risk appetite, yet major swings in `EURUSD`, `USDJPY`, `GBPUSD`, `AUDUSD`, `USDCAD`, `USDCHF`, `NZDUSD`, gold, and crude oil are frequently triggered by non-US central banks, domestic inflation surprises, and Chinese factory activity.

To preserve fast terminal performance without bloating the US event-study payload (`quant:event_studies`, already near its `900 KB` budget), ΦARK WATCH isolates non-US studies into a dedicated snapshot **`quant:global_event_studies`** capped strictly at **`<= 400 KB`** (automatically trimming `recentPrints` from 10 to 5 if needed to stay under budget).

### Coverage Across 8 Economies & Canonical Release Families

Every family normalizes country aliases cleanly (including `GB`/`UK`), deduplicates per `(family, ev_day)`, computes strictly expanding `surpriseZ` (minimum 4 observations, 36-release trailing window), measures `D0`, `D+1`, and `D+5` return distributions across four surprise buckets (`ALL`, `BELOW_1SIGMA`, `IN_LINE`, `ABOVE_1SIGMA`), estimates both pooled and `ρ_SB` regime-conditional `β` (`%/σ`), and tracks strictly post-event `continuationRatePct` (`P_{t+5}/P_t - 1` aligned with `D0` direction):

| Economy | Canonical Release Families | Primary Affected Cross-Asset Markets |
|---|---|---|
| **Eurozone & Germany (`EU`/`DE`)** | `EU_CPI`, `EU_ECB_RATE`, `EU_PMI`, `DE_IFO_ZEW` | `EURUSD`, `DXY`, `ES1`, `XAUUSD`, `TLT` |
| **United Kingdom (`UK`/`GB`)** | `UK_CPI`, `UK_BOE_RATE`, `UK_JOBS`, `UK_RETAIL` | `GBPUSD`, `EURUSD`, `DXY`, `TLT` |
| **Japan (`JP`)** | `JP_TOKYO_CPI`, `JP_NATIONAL_CPI`, `JP_BOJ_RATE`, `JP_TANKAN` | `USDJPY`, `DXY`, `XAUUSD`, `ES1`, `NQ1` |
| **Australia (`AU`)** | `AU_CPI`, `AU_RBA_RATE`, `AU_JOBS` | `AUDUSD`, `NZDUSD`, `XAUUSD`, `CL1` |
| **Canada (`CA`)** | `CA_CPI`, `CA_BOC_RATE`, `CA_JOBS` | `USDCAD`, `CL1`, `DXY` |
| **Switzerland (`CH`)** | `CH_CPI`, `CH_SNB_RATE` | `USDCHF`, `EURUSD`, `XAUUSD` |
| **New Zealand (`NZ`)** | `NZ_CPI`, `NZ_RBNZ_RATE` | `NZDUSD`, `AUDUSD` |
| **China (`CN`)** | `CN_PMI`, `CN_CPI_RETAIL` | `AUDUSD`, `CL1`, `XAUUSD`, `XAGUSD`, `ES1` |

### 8-ETF Intraday `08:30 / 14:00 ET` Dissection & FOMC Statement vs Presser Split

Daily close-to-close candles (`D0`) often hide the real battlefield of a macro release. A hot `08:30 ET` CPI print can drop equities `-1.2%` in the first 15 minutes and still finish the day green if bond yields reverse by the afternoon. The upgraded intraday event-study module (`event_studies_intraday.py`) expands coverage from 4 to **8 liquid ETF proxies** (`DEFAULT_INTRADAY_SYMBOLS`):

| Asset Group | Liquid Intraday ETF Proxies | What They Capture at Release Time |
|---|---|---|
| **US Equities & Long Rates** | `SPY` (S&P 500), `QQQ` (Nasdaq 100), `TLT` (20Y+ Treasury) | Equity duration sensitivity and immediate Treasury curve repricing |
| **Precious Metals** | `GLD` (Gold), `SLV` (Silver) | Real-yield and dollar impulse on bullion and high-beta silver |
| **FX Majors Proxies** | `UUP` (US Dollar), `FXE` (Euro), `FXY` (Japanese Yen) | Direct intraday FX reaction without waiting for EOD spot closes |

Three methodological upgrades keep intraday readings trustworthy:

1. **Graceful Partial Degradation**: If any single ETF intraday feed is missing or delayed, the remaining 7 symbols still compute cleanly under `PARTIAL` status rather than failing the entire study.
2. **Accurate Bar-Close Offset Alignment**: Intraday returns measure strictly from the pre-release anchor bar to the exact bar-close `+interval` boundary so minute-bar timestamps never look ahead across the release second.
3. **FOMC Statement (`14:00 ET`) vs Press Conference (`14:30 ET`) Split**: Federal Reserve days contain **two separate catalysts** 30 minutes apart. The `14:00 ET` statement and Summary of Economic Projections (Dot Plot) trigger an algorithmic knee-jerk move, while the Chair's `14:30 ET` Press Conference Q&A frequently confirms or completely reverses that initial reaction. Splitting `14:00 ET` and `14:30 ET` windows lets swing traders see historically whether a hawkish statement gets walked back during Q&A.

---

## 4. Empirical Breaking News Catalyst Impact Engine (Zero-LLM)

### Starting from Zero: Handling Unscheduled Shocks Without Hallucination

Calendar events come with countdown timers; **breaking news shocks** (sudden BoJ currency intervention, surprise tariff announcements, geopolitical oil disruptions, or regional bank credit scares) arrive unannounced. Asking a generative LLM "how much will `USDJPY` fall if the BoJ intervenes?" invites plausible-sounding fabricated numbers.

ΦARK WATCH takes the opposite route in `news_catalyst_impact.py` (stored in a dedicated **`quant:news_catalyst_impact <= 120 KB`** snapshot): **100% deterministic classification and 100% empirical historical return measurement, with zero LLM calls and zero invented forecasts**.

1. **Three Verifiable Inputs**: Classifies active headlines strictly by matching deterministic rules across `market_news`, hawk/dove central-bank communication scores from `fx_cb_communications`, and abnormal headline surges where `news_velocity` reaches `velocity_ratio >= 1.8` over the trailing 24 hours.
2. **5-Day Episode Deduplication**: A breaking shock often generates dozens of follow-up articles over 48 to 72 hours. Counting every headline as an independent data point would falsely inflate sample size `n`. The engine collapses each archetype's historical triggers to **at most 1 episode per 5-day window**.
3. **Empirical `D0 / D+1 / D+5` Distribution & `LOW_SAMPLE` Disclosure**: For every archetype and affected asset, the engine measures actual realized **median return**, **interquartile range (IQR)**, **directional hit rate**, and exact **sample count `n`**. Any cell with **`n < 5`** is explicitly tagged **`lowSample: true` (`LOW_SAMPLE`)** so thin historical precedent is never mistaken for a high-confidence rule.

### The 12 Deterministic Catalyst Archetypes

| # | Archetype ID | Deterministic Trigger Domain | Primary Monitored Assets |
|---|---|---|---|
| 1 | `FED_HAWKISH` | Higher-for-longer Fed rhetoric, pushback against rate cuts, upside inflation warnings | `DXY`, `TLT`, `ES1`, `NQ1`, `XAUUSD`, `USDJPY` |
| 2 | `FED_DOVISH` | Pivot toward cuts, labor-slack concern, balance-sheet taper/easing tone | `DXY`, `TLT`, `ES1`, `NQ1`, `XAUUSD`, `BTCUSD` |
| 3 | `BOJ_INTERVENTION` | MoF/BoJ verbal warnings ("excessive FX moves"), rate-check headlines, physical Yen intervention | `USDJPY`, `DXY`, `ES1`, `XAUUSD` |
| 4 | `SNB_INTERVENTION` | SNB sight-deposit FX intervention, Swiss franc strength pushback, surprise SNB policy shift | `USDCHF`, `EURUSD`, `DXY` |
| 5 | `ECB_HAWKISH` | Governing Council inflation vigilance, QT acceleration, resistance to rapid easing | `EURUSD`, `DXY`, `TLT` |
| 6 | `BOE_HAWKISH` | MPC wage/services inflation pushback, hawkish vote-split surprises | `GBPUSD`, `EURUSD`, `DXY` |
| 7 | `TARIFF_TRADE_SHOCK` | Broad tariff escalations, trade retaliations, export-control headlines | `DXY`, `ES1`, `NQ1`, `AUDUSD`, `USDCAD`, `XAUUSD` |
| 8 | `GEOPOLITICAL_OIL_SHOCK` | Middle East supply choke-point threats, OPEC+ surprise cuts, maritime disruptions | `CL1`, `XAUUSD`, `DXY`, `ES1`, `USDCAD` |
| 9 | `BANKING_CREDIT_STRESS` | Bank liquidity runs, CRE/private-credit defaults, emergency discount-window spikes | `ES1`, `TLT`, `XAUUSD`, `DXY`, `BTCUSD` |
| 10 | `CHINA_STIMULUS` | Politburo fiscal packages, PBoC RRR/rate cuts, property-sector rescue announcements | `AUDUSD`, `XAGUSD`, `CL1`, `XAUUSD`, `ES1` |
| 11 | `CRYPTO_REGULATORY` | Spot ETF approvals/denials, SEC/CFTC enforcement actions, stablecoin legislation | `BTCUSD`, `ETHUSD`, `NQ1` |
| 12 | `SOVEREIGN_FISCAL_STRESS` | Sovereign credit downgrades, failed bond auctions, fiscal deficit standoffs | `TLT`, `DXY`, `XAUUSD`, `GBPUSD`, `EURUSD` |

### Opt-In Book-Aware Catalyst Alert (`BREAKING_CATALYST_SPIKE`)

To prevent alert fatigue, breaking catalyst alerts are strictly **opt-in** and **book-aware**: the `BREAKING_CATALYST_SPIKE` preset triggers only when an active breaking catalyst in `quant:news_catalyst_impact` directly touches a symbol currently held in your open CRM portfolio.

---

## 5. Governance Boundary, Glass-Box Audit & Related References

Every calculation described above is inspectable inside the terminal through the **Audit Math (Glass-Box Receipt)** button on the Scenario Playbook, displaying exact input spots, consensus, `σ_PIT`, regime slope vs pooled fallback source, COT polarity sign, DJKS implied jump, and sample counts `n`.

:::note[Summary of Hard System Guardrails]
- **Model Freeze**: Core 6-pillar weights in `pillars.py` and calibrated 14-asset IMPACT rules remain untouched (`DISPLAY_ONLY`).
- **Probabilistic Framing**: Every UI surface states `"Probabilistic Context · Not Point Forecast"` alongside explicit `n` and `LOW_SAMPLE` / `EXPERIMENTAL` disclosures.
- **Timezone & Polarity Safety**: All timestamps are stored in UTC and displayed in WIB with DST-aware US Eastern conversions; inverse CME FX futures (`6J`, `6C`, `6S`) are sign-flipped so `+z` always represents Crowded Long Spot.
:::

- **Companion Quant Guides**: [Macro Event Intelligence & DJKS Jump](/quant/event-intelligence/) · [Event-Study CAR, Walk-Forward Audit & Stress Lab](/quant/events-audit-stress/) · [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)
- **Foundations & PIT Discipline**: [Block I: Calendar, Events & Surprise Index](/start-here/explained/09-block-i-calendar-surprise/) · [Anti Look-Ahead Protocol (PIT)](/backtest/protocol/)
- **Glossary References**: [`event_study_car_fan`](/glossary/event_study_car_fan/) · [`economic_surprise`](/glossary/economic_surprise/) · [`cme_options_walls`](/glossary/cme_options_walls/)
- **Live Terminal**: [Launch 1-Click Scenario Playbook in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)
