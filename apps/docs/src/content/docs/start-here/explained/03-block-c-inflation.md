---
title: "Block C: Inflation (+ Energy Channel)"
description: "Zero-to-one macro education guide (03-block-c-inflation) explaining indicator structure and ΦARK WATCH models."
sidebar:
  order: 4
---

:::note[Curriculum Note]
This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 14-Asset IMPACT Matrix, and Layers 1B & 2B), see the Active Models & Formulas section.
:::

> Educational guide (written for a non-finance audience).
> Any data chain can be traced directly: `ΦARK WATCH explore block C` → `ΦARK WATCH explore series FRED:CPIAUCSL` → `ΦARK WATCH explore signal INFL_STATE --trace`.

---

## 1. Why this block exists

Inflation, for a trader, is not about "grocery prices going up". Inflation is **half of the regime compass**. The entire ΦARK WATCH system feeds into a 2-axis map (Dalio quadrant): **growth momentum × inflation momentum**. Block C owns that "inflation momentum" axis. Block D (growth) holds the other axis.

Why is inflation important enough to have its own axis? Because **inflation is the #1 input to Fed policy**. The Fed has a dual mandate (price stability + employment). When inflation rises, the Fed is forced to hike rates or cut more slowly → that moves Block A (rates), Block B (real yield: #1 driver of `XAUUSD`), and the dollar (`DXY`). So the causal chain is:

```text
Inflation (C) → Fed reaction & expectations (A) → nominal yield + real yield (B) → dollar → your asset prices
```

An everyday analogy for this entire block: **CPI is like a monthly blood lab result**: official, accurate, but delayed (only comes out ~2 weeks after the month ends). **Cleveland Nowcast is an instant daily health check**: estimating the unfinished month's lab from data ALREADY out today (energy prices, jobless claims, etc.). **WTI is the food you just swallowed**: the fastest cause feeding into the next lab result. **MICH and breakeven are "people's perception of next month's lab"**: from surveys and from real-money bets. All five complement each other; none is enough on its own.

A natural design question you might ask: *"doesn't Block B already have breakeven (the market's inflation)? Why do we need Block C too?"* The answer: **breakeven = market opinion, CPI/PCE = what actually happened**. Breakeven is daily and fast, but mixed with risk premia (people pay up not just out of inflation fear, but also panic). CPI/PCE is slow but clean: and this is what the Fed actually responds to in FOMC meetings. The Fed does not hike because breakeven rose; the Fed hikes because core PCE and its projections rose. Block C gives you "the facts"; Block B gives you "the market's opinion on the future". When the two point in opposite directions: that itself is a valuable signal.

Block C's weight in the regime score is only **0.15** (see §4.4): smaller than A and B (0.20). This is intentional: inflation's effect on your book mostly *travels through* Blocks A/B (the Fed and real yields). If inflation rises while the Fed clearly will not react and real yields stay flat, the effect is small. Block C is the *fuel* for those two engines, not the engine itself.

---

## 2. Block glossary

