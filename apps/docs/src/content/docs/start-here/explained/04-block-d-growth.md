---
title: "Block D: Economic Growth"
description: "Zero-to-one macro education guide (04-block-d-growth) explaining indicator structure and ΦARK WATCH models."
sidebar:
  order: 5
---

:::note[Curriculum Note]
This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 14-Asset IMPACT Matrix, and Layers 1B & 2B), see the Active Models & Formulas section.
:::

> Educational guide for ΦARK WATCH: written for non-finance readers: every term is explained from scratch with everyday analogies, without talking down.
> Example figures marked **(Aug-2026 example)** are drawn from the 2026-08-29 reference brief and verified anchor values: not made up. Reading guidance that is general market context only is marked explicitly.

---

## 1. Why this block exists: economic growth is the "ocean tide"

### 1.1 Background in plain English

If inflation (Block C) is *the price of groceries*, economic growth is *whether your neighbors still have jobs and paychecks*. "Growth" = how fast the economy produces goods and services from quarter to quarter. The prices of every instrument you hold: gold, silver, copper, BTC, indices, FX: are fundamentally *bets on the future of this growth*:

- **Hot** growth → companies earn big profits (indices rise), raw materials are in high demand (copper rises), yet markets start fearing the Fed will keep rates higher for longer (real yields rise → **headwind gold**, via Block B).
- **Sharply cooling growth (recession)** → indices and copper get pressured, yet rate-cut expectations emerge → real yields fall → **tailwind gold** (gold is also a "safe haven": bought out of fear).
- **Moderate growth + falling inflation** → the friendliest combination for most of your book (called the *"disinflationary growth"* quadrant in the brief: **Aug-2026 example**: `growth STEADY × inflation COOLING`).

Main analogy: **the economy is the ocean tide, asset prices are boats on top of it**. A boat can maneuver (positioning, sentiment: Blocks F/G), but the tide's direction (growth) decides whether maneuvering is effortless or fighting the current.

### 1.2 Leading, coincident, lagging: brake lights, speedometer, rearview mirror

Block D deliberately mixes data with different *reaction times*. Imagine driving on a highway:

| Type | Car analogy | Meaning | Members in Block D |
|---|---|---|---|
| **Leading** | **Brake lights of the car ahead** turn on *before* your speed changes: if you wait until the car ahead actually slows, it is too late | Turns first before the economy turns; *preparation* material | `SLOOS` (bank lending standards), initial claims (leading labor), H.8 credit impulse, PMI (new orders), China sub-block |
| **Coincident** | **Speedometer**: tells you *current* speed, accurate but only known as it happens | Records current-month conditions; *confirmation* material | `ADS` (daily!), `CFNAI`, payrolls, industrial production, retail sales, ISM headline level |
| **Lagging** | **Rearview mirror**: shows what *already passed*; useful for confirming, not anticipating | Only turns after the economy turns; *validation* material | Unemployment rate (peaks usually after recessions end), Wage Growth Tracker, Sahm (an alarm that rings when recession has *already started*, not a forecast) |

Why mix them? Because no single number is enough: leading indicators can give *false alarms* (the car ahead taps its brakes without stopping), while coincident data arrives too late for 3–10 day swing positioning. The brief reads them as one story: "are the brake lights, speedometer, and rearview mirror starting to point the same way?"

One note on PMI appearing in two rows: **the ISM *new orders* sub-component is leading**: orders precede production: whereas **headline ISM level reflects the current month (coincident-ish)**. That is why PMI appears in two columns with distinct roles, not accidental overlap.

### 1.3 Role in the composite engine

Block D feeds two engines:

1. **Regime score** (−2…+2): Growth pillar = average z-score of its members; **Block D weight = 0.15** of total score.
2. **Dalio quadrant**: growth axis = growth momentum (see majority-vote formula in §4.3) crossed with inflation axis (Block C) → 4 quadrants → mapped to historical returns for each of your instruments.
3. Bonus: **left-side dollar smile** uses non-US PMI ("dollar rising **and** ex-US PMI falling"): the non-US sub-block below supplies this.

---

## 2. Glossary