| Term | Plain-English meaning | Why it matters for you |
|---|---|---|
| **Inflation** | The price of a general shopping basket rising over time | Constrains/pushes the Fed → moves rates → moves your assets |
| **Disinflation (`COOLING`)** | Prices are still rising, but the pace of increase is slowing | "Disinflationary growth" quadrant = friendly mix for many assets |
| **Deflation** | Prices actually falling | Usually a sign of collapsing demand (recession): bad, even though "lower prices" sounds nice |
| **CPI** | US consumer shopping-basket price index, calculated by BLS (Bureau of Labor Statistics) | The inflation number most watched by markets each month; used for wage/TIPS indexation |
| **PCE** | Price index from actual spending in national accounts, calculated by BEA (Bureau of Economic Analysis) | **The Fed's official target metric**: the Fed defines its 2% target in PCE terms |
| **Core** | Index version that *strips out food & energy* | Shows a smoother trend; but can mask persistent energy spikes |
| **Trimmed mean PCE** | Average PCE after the most extreme rising & falling components each month are DROPPED: like diving judges dropping the highest/lowest scores | Cleanest & most adaptive core measure (Dallas Fed); "cleanest core measure when energy whipsaws headline" |
| **SA (seasonally adjusted)** | Cleaned of seasonal patterns (holidays, summer, etc.) | Mandatory for MoM; without SA, MoM just reflects the calendar |
| **MoM (month-over-month)** | Index change vs last month | *Instant* speed: noisy but freshest |
| **YoY (year-over-year)** | Change vs the same month last year | What media quotes; automatically free of seasonality; but slow to turn |
| **3m-annualized** | Average pace of the last 3 months, annualized to a 1-year rate | Best compromise: fast without being as noisy as MoM: **main Block C headline** |
| **Base effect** | YoY looks weird because the comparison month a year ago had an unusual price | #1 source of misreading inflation news |
| **Nowcast** | Estimate of an unreleased official number, computed from daily data already available | "Next-hour weather radar": key for positioning ahead of CPI week |
| **Inflation expectations** | What people *think* inflation will be | If unanchored from 2%, inflation becomes self-sustaining (wages chase prices) |
| **Anchor** | The level expectations stay pinned to | Broken anchor = regime change: why MICH is monitored |
| **`MICH`** | University of Michigan survey: median consumer inflation expectation 12 months ahead | Voice of consumers (opinion), vs breakeven (money bet) |
| **Breakeven** | Yield gap between ordinary Treasuries and inflation-protected TIPS | MARKET-implied inflation: lives in Block B, cross-checked with `MICH` |
| **WTI** | US benchmark crude oil price (West Texas Intermediate) | Fastest transmission channel into headline CPI; daily series |
| **`OVX`** | Oil options volatility index (Block F) | "How scared the market is of an oil price shock": Block C anomaly trigger |
| **Consensus** | Economists' average forecast before release | Markets move on the *gap* between actual vs consensus (surprise), not level alone |
| **Surprise (z)** | `(actual − consensus) / historical deviation` | Computed in Block I; this is what shakes prices in the minutes after release |
| **z-score** | Distance from the 5-year average, in standard deviation units | Common language across all pillars: makes raw numbers comparable |
| **Momentum** | Direction/speed of change over the last few periods | Block C state is built from direction, not level alone |
| **Vintage / revision** | Official data can be revised; each version is stored separately | Prevents *look-ahead*: uses numbers as known at the time |
| **Contango / backwardation** | Futures curve shape: contango = next contract MORE EXPENSIVE than spot (normal); backwardation = CHEAPER (tight stocks fought over now) | Explains the small basis between CL futures vs WTI spot (§3.5) → loose cross-val tolerance |
| **Stagflation** | Stagnant economy + high inflation at the same time | Falling×reaccel quadrant (§4.4): most toxic for most assets |
| **HICP** | Eurozone consumer price index (Harmonised Index of Consumer Prices): "Europe's CPI" | Defined fully in Block D guide (04); EUR leg of crosses in §6 |

---

## 3. Block C data map

Summary:

| Series | ID | Source (primary → secondary) | Freq | Role |
|---|---|---|---|---|
| CPI (index, SA) | `CPIAUCSL` | FRED → FMP `CPI`, `inflationRate` | M | Release inflation direction; MoM/YoY/3m-ann self-computed |
| Core PCE | `PCEPILFE` | FRED **only** (FMP fallback broken) | M | Fed's favorite metric → state |
| Trimmed PCE (Dallas) | `PCETRIM1M158SFRBDAL` + `PCETRIM12M159SFRBDAL` | FRED | M | Cleanest core momentum + trend |
| Consumer expectations | `MICH` | FRED → FMP `consumerSentiment` | M | Anchor |
| WTI oil | `DCOILWTICO` | FRED → CME CL backdoor | D | Energy channel → headline CPI; `OVX` companion |
| Inflation nowcast | Cleveland Fed official data feed (also `_quarter`, `_year`) | Cleveland Fed (Cleveland Fed chart data) | D | CPI-week positioning |
| *(context, Block B)* | `T5YIE` `T10YIE` `T5YIFR` | FRED | D | Market inflation expectations: `MICH` benchmark |

### 3.0 Quick-reference table: four "versions" of inflation on one page

Before diving into each series, here is the big conceptual map (✓ = series exists in this block; concept = for understanding only):

| Version | How noise is removed | Strength | Weakness | Status in block |
|---|---|---|---|---|
| **Headline (CPI all items)** | Nothing stripped: all components included | This is the cost of living felt by people; what markets watch at release minute | Most volatile (energy & food whipsaw it) | ✓ `CPIAUCSL` |
| **PCE headline** *(concept)* | Nothing stripped | Broadest coverage | Still volatile | not pulled (redundant with CPI for brief needs) |
| **Core (PCE ex food & energy)** | Strips FIXED categories: food + energy | Fed's favorite; shows underlying trend | Can hide persistent energy surges | ✓ `PCEPILFE` |
| **Trimmed mean (Dallas)** | Strips the TAILS of the distribution each month, whichever components they are | Adaptive: noise is dropped, persistent signals get through | Needs component data → latest to publish | ✓ 2 series (1M + 12M) |

Quick memory trick: **headline = what is felt; core = what is targeted; trimmed = adaptive core.** All three "cores" can disagree in the same month: for instance when oil plunges then bounces in the same month: headline looks wild, regular core sits still, trimmed gives an honest middle picture.

### 3.1 CPI: `CPIAUCSL` (FRED → FMP)

- **What it really is:** an index level (not a percent!) of the price of a basket of thousands of US urban consumer goods/services, *all items, seasonally adjusted*. What we store raw is the index itself; MoM/YoY/3m-annualized are computed ourselves from the level (FMP `CPI`/`inflationRate`, which are already percentages, are secondary/cross-check only, and **their units differ**: `value_format` must be kept distinct in the registry).
- **Who publishes & when:** BLS (Bureau of Labor Statistics), released ~mid-next-month at 08:30 ET. Aug-2026 brief calendar example: **"CPI Thu 19:30"** WIB (during EDT; 20:30 WIB during EST). Exact times come from the union-4 calendar + curated table (Block I).
- **Why chosen:** CPI is the inflation number *watched by markets* (moves prices at release minute) and the official indexation basis. Alternative: `CPILFESL` (core CPI) is deliberately not a main line because the "core" role is already covered by core PCE & trimmed PCE: two different core versions only add noise.
- **How to read:** what appears in the brief is its derivative: Aug-2026 example: **"CPI 3m-ann 2.8% COOLING"**. The 2.8% figure = annualized pace of the last 3 months (see §4.1 for math). Context: the Fed target (in PCE) is 2%, so ~2.8% is still *above* target yet sloping down → "COOLING" refers to **momentum direction**, not an already-safe level.
- **Revision note:** CPI is in the ALFRED vintage tracking list. Revisions are small, but **seasonal factors are updated annually**: the entire SA history can shift slightly, which automatically shifts historical MoM/3m-ann. That is why raw is stored append-only by vintage.

### 3.2 Core PCE: `PCEPILFE` (FRED, SINGLE-SOURCE)

- **What it really is:** price index of personal consumption expenditures from national accounts, *excluding food & energy*.
- **Who & when:** BEA, released with the "Personal Income & Outlays" report at the end of the following month (~4 weeks after reference month-end), 08:30 ET. So the monthly sequence is: **CPI first (released ~2 weeks after reference month-end) → PCE ~2 weeks later**.
- **Why the Fed prefers core PCE over CPI:** (1) broader coverage: PCE captures spending *paid by others on your behalf* (employer-paid health insurance premiums, government programs); (2) weights track actual spending behavior: when beef gets expensive and people switch to chicken, PCE "follows" that shift, while CPI uses a more static basket; (3) historically smoother/more stable so trends are easier to read. Consequence for you: **CPI moves prices on release day; core PCE drives multi-month Fed decisions.** Both are essential.
- **Important warning:** the FMP economic-indicators fallback for PCE **is broken**: so this series is *single-source FRED*. Allowed for an official institution with active freshness checks, but its resilience is lower than CPI's (see §7).
- **How to read:** its YoY figure compares directly against the Fed's 2% target. A widening gap between CPI and core PCE is usually about coverage/weights: not a data-conflict signal.

### 3.3 Dallas trimmed-mean PCE: `PCETRIM1M158SFRBDAL` (momentum) + `PCETRIM12M159SFRBDAL` (trend)

- **What it really is:** the Dallas Fed's "core" version of PCE. Instead of stripping fixed categories (food+energy), **each month they drop the components that rose most extremely and fell most extremely** (left & right tails of the distribution), then average the rest.
- **Analogy:** diving judges dropping the highest & lowest scores so one emotional judge cannot ruin the final score. "Regular core" = always dropping specific named judges; "trimmed" = dropping whichever judges deviated most that day.
- **Why cleaner than regular core:** regular core assumes *energy is always dropped*. Yet there are two kinds of energy spikes: ones that reverse quickly (noise, best dropped) and ones that persist and bleed into other goods (signal, best counted). Trimmed handles both automatically: persistent energy will not stay in the tail forever. It is the "cleanest core measure when energy whipsaws headline".
- **Why two series:** `...1M158S...` = 1-month version (**momentum** input: fast), `...12M159S...` = 12-month version (**trend** input: slow but unfooled). When momentum is below trend and both are falling → convincing disinflation; when momentum crosses above trend → early reacceleration warning.
- **Who & when:** Dallas Fed, monthly, following a few days after BEA's PCE release (it needs PCE component data first). So do not expect this number to update during CPI week: it always trails PCE.
- **How to read:** treat like core PCE: compare to 2%, and more importantly look at the last 3 months' direction.