| Term | Plain-English meaning | Why it matters for your book |
|---|---|---|
| **Recession** | The economy shrinks meaningfully for months; officially dated by NBER (US cycle-dating committee), not "two negative quarters" | Dictates the regime: gold vs indices vs copper move in opposite directions |
| **Initial claims** | Number of people *newly* filing for unemployment benefits this week | Fastest labor-market data (weekly): early layoff radar |
| **4-week MA** | 4-week moving average of claims | One week can be noisy (holidays); MA = "pulse", not a "flicker" |
| **Unemployment rate** | % of the labor force without jobs | Coincident/lagging; input to Sahm |
| **Payrolls / NFP** | Net monthly change in non-farm jobs (millions of businesses surveyed) | Labor-market momentum; mover of indices & `DXY` on release day |
| **Sahm rule** | Rule: if the 3-month average unemployment rate rises ≥ 0.50 points above its 12-month low → recession has (almost) always already begun | Simple "recession underway" signal that rarely false-triggers; current value **(Aug-2026 example): −0.03 → "not triggered"** |
| **GDP** | Total value of economic output per quarter | Official growth yardstick: but publishes late (~1 month after quarter-end) |
| **Nowcast / GDPNow** | Atlanta Fed model that *estimates current-quarter GDP from partial data* (claims, retail sales, PMI, etc.) | "Polaroid snapshot" before the official photo is developed; quadrant growth axis |
| **PMI** | Purchasing Managers' Index survey: simple question "is this month better/worse/same?" summarized into one number | Fast (start of month) and broad; the 50 line separates expansion vs contraction |
| **50 line** | PMI > 50 = majority answering "better" (expansion); < 50 = contraction | **(Aug-2026 example): ISM 48.2 = contraction; Caixin mfg 49.8 = mild contraction** |
| **ISM** | Institute for Supply Management: US version of PMI survey (mfg + services) | Canonical US PMI; enters brief via level + surprise |
| **Caixin vs NBS** | Two China PMIs: Caixin (private, tilted to smaller exporters) vs NBS (official, tilted to big SOEs) | Copper demand side; both used to cross-check each other |
| **SLOOS** | Fed survey of bank loan officers: "are you tightening or easing lending standards?" | Credit tap = fuel for the economy; tap survey leads the real economy by 2–4 quarters |
| **H.8** | Fed report on bank assets & loans (weekly) | Proof of bank *action*, not just words: bridge between quarterly SLOOS surveys |
| **ADS index** | Daily Philly Fed index: today's business conditions vs normal trend | Fastest coincident indicator in the entire engine; backtest depth back to 1960 |
| **CFNAI** | Monthly Chicago Fed index: 85+ indicators summarized into one activity number | Most comprehensive monthly coincident; its MA3 has a recession trigger |
| **Wage Growth Tracker (WGT)** | Atlanta Fed tracker: median wage growth for people *whose pay recently changed* | Wages = business costs + purchasing power; bridge to inflation (Block C) |
| **`USDCNY`** | Price of Chinese yuan per US dollar | China cycle thermometer (managed by PBoC) → copper |
| **HICP** | "Europe's CPI" (harmonised, uniform methodology across euro-area countries) | Drives ECB path → EUR leg of `XAUEUR` |
| **Probit / recession probability** | Statistical model converting an indicator (e.g., yield curve slope) into a 0–100% recession probability | Cross-check; a single number easy to misread (see §5) |
| **Z-score** | "How far from average, measured in units of normal swings": an 80 test score means different things in a class averaging 78 vs 60 | Common language across pillars so they can be averaged (see §4.1) |
| **Momentum** | Direction of change over N periods (rate of rise/fall, not level) | "Claims 203K" (level) differs from "MA down 3 weeks" (momentum) |
| **Percentile** | Position in its historical league table: "out of 100 observations, it ranks 8th" | Useful for comparing series without natural thresholds |
| **As-of join** | When mixing weekly+monthly+quarterly data, only use numbers *already released* on that date | Anti-"peeking into the future" (look-ahead): key field: official release timestamp |
| **Vintage / revision** | The same number can be revised by its publisher weeks later; "vintage" = the version known at that time | Old brief numbers ≠ final numbers; `ICSA`/`PAYEMS`/`GDPNOW` are in the weekly ALFRED revision job |
| **Diffusion index** | Index summarizing "up/down/unchanged" answers from many respondents into one number (50 = neutral) | PMI/ISM format: reads the *direction* of the majority, not dollar magnitude |
| **Control group (retail sales)** | Retail sales subset that feeds most directly into PCE (excluding autos, gas, building materials): the "core" version | GDPNow input; less noisy than headline |

---

## 3. Data map: per series, who publishes, why chosen, how to read