### 3.4 Consumer expectations: `MICH` (FRED → FMP `consumerSentiment`)

- **What it really is:** median answer from US households surveyed by the University of Michigan: "by what percent do you expect prices to rise over the next 12 months?" Output in percent.
- **Why it is in the inflation block:** modern central-bank theory: inflation is partly **self-fulfilling**. If everyone believes prices will rise 5% tomorrow, workers demand 5% raises today, shops raise prices today → 5% inflation happens by itself. That is why the expectations "anchor" is watched as the last guardian of the 2% target.
- **Important to understand its bias:** consumers (a) chronically report HIGHER numbers than actual inflation, and (b) are heavily swayed by gas pump prices they see most often. So **a `MICH` level always >2% is not an alarm; what matters is a change in direction and sharp spikes**.
- **`MICH` vs breakeven: consumers vs market:** `MICH` = *opinion* (survey of ~hundreds of households, no money at risk); breakeven (`T5YIE`/`T10YIE`, Block B) = *real-money bets* by investors buying TIPS protection. Breakeven is more credible as a forecast, though mixed with risk & liquidity premia (in panics, breakevens move for reasons beyond pure inflation expectations). **Practical read: BOTH spiking together = unanchoring signal; both calm = Fed has room to work.** The purest long-term anchor measure is 5y5y forward `T5YIFR` (Block B): which compares directly against 2%.
- **Verification note:** secondary FMP `consumerSentiment` may differ in meaning: likely a consumer confidence index (~0–100 scale), not median inflation expectations (%). If so, it is not an apples-to-apples substitute; cross-validation must verify this before it is ever used.

### 3.5 WTI: `DCOILWTICO` (FRED → CME CL backdoor)

- **Why OIL is in the inflation block, not a commodities block:** because here oil is used as the **fastest transmission channel into headline CPI**. Energy is the most volatile major component of the CPI basket; WTI moves show up at gas pumps within days, then pass through to freight costs for all goods. With daily (D) frequency, WTI is the only Block C member providing a daily "pulse" between sparse monthly releases.
- **Analogy:** CPI is the lab result; WTI is the food you just swallowed: it does not immediately change the lab result, but is the fastest clue to the next lab's direction.
- **Who & when:** daily business-day WTI spot (EIA, via FRED). Secondary: CL futures via CME backdoor (EOD settlement; gray-zone, degradable): note futures vs spot have a small basis (specific contract month + contango/backwardation), so cross-validation tolerance must be loose.
- **How to read + `OVX` pairing:** Aug-2026 brief example: **"Inflation=COOLING (WTI 83.9 calm, OVX 46 high → watch)"**. WTI at 83.9 is a calm level, BUT `OVX` (oil implied vol, Block F) at 46 = market bracing for a big shock. The combo "calm price + high vol" = risk of headline CPI whipping over the NEXT month. That is why the Aug-2026 brief also printed the anomaly line: **"OVX 46 extreme percentile: watch energy"**.
- **Logic limit:** WTI up ≠ CPI that month automatically rises: there are pass-through delays and basket weights. WTI is an *early warning*, not a mechanical component. EIA crude stocks are not pulled: for prices, `DCOILWTICO` is sufficient.

### 3.6 Cleveland Fed Nowcast (daily, no key)

- **What it really is:** a Cleveland Fed model that **updates CPI/PCE estimates every business day** for the *unreleased* month, using daily data already out (commodity & energy prices, jobless claims, etc.). Not guesswork: an official central-bank statistical model.
- **Why daily updates matter for CPI week:** CPI's structural problem is its ~2-week lag after month-end. Without a nowcast, you are flying blind heading into the release. With a nowcast: in the morning you can compare *"Cleveland model: nowcast CPI 2.6%"* (Aug-2026 example) vs *economist consensus*. **If the two are close → market has likely priced it → smaller move room. If far apart → room for surprise**: that is the CPI-week moment that determines sizing. Nowcast also shifts DAY by DAY ahead of release (as more data arrives, the estimate narrows): its direction of drift is itself information.
- **Technical behavior:** Cleveland Fed chart data data feed (official data feed, plus `_quarter` and `_year`), browser User-Agent required. Parser takes the last element per month, with MM/DD date labels and the year drawn from the subcaption. Single-source: guarded by automated checks matching parsed values against the web page and schema-drift alarms.

---

## 4. Downstream-to-upstream logic: from raw numbers to regime score

### 4.1 Stage 1: from raw index to MoM / YoY / 3m-annualized

Raw `CPIAUCSL` is a *level index* (numbers in the hundreds, not percent). All derivatives are computed ourselves from this level:

- **MoM** = `I_t / I_(t−1) − 1`, computed on the SA version. Pro: freshest. Con: noisy (one big discount in one category can mislead).
- **YoY** = `I_t / I_(t−12) − 1`. Automatically seasonally free (compares the same month). Con: **11 of the 12 months are "old"**: turns very slowly, and suffers from *base effects*: if energy plunged last June, this June's YoY looks like it "jumped" even if this month was ordinary. Analogy: a report card jumping 30% looks great if compared against a terrible prior semester.
- **3m-annualized** = combined pace of the last 3 months compressed to an annual rate. Concept: MoM is too noisy, YoY is too stale; 3m-ann is the middle ground that **turns first** when inflation changes direction: which is why it is Block C's headline in the brief.

Base-effect example with illustrative numbers (fictional index, just to feel the mechanics): imagine last June the index plunged on a one-off fuel subsidy (120.0), then normalized. This month the index is 126.0 and last month was 125.7.
- MoM = `126.0/125.7 − 1 = +0.24%` → ordinary current speed.
- YoY = `126.0/120.0 − 1 = +5.0%` → looks scary, yet 4 points out of 5 came from last year's "depressed" base.
Now it is clear why news quoting only YoY can mislead, and why the brief uses 3m-ann as its headline: 3m-ann only looks at the last 3 months: last year's "depressed" comparison stays out.

3m-annualized formula:

```text
3m-ann = ((1+m1)(1+m2)(1+m3))^(4/3) − 1        m = decimal MoM, on CPIAUCSL (SA)
```

Why compound with `(1+m)` (instead of summing and dividing by 3): inflation *compounds*: this month's price increases stack on top of last month's; multiplying `(1+m)` factors keeps the compounding math right.

Hand-calculation example (illustrative numbers, not release data): three consecutive MoM prints = 0.2%, 0.3%, 0.4% →
`(1.002)(1.003)(1.004) = 1.009026` → `1.009026^(4/3) − 1 ≈ 1.21%`.

**Verification note (worth knowing):** standard "3-month annualized" convention compounds 3 months (= 1/4 year) to a full year with exponent **4**: `P^4 − 1`; with exponent 4, the example above ≈ 3.66%, and steady MoM ~0.23%/mo yields 3m-ann ≈ 2.8%: consistent with the Aug-2026 brief example ("3m-ann 2.8% COOLING"). With exponent 4/3 literally as written, 2.8% only appears from MoM ~0.69%/mo (equivalent to ~8.6% YoY: odd to call COOLING). A hand-calculated fixture test is required to reconcile the intended exponent before the signal goes live. If you (the owner) want to challenge something, this is the spot: make sure the fixture confirms which exponent is intended.

### 4.2 Stage 2: general transform concepts (used across all blocks)

- **z-score** = `(x − 5y_mean) / 5y_σ`, population σ, window matching frequency (monthly = 60 observations). Plain English: "how many 'weirdness units' this value is compared to the last 5 years". z +2.0 = two deviations above normal.
- **Percentile** = historical ranking on the same window: "this value is higher than X% of observations in the last 5 years".
- **Momentum** of monthly series is computed in N *months*.
- **Minimum data requirement** 80% of window (48 of 60 observations); if less → `state = INSUFFICIENT`: the system prefers *having no opinion* over inventing numbers.
- **Anti-look-ahead as-of join:** pillar members of different frequencies are joined only using values *already released* as of the signal date (official release timestamp): not blind forward-fill. Concretely: on the 12th of the month, the latest valid CPI = the reference month ALREADY released by BLS, even if the nowcast already has an estimate for a newer month (nowcast goes on a separate line, never sneaking in as "official CPI").

### 4.3 Stage 3: Block C state

Official states: **COOLING / STABLE / REACCEL**, determined from the **3-month Δ direction** of 3m-annualized CPI (not from the absolute level). Logic: a 2.8% level falling three months in a row and a 2.8% level rising three months in a row are two different worlds for the Fed: the first heads toward target, the second moves away.

Real Aug-2026 brief example: `Inflation=COOLING`: with context "WTI 83.9 calm, OVX 46 high → watch" (a state can be COOLING while carrying a risk note).

### 4.4 Stage 4: contribution to composite signals