> General rule: official sources (FRED/institutions) may be single-source provided freshness checks are active; others require primary+secondary. Tiers: T0 institution, T1 paid subscription (FMP/EODHD).

### 3.1 Labor market

| Series (ID) | What it really is | Who & when | Why chosen / rejected alternatives | How to read numbers |
|---|---|---|---|---|
| Initial claims `ICSA` | People *newly* filing for US unemployment benefits this week (week ending Saturday) | DOL/ETA, **every Thu 08:30 ET** = **Thu 19:30 WIB during EDT / 20:30 WIB during EST** (season-aware conversion) | Highest frequency of all labor indicators; monthly alternatives too slow for swings | Low & falling = minimal layoffs → tight labor **(Aug-2026 example: 203K, cons 208K → "tight labor")**; consecutive surges = recession radar. General guide (not system threshold): <220K = tight, >300K = serious deterioration |
| Unemployment `UNRATE` | % of labor force jobless (household survey) | BLS, first Friday each month 08:30 ET | Sahm input; coincident-lagging | Level + direction; rapid rises matter more than the level |
| Payrolls `PAYEMS` | Net change in jobs (establishment survey) | BLS, alongside `UNRATE` | Monthly momentum; release-day market mover | Read Δ3m (not a single month); general guide: +150K/mo ≈ breakeven to keep unemployment flat |
| Sahm `SAHMREALTIME` | *Realtime* version (no future revisions) of the Sahm indicator | FRED, monthly, from `UNRATE` | Realtime = honest for backtests; tolerance vs hand-calc ±0.05 due to vintage revisions | **>0.50 = recession (almost always already underway)**; (Aug-2026 example: −0.03 → not triggered) |