1. **Regime score (−2…+2):** each pillar = average z-score of its members (5y window); state flips at ±0.5. **Pillar C weight = 0.15** (compare A 0.20, B 0.20, D/E/F 0.15 each). Regime label comes from pillar state combinations: Aug-2026 brief example: `EASING + LIQUIDITY EXPANDING (score +1.2)`.
2. **Dalio quadrant:** inflation momentum axis comes from Block C, crossed with growth momentum (Block D). Four quadrants: growing×reaccel (overheat), **steady×cooling = "disinflationary growth"** (Aug-2026 example: `growth STEADY × inflation COOLING`), falling×cooling (recession/deflation risk), falling×reaccel (stagflation: most toxic for most assets). Quadrants are mapped to historical instrument returns during backtest calibration.
3. **Anomalies & alerts:** Block C triggers anomaly lines via the energy channel: Aug-2026 example: `OVX` 46 at extreme percentile → "watch energy".

### 4.5 One month's data lifecycle (CPI week in practice)

```text
Current month:   daily nowcast shifts each business day (± room for surprise vs consensus)
T−1..T−0:        morning brief uses nowcast + consensus; event sizing set
Release (19:30 WIB during EDT): actual enters → Block I computes surprise-z → prices move
T+1 morning:     brief prints release figure; MoM/YoY/3m-ann recomputed
~2 weeks later:  PCE + Dallas trimmed follow → state confirmed/corrected
```

Notice: the brief is sent at 07:00 WIB, CPI releases at 19:30 WIB (EDT): so **on release day, the actual number CANNOT be in the morning brief**; the morning brief's job is to prepare scenarios (nowcast vs consensus), not report results.

Three-scenario CPI-week playbook (how to prepare before release: education, not signals):

| Pre-release scenario | Trait | General market orientation | What you do with the brief |
|---|---|---|---|
| **In-line** (nowcast ≈ consensus) | Narrow gap between the two | Market already priced it → post-release move tends to be small | Low event risk; swing positions can be held; don't overreact to small misses |
| **Hot risk** (nowcast > consensus, or extreme `OVX` as in Aug-2026) | Model sees pressure not yet in consensus | Tighter Fed expectations → yields & `DXY` up, gold/equities pressured | Reduce size / tighten stops before 19:30 WIB; prep Block B reaction scenario (RY up = `XAU` headwind) |
| **Cold risk** (nowcast < consensus) | Model sees faster disinflation | Cut expectations strengthen → risk-on, dollar weakens | Favorable `XAU`/`XAG`/`BTC`: but remember trap #7: nowcast can be wrong; never go full-size solely on one model |

Bottom line: the biggest value of a daily nowcast is not accurate forecasting, but **turning release night from a guessing game into three outlined scenarios**: that is why this series is in the block even though official CPI is only monthly.

---

## 5. Reading Block C lines in the brief + misreading traps

Block C lines in the brief (Aug-2026 example):

```text
• CPI 3m-ann 2.8% COOLING                     ← main headline (speed, not YoY)
• nowcast CPI 2.6%                            ← Cleveland estimate for current month
• Inflation=COOLING (WTI 83.9 calm, OVX 46 high → watch)
• QUADRANT: growth STEADY × inflation COOLING → "disinflationary growth"
• This week: ... CPI Thu 19:30 ...            ← schedule radar (Block I)
• Anomaly: OVX 46 extreme percentile: watch energy
```

Most common misreading traps:

1. **Reading "3m-ann 2.8%" as YoY.** No. 3m-ann = annualized pace of the last 3 months; YoY = average of the last 12 months. They can point in opposite directions: and when they differ, **3m-ann is right first**.
2. **YoY slowing = "certain disinflation".** Could just be a base effect (high comparison month last year). Check 3m-ann & trimmed PCE first before concluding.
3. **"Core falling = always good."** Wrong context: core plunging WHILE growth is weak = demand collapsing (falling×cooling quadrant), not good news.
4. **Reading rising `MICH` as "inflation will definitely rise".** `MICH` is consumer opinion with a gas-price bias: what matters is its change in direction, not one up-month; and stronger still when `MICH` *and* breakevens rise together.
5. **Reading rising breakeven as pure "rising expectations".** Breakeven mixes in risk/panic premia. Always read alongside `MICH` and 5y5y (`T5YIFR`).
6. **WTI up → "CPI will definitely rise this month".** WTI is an early warning, not a mechanical component: there are pass-through delays and weights. WTI + `OVX` in the brief set vigilance, not promised numbers.
7. **Reading nowcast as consensus (or vice versa).** Two different things: statistical model vs economists' average forecast. It is the *gap* between them that defines surprise room in CPI week.
8. **Reading "COOLING" as "prices falling".** COOLING = pace of increase slowing (disinflation), not deflation. Prices are still high: just rising slower.
9. **Waiting for the release-day morning brief to show today's print.** Release is at 19:30/20:30 WIB; the morning brief holds pre-release scenarios. The actual number appears in the T+1 brief (and its surprise in Block I).
10. **Forgetting state = direction, not level.** A level above target + downward direction is still "COOLING": read those two pieces of information (level vs target, momentum direction) separately before judging Fed stance.
11. **Trusting raw monthly numbers without checking vintage.** Seasonal factors are revised annually; yesterday's MoM you noted can shift in history (append-only raw + vintages handle this: always check when the number was pulled).

---

## 6. Specific linkages per instrument

General mechanism first, then per instrument. Key: **inflation moves your instruments almost entirely through two relays: Fed expectations (→ nominal rates, → Block B real yields) and the dollar.** The popular gold–inflation rule ("inflation up = buy gold") is half true and often inverted short-term: inflation *that forces the Fed to tighten* raises real yields → actually a gold headwind. Gold's sweet spot: **falling inflation WITHOUT recession** (disinflationary growth): real yields fall, dollar weakens, growth holds up.

| Instrument | Main channel from Block C | What to watch |
|---|---|---|
| **`XAUUSD`** | Inflation → Fed expectations → real yield (Block B, #1 driver) | Steady×cooling quadrant = friendly; reacceleration triggering hike expectations = pressure via RY. CPI week = highest monthly vol window: use nowcast for scenarios |
| **`XAGUSD`** | Higher beta to the same factors as `XAU` + industrial side | CPI surprises that move `XAU` usually move `XAG` more in both directions: CPI-week sizing should be smaller |
| **`XPTUSD`** | Mix of monetary + industrial metal (autocatalyst) | Sensitive to overall risk-on/off quadrant; Block C gives the quadrant axis, not a direct trigger |
| **`HG1` / `XCUUSD`** | Copper = growth metal (main drivers China/US PMI, Block D) | Block C relevance via quadrant: disinflationary growth supports demand; stagflation (falling×reaccel) is worst |
| **`BTC` / `ETH`** | Risk asset + long-term "inflation hedge" narrative | Practically: hot CPI → tighter expectations → risk-off alongside equities; disinflationary growth = friendly environment. Daily drivers dominate in Blocks E/H (net liq, flows, funding) |
| **`US100` / `US500` / `US30`** | Valuation via rates; `US100` most rate-sensitive | Steady×cooling = sweet spot (multiples expand without recession); reaccel = yield & `DXY` pressure → `US100` hit hardest |
| **`EURUSD` & majors** | US CPI relative to EA inflation (HICP, Block D non-US) → rate differential (Block A) | Hot US CPI → `DXY` bid → `EURUSD` down; watch HICP releases on the other leg |
| **`DXY` / crosses (`XAUEUR`, `XAGGBP`, `XAUGBP`)** | Two legs: USD leg from US CPI; EUR/GBP leg from EA HICP/UK CPI | `XAUEUR` moves when either leg has its own inflation release: check both zones' calendars; `XAGGBP`/`XAUGBP` are synthetic from components exposed to US & UK releases |

Practical pattern for your swings: Block C rarely gives a daily *entry trigger*; it sets the **wind direction** (regime + quadrant) and **risk calendar** (CPI/PCE week). Technical/positioning triggers usually come from Blocks B, F, G, H.

---

## 7. What can go wrong: degradation, data quality, limitations

### 7.1 Degradation modes by source (what happens if a source dies)

| Dead source | Consequence | System behavior |
|---|---|---|
| FRED (CPI, `MICH`, WTI, trimmed) | Primary for all core series | CPI → FMP secondary (`CPI`/`inflationRate`: different units, strict cross-val); `MICH` → FMP `consumerSentiment` (verify meaning first, §3.4); WTI → CME CL backdoor (gray, futures-vs-spot basis); trimmed → no secondary |
| FRED (`PCEPILFE`) | **No fallback: confirmed by audit** | Stale line + flag in brief; pillar computed from live members; never used silently (freshness check) |
| Cleveland nowcast | Only source of daily estimate | Nowcast line omitted from brief → CPI week left with consensus only (unmeasured surprise room): lower event sizing |
| CME CL backdoor | WTI secondary lost | WTI stays on FRED; no other action |

General rule applies: single-source official series are allowed **provided** freshness checks are active: data past its release schedule without an update is marked stale, never silently carried forward.

### 7.2 Data quality & technical traps

- **Distinguish units from the registry:** `CPIAUCSL` = index level; `MICH` = percent; FMP secondary = pre-computed percent. `value_format` exists to prevent mixups (classic case: comparing index 320 with 3.2%).
- **Fragile nowcast parser:** Cleveland Fed chart data is not a contracted official API: MM/DD dates + year from subcaption, last element per month. Guarded by web-page parity tests + schema-drift alarms when structure changes. A nowcast shifting day-to-day is a **feature** (estimate narrowing), not a bug: do not treat it as "dirty revisions".
- **Vintage revisions:** `CPIAUCSL` is in the ALFRED mechanism: annual seasonal factor updates shift SA history → historical 3m-ann shifts too. The system stores vintages; be aware backtests use numbers "as known at the time" (official release timestamp).
- **3m-ann formula:** see the exponent 4 vs 4/3 note in §4.1: must be reconciled via hand-calculated fixture BEFORE the signal is considered live.

### 7.3 Conceptual limitations (that more data cannot fix)

1. **Block C = US only.** EA inflation (HICP) and UK live in Block D's non-US sub-block: for crosses, both blocks must be read together.
2. **Monthly frequency + lag.** CPI ~2 weeks, PCE ~4 weeks, trimmed even later. Everything daily in this block (WTI, nowcast, breakevens in Block B) exists specifically to plug that gap: yet remains no substitute for official prints.
3. **Nowcast is still a model.** At unexpected turning points (late-month shocks) it can miss: which is why it is paired with consensus, not replacing it.
4. **Trimmed cleans noise: and can swallow signal too.** Truly persistent energy spikes take a few months before passing into trimmed (after bleeding into other components). Headline + WTI still need to be watched alongside.
5. **Measured expectations ≠ true expectations.** `MICH` (small survey, gas bias) and breakeven (mixed with premia) are both proxies. The true anchor is never directly observed.
6. **Inflation→asset link is not mechanical.** Its effect always passes through the Fed/real-yield/dollar relay, and that relay can be disconnected (e.g., Fed choosing to look through a temporary spike). That is why C's weight (0.15) is intentionally below A and B: read this block as *fuel*, not the *steering wheel*.

---

## 8. Valid design challenges to raise

You have the right to challenge every choice in this block. Here are the sharpest questions to ask, and where the truth is tested:

1. **"Why is Pillar C weight only 0.15, smaller than A and B?"**: Baseline calibration choice (recomputable from raw). The argument is in §1 of this guide. Challenge it with data during backtesting: test whether Pillar C's z-score adds regime-differentiating power beyond what A+B already capture.
2. **"3m-ann exponent 4/3 vs 4: which is right?"**: This is an IMPORTANT open verification item (§4.1). A hand-calculated fixture test is required; do not let the signal go live until the exponent reconciles with the brief output example.
3. **"Why is core PCE single-source without a fallback?"**: Not laziness: the FMP fallback proved broken during verification. Constructive challenge: find another official secondary source (e.g., BEA direct) and propose adding it to the registry.
4. **"Why use `MICH` when consumers are biased?"**: Because it is the only *household* voice in the expectations choir (breakeven = market voice; both correct each other's bias). If found lacking, a candidate already identified is the Cleveland `EXPINF1YR`/`10YR` model: propose raising its priority.
5. **"Why isn't EA/UK inflation in Block C?"**: Structural choice: Block C = US inflation; non-US (EA HICP, UK CPI, PMI) is managed in Block D. Consequence for crosses: both blocks must be read together (§6).
6. **"Why is there no PPI / producer input index?"**: Simple: not in the v1.4 scope. Does not mean it is useless (PPI = upstream CPI channel), just do not expect a line for it before a new design decision + source verification.
7. **"Does FMP secondary `consumerSentiment` truly substitute for `MICH`?"**: Not yet proven to share the same meaning (likely a confidence index, not inflation expectations). This must pass cross-validation verification first (§3.4).

The general pattern: every answer leads back to the registry + data verification gates, not opinions. That is the system's design: decisions can be challenged anytime as long as the challenge is tested through the same path.

---

*Links to trace it yourself: `ΦARK WATCH explore block C` (values + state + freshness of all series), `ΦARK WATCH explore series FRED:CPIAUCSL --trace` (vintages & cross-val), `ΦARK WATCH explore signal INFL_STATE --trace` (from raw index → MoM/3m-ann → state → score).*