**Why claims come out "Thursday night WIB" and why it matters**: the data week ends Saturday; DOL releases Thursday 08:30 ET: in WIB that is Thursday night (19:30 EDT / 20:30 EST). The engine pulls it in the next 06:00 WIB FRED fetch → enters the **Friday morning brief**, the day after release, well ahead of any monthly print. Verified anchor: `ICSA = 203,000 @ 2026-08-22` (that week's value locked as a pipeline truth check).

### 3.2 Real activity & fast composite indices

| Series (ID) | What it really is | Who & when | Why chosen / rejected alternatives | How to read |
|---|---|---|---|---|
| Industrial production `INDPRO` | Factory-mining-utility output (index, not %) | Fed Board (G.17), mid-month, prior month's data | Real industrial pulse → industrial metals | Read momentum; consecutive IP drops = early manufacturing recession signal |
| Retail sales `RSAFS` | Retail sales (dollar value, seasonally adjusted) | Census, mid-month | Consumption = largest engine of US economy (~two-thirds: general context) | Momentum; control-group number watched as GDPNow input |
| **ADS** (`ADS_Index_Most_Current_Vintage.xlsx`) | Daily business conditions index, calibrated so 0 = normal trend growth | Philly Fed, **daily, 1960→present, 24,282 rows** (fetched via impersonated browser client) | Only *daily* growth indicator; 60+ year depth → long backtest surrogate | **0 = normal (not "zero percent")**; positive = above trend, negative = below trend; deep negatives = recession |
| **CFNAI / CFNAIMA3** | Composite of 85+ activity indicators, similar scale to ADS | Chicago Fed, monthly (releases ~3–4 weeks after month-end) | Most complete monthly coincident; **MA3 < −0.70 = historical recession trigger**; 1967→ series (backtest input) | Same as ADS: 0 = trend; read MA3 flag and its Δ |

**Rejected** alternative: OECD Composite Leading Indicator: China data lags 9–10 months and its API returns a 4.9MB blob regardless of filters. For backtest recession labels, **official NBER** peak/trough dates are used directly.

### 3.3 PMI: purchasing managers' surveys

| Series | What it really is | Who & when | Why chosen | How to read |
|---|---|---|---|---|
| ISM Manufacturing & Services | Survey of >400 US purchasing managers: "are production/orders/employment better?" → diffusion index | ISM: mfg 1st business day, services 3rd business day each month (10:00 ET) | Enters via **calendar** (Block I) with consensus → level + surprise used | **50 line**; (Aug-2026 example: "ISM 48.2 (cons 48.8) contraction": below 50 *and* below expectations = double hit). Services > mfg in US GDP share: never judge the US on manufacturing alone |

### 3.4 Nowcast & recession probability

| Series (ID) | What it really is | Who & when | Why chosen | How to read |
|---|---|---|---|---|
| GDP nowcast `GDPNOW` | Atlanta Fed estimate of *current-quarter* GDP, updated with each input release | FRED → secondary Atlanta Fed XLSX; **event-driven refetch** | Quadrant growth axis; fills the gap between late official GDP releases | Read **Δ between updates**, not just level **(Aug-2026 example: "GDPNow Q3 2.8% (from 2.6%)" = revised up 0.2pp → positive growth momentum)**; noisy early in the quarter |
| Recession probability `smoothedUSRecessionProbabilities` | Statistical model output → recession odds (%) | FMP → fallback **internal curve probit** (`3M10Y` slope from Block A) | Cross-check against Sahm/`CFNAI` | % + direction; never read as a standalone prophecy: it is a model probability, not destiny |

### 3.5 Credit channel (why bank surveys *lead*)

The economic logic: banks = **the water tap**, the economy = **the rice field**. When the tap operator turns down the flow (tightening credit standards), water (loans) takes months to stop reaching the field: yet the *direction* is already locked in. That is why the lending survey leads the real economy by 2–4 quarters, and the Dalio quadrant explicitly uses it.

| Series (ID) | What it really is | Who & when | Why chosen | How to read |
|---|---|---|---|---|
| SLOOS `DRTSCILM` | Net % of banks *tightening* commercial & industrial (C&I) loan standards for large/mid firms | Fed Board (SLOOS), **quarterly** | True leading indicator (credit channel); quadrant member | Negative = easing **(brief output: "credit standards easing")** = growth fuel; deep positive = squeezing. Quarterly frequency = slow: hence its companion: |
| H.8 `TOTBKCR` + `TOTLL` | Total bank credit & loans system-wide | Fed Board (H.8), **weekly** | Proof of weekly bank *action*: bridge between quarterly SLOOS surveys | Read **YoY impulse** (acceleration/deceleration of credit growth); active credit contraction = classic pre-recession drain |

### 3.6 Wages

| Series | What it really is | Who & when | Why chosen | How to read |
|---|---|---|---|---|
| Wage Growth Tracker (WGT) | Median wage gain for workers whose pay recently changed, + job-switcher & wage-quartile splits | Atlanta Fed, monthly XLSX, **1997→ series, 19 sheets** | Links labor market (D) to services inflation (C); lagging | Median (not mean) → resistant to outliers; compare with inflation: wages > inflation = real purchasing power rising |

### 3.7 Non-US sub-block: why foreign economies move your instruments

Principle: your non-dollar instruments have **two legs**. `XAUEUR` = gold × EUR value; if European data heats up, EUR strengthens → `XAUEUR` *falls* even if gold is flat. Copper is even more China-driven than US-driven: China absorbs the largest share of global copper (often cited around half: sector context, not a live metric), so China PMI matters more for `HG1` than US industrial production.

| Series (ID) | What it really is | Who & when | Why chosen | How to read |
|---|---|---|---|---|
| `USDCNY` `DEXCHUS` | Price of yuan per dollar | FRED (H.10), daily | China cycle thermometer + PBoC → copper | **Rising = yuan weakening** = weak domestic demand / exports supported; **(Aug-2026 example: "USDCNY stable → no China shock")**. Remember: managed currency: "stable" can mean intervention |
| China PMI (Caixin & NBS) | Two China PMI surveys | Caixin early next month; official NBS end of current month | Copper demand side; two sources cross-check each other | (Aug-2026 example: "Caixin mfg 49.8 → mild contraction" → neutral-tilt-negative for `HG1`) |
| EA HICP + PMI (`CP0000EZ19M086NEST` / ECB `ICP/M.U2.N.000000.4.ANR`) | Eurozone inflation + growth | Eurostat (flash month-end), PMI via calendar | Drives ECB path → EUR leg of `XAUEUR`/`XAGEUR` & `EURUSD` | (Aug-2026 example: "EA HICP 2.1% stable" → EUR leg quiet, `XAUEUR` move comes from `XAU` leg). HICP ≠ one country's inflation |
| UK PMI + CPI | UK growth & inflation | via calendar, FMP/EODHD `country=GB` | GBP leg of `XAGGBP`/`XAUGBP` & `GBPUSD` | Relative to BoE's 2% target → BoE path (Block A) |

Non-US calendar sources: FMP actuals → EODHD `country=CN/EA/GB` (union), through Block I's calendar engine.

---

## 4. Upstream-to-downstream logic: from raw numbers to regime

### 4.1 Transform concepts, explained first

1. **Moving average (4wk MA)**: weekly claims are like a heartbeat: one irregular beat means nothing. 4-week MA smooths out flickers so the pattern shows. The engine reads *level + MA slope*.
2. **Z-score** = `(x − mean) / std_dev`, **5-year window matching frequency** (D: 1,260 obs; W: 260; M: 60), population σ. Plain English: "how many 'swings' from normal this number is, measured in its own units". z +2 = very high by its own history. If data < 80% of window → state `INSUFFICIENT` (the engine refuses to guess).
3. **Momentum** = N-period change. Monthly series use monthly momentum; daily series use trading-day momentum. Level answers "where are we", momentum answers "which way are we moving".
4. **Percentile** = rank in its historical league table (same window). Used when there is no natural threshold.
5. **Majority vote** = 4 judges (see §4.3) each cast a heating-up/cooling-down vote; majority wins; tie = FLAT. This resists any single erratic indicator.
6. **As-of join (official release timestamp)** = when combining weekly claims + quarterly SLOOS + daily ADS, the engine only uses numbers *already public* on that date: just as you cannot use tomorrow's newspaper for today's decision. This is the core anti-look-ahead principle.

### 4.2 Per-series pipeline

| Series | Transform | Brief output/state |
|---|---|---|
| `ICSA` | 4wk-MA + slope | "claims 203K, MA down 3 weeks" |
| `ADS` | used directly (daily) | daily growth pulse |
| `CFNAI` | MA3; flag when **MA3 < −0.70** | historical recession flag |
| `GDPNOW` | **Δ between updates** | "GDPNow Q3 2.8% (from 2.6%)" |
| Sahm | direct; ±0.05 tolerance vs hand-calc (vintages) | "not triggered (−0.03)" |
| `UNRATE`/`PAYEMS`/`INDPRO`/`RSAFS` | z (level) + momentum → state | "Growth=STEADY" etc. |
| `SLOOS` | level → quadrant vote | "credit standards easing" |
| H.8 | YoY impulse | `SLOOS` companion |
| Claims & ISM **surprise** | `z=(actual−consensus)/σ` → Block I surprise engine (90-day decay) | "Claims 203K (cons 208K) → surprise +" |
| Non-US | level/state per country | EA/UK/China lines in book implications |

### 4.3 Dalio quadrant growth axis

`growth_mom = majority-vote { ΔGDPNow, trend-ICSA, SLOOS, ΔCFNAI }`: majority wins, tie = FLAT.

Transparency note (material for challenging the design): earlier drafts listed `{GDPNowΔ, ICSA, SLOOS, PMI}`; the current implementation uses **`CFNAIΔ`** as the 4th voter: `CFNAI` is broader and has deep history, while PMI remains present via surprise + level in brief lines. If future calibration swaps it back, that is a parameter choice, not a conceptual change.

### 4.4 Contribution to regime score

Pillar D = **average z of its members** (mixed-frequency via as-of join) → state flips at ±0.5 → enters total score with **weight 0.15** (A 0.20, B 0.20, C/D/E/F 0.15). Chain example **(Aug-2026 values)**: claims 203K + falling MA, GDPNow up 2.6→2.8%, SLOOS easing → `growth_mom` mildly positive → "Growth=STEADY"; crossed with inflation COOLING → "disinflationary growth" quadrant; regime score +1.2 → risk-on.

### 4.5 Complete trail of one number (claims example)

```text
week ending Sat 22-Aug-2026: ICSA raw = 203,000 (verified anchor)
→ released Thu 27-Aug 19:30 WIB (EDT), stored with official release timestamp (append-only; revised via weekly ALFRED job)
→ 4wk-MA + slope: "MA down 3 weeks"
→ 5y z (260 weekly obs window) → Pillar D vote "mildly warming"
→ surprise: (203−208)/σ → negative-is-good z → "surprise +" in Block I ESI
→ Pillar D → regime score (weight 0.15); ICSA-trend vote → quadrant
```

---

## 5. Reading Block D lines in the brief + misreading traps

Block D lines in the sample brief **(Aug-2026)**:

```text
QUADRANT: growth STEADY × inflation COOLING → "disinflationary growth"
• Claims 203K (cons 208K) → tight labor, surprise +
• GDPNow Q3 2.8% (from 2.6%)
Pillar : Growth=STEADY
• HG1    : China PMI 49.8 thin: neutral
• XAUEUR : move from XAU leg (EA HICP 2.1% stable)
```

Traps that trip people up most often:

1. **Overreacting to one week of claims.** Public holidays (Thanksgiving, July 4th) distort seasonal adjustments → one week jumps without meaning. Always read MA+slope first.
2. **Thinking Sahm = a forecast.** Sahm rings when recession has *already started*: it is a fire alarm, not a smoke detector. For smoke, watch SLOOS/PMI/ADS. A −0.03 reading is far from 0.50; what matters is *its direction over several months*.
3. **Reading GDPNow as an Atlanta Fed rate forecast.** It is a statistical model of *GDP prints*, not policy opinion; very noisy early in a quarter. What has value is **Δ between updates** and its convergence ahead of the official print.
4. **Treating "PMI 48.2" as bad and moving on.** There are two layers: level (48.2 = contraction) *and* surprise (48.2 vs cons 48.8 = below expectations → extra disappointment). Both enter the brief via different paths (level → quadrant; surprise → ESI).
5. **Equating `ADS`/`CFNAI` = 0 with "zero growth".** 0 means *normal trend* (≈ +2% annualized, historically). `ADS` −1 = economy below trend, not necessarily recession.
6. **Waiting for `CFNAI` MA3 −0.70 as an entry signal.** That trigger is historically late by design (MA3 = 3-month average). Its role is confirmation, not triggering entries.
7. **Forgetting SLOOS is quarterly.** Q2 easing of credit standards only shows up in Q3–Q4 GDP. Do not expect instant price reactions: and do not confuse "standards" with "demand" (two different questions in the same survey; we use `DRTSCILM` = standards, large-mid firms).
8. **Reading `USDCNY` "stable" as event-free.** This exchange rate is managed by the PBoC; stability can be intervention. The signal is when it *moves* sharply or its fixing shifts: that is a policy statement.
9. **Equating EA HICP with German inflation.** `XAUEUR` cares about the eurozone aggregate + ECB path, not one country.
10. **Comparing old vs new brief numbers directly.** `ICSA`/`PAYEMS`/`GDPNOW` are routinely revised (weekly ALFRED vintage job). Valid numbers for backtesting are *as-known-at-the-time* (official release timestamp), not final prints.
11. **Two different recession probabilities = broken engine?** No: `smoothedUSRecessionProbabilities` (FMP) and the internal curve probit are two different models; they cross-check each other, and differences are normal.
12. **Dollar direction reversal.** Dollar rising because ex-US PMI drops (left smile) means something different for metals than dollar rising because US data is hot (right smile): both are "strong dollar", with different book implications.

---

## 6. Specific linkages per instrument

| Instrument | Channel from Block D | Heating growth | Cooling growth | Notes |
|---|---|---|---|---|
| **`XAUUSD`** | indirect: growth → rate expectations → real yield (Block B) + safe-haven | slight headwind (cuts pushed out, RY ↑) | tailwind (cuts closer, RY ↓ + haven) | swing: read D+B *combined*; gold often rallies on growth STEADY + inflation COOLING (Aug-2026 example) |
| **`XAGUSD`** | split personality: monetary (follows gold) + industrial (follows copper) | industrial demand supportive, but rate headwind caps | squeezed on both sides in a deep recession | read alongside Block D-China and Block B |
| **`XPTUSD`** | most industrial of precious metals (catalysts, autos) | strengthens earlier than gold in upcycles | drops harder in manufacturing recessions | US/Europe IP + mfg PMI relevant |
| **`HG1` / `XCUUSD`** | most growth-sensitive: China (Caixin/NBS, `USDCNY`) + global IP | clear tailwind when China expands | hurt when China contracts | (Aug-2026 example: Caixin 49.8 → "neutral") |
| **`BTC` / `ETH`** | risk appetite + (via D→A) liquidity expectations | risk-on supportive | brief risk-off, then cut-expectation supportive | never read growth alone: always pair with Blocks E/F |
| **`US100`/`500`/`30`** | most direct: earnings = function of growth | tailwind, especially disinflationary-growth quadrant | pressure; `US100` most rate-sensitive so hit hardest when "too hot" | quadrant return-mapping calibrated in backtests |
| **`EURUSD`** | relative US-vs-EA growth + HICP→ECB path | US hotter than EA = USD up = pair down | US slowing faster = pair up | EA sub-block is its second leg |
| **`GBPUSD` / majors** | UK PMI+CPI → BoE; ex-US PMI also feeds dollar smile | relative: read the *momentum gap* | idem | `AUD` = Asia risk proxy (Block G tracks its positioning) |
| **`DXY`** | smile: right (US hot + rate-diff widening), left (ex-US PMI falling), middle | depends which leg drives it | idem | Block A `DTWEXBGS` = the series; Block D = the explanation |
| **`XAUEUR` / `XAGEUR`** | EUR leg = EA HICP+PMI → ECB | EA heating → sticky EUR → cross pressured | EA weak → cross lifted by EUR leg | (Aug-2026 example: HICP 2.1% stable → move from `XAU` leg) |
| **`XAGGBP` / `XAUGBP`** | synthetic GBP leg (`XAGUSD ÷ GBPUSD`) | UK CPI/PMI hot → sticky GBP → cross pressured | idem reversed | UK data enters via calendar `country=GB` |

---

## 7. What can go wrong: degradation, quality, limitations

### 7.1 Degradation modes by source

| If this dies | Engine falls back to | Effect in brief |
|---|---|---|
| FRED (claims/`UNRATE`/`PAYEMS`/`INDPRO`/`RSAFS`/…) | FMP `initialClaims` etc. (T1 secondary) | line stays; cross-val \|primary−secondary\| > tol → **both quarantined** + flag (no silent fallback) |
| FRED `GDPNOW` | Atlanta Fed XLSX directly | keeps running; event-driven refetch |
| FMP calendar (ISM/non-US PMI) | EODHD union (`country=US/CN/EA/GB`) | level without surprise until consensus returns |
| FMP `smoothedUSRecessionProbabilities` | internal curve probit (`T10Y3M`) | label switches to "internal probit" |
| FRED `CP0000EZ19M086NEST` | ECB API `ICP/M.U2.N.000000.4.ANR` | no semantic change |
| ADS XLSX (Philly) | no secondary: fetched via impersonated browser client | stale `ADS` → STALE flag; quadrant runs on remaining 3 voters |
| Any of the above past schedule | freshness check | data past schedule without update **marked stale**, never used silently |

### 7.2 Data quality

- **Revisions**: `ICSA`, `PAYEMS`, `GDPNOW` are in the weekly ALFRED vintage job: numbers change after release; backtests must use official release timestamp.
- **Holidays & seasonality**: claims and retail sales are prone to seasonal-adjustment distortion in holiday weeks; 4-week MA is the first line of defense.
- **PMI = opinion, not transactions**: diffusion indices answer "better/worse?", not "how many dollars?". A ~50 reading can mean a flat, muddy economy.
- **Weekly H.8 = estimates** that get revised; do not read its YoY impulse to decimal precision.
- **WGT** is a median from a sample *changing jobs*: not economy-wide average wages; composition can shift.
- **GDPNow is just one model**: its gap vs market consensus is itself information, not an error.
- **Data-truth checks**: golden anchors (e.g., `ICSA=203000@2026-08-22`) + sanity range + depth (`min_ts ≥ expected_start`): numbers that are "present" yet wrong still get caught before entering the brief.

### 7.3 Conceptual limitations

- **Quarterly vs weekly**: SLOOS has only 4 data points a year; between points, H.8/`ADS` hold the fort. Do not demand quarterly precision from weekly data (or vice versa).
- **Backtest**: the growth pillar is backtested using long surrogates **`ADS` (1960→), `CFNAI` (1967→), SLOOS**; GDPNow is young → live-path only, noted as a depth exception.
- **Non-US is not equal to US**: Caixin/NBS PMIs and HICP lack the same surprise-engine depth as the US; treat as states, not precision signals.
- **Leading is not forecasting**: SLOOS/PMI can false-positive (tightening that stalls on its own). The system intentionally uses majority-vote + z-averages so one wrong voter does not flip the regime; states only flip at ±0.5.
- **What this block does NOT measure**: *quality* of growth (debt vs productivity) lives in Block E (fiscal/liquidity); money-market temperature in Block F. Growth STEADY + high stress is a valid combination that must be read together.

---

*End of Block D guide. Any number chain in the brief can be traced with `ΦARK WATCH explore block D`, `ΦARK WATCH explore series FRED:ICSA`, or `ΦARK WATCH explore signal REGIME_SCORE --trace`.*
