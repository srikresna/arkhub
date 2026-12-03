---
title: "Block B: Real Yield (#1 Driver of Gold)"
description: "Zero-to-one macro education guide (02-block-b-real-yield) explaining indicator structure and ΦARK WATCH models."
sidebar:
  order: 3
---

:::note[Curriculum Note]
This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 14-Asset IMPACT Matrix, and Layers 1B & 2B), see the Active Models & Formulas section.
:::

> Educational guide for ΦARK WATCH, written for the system owner: a retail swing trader (days–weeks) with a NON-finance background.
> Related guides: Block A (`./Block A guide) for nominal rates and the dollar, Block C (`./archived research note) for actual inflation.
> Number convention: figures marked **(Aug-2026 example)** are drawn directly from reference snapshots. Figures marked *(general context)* are historical context for education: NOT live system figures.

---

## 1. Why this block exists: the story behind the numbers

### 1.1 The core problem: gold pays no interest

Imagine you have two ways to store wealth for 10 years:

1. **Gold in a vault.** Beautiful, rust-proof, universally recognized: but it sits still. How much interest does it pay per year? **Zero.** No coupon, no dividend, no interest. The only way to profit: someone else is willing to buy it for more than you paid.
2. **US government bonds (Treasuries).** Every year (technically twice a year) they pay guaranteed interest, in dollars.

Large investors (pension funds, hedge funds, central banks) face this choice every day. When bonds promise a large real return, capital flows there and gold loses appeal. When bonds promise almost nothing: or actually erode purchasing power: gold suddenly becomes the most sensible place to "park" wealth.

What decides the winner is not the interest rate printed on the brochure, but **interest after subtracting inflation**. That is *real yield*: and that is the entire reason this block exists. In economic terms: gold has an **opportunity cost** equal to the real interest you give up by choosing the vault. Real yield is the price of holding gold.

### 1.2 Three siblings: nominal, inflation, real: plus "the market's bet"

Use an everyday analogy:

| Concept | Everyday analogy | Real number |
|---|---|---|
| **Nominal yield** (printed interest) | The big deposit rate on a bank brochure: "5% per year!" | `DGS10` = 4.67% (Aug-2026 example, verified anchor) |
| **Inflation** | Annual price rise of groceries/meals. 5% interest when food rises 6%? Your purchasing power actually fell. | (actual inflation = Block C's job, not this block) |
| **Real yield** (true interest) | Brochure interest **minus** price increases. This is what you actually "feel". | `DFII10` = 2.34% (Aug-2026 example) |
| **Breakeven** | "The market's belief about inflation": like **betting odds**: what % inflation the market expects to happen. | Breakeven 2.31% (Aug-2026 example) |

The relationship among the three is a classic identity (the Fisher equation):

```text
nominal ≈ real + market inflation expectations
DGS10 ≈ DFII10 + T10YIE
4.67% ≈ 2.34% + 2.33%   (math: 4.67 − 2.34 = 2.33; T10YIE recorded at 2.31;
                          2bps gap → well within the ±25bps verification tolerance: see §4.4)
```

Where does the "real" number come from? Not from calculating past inflation (that looks backward), but from **real market instruments**: TIPS: US Treasury bonds whose contract automatically adjusts for inflation (the principal rises with CPI). Because inflation is already "baked into" the contract, TIPS yields **directly** tell you what real interest the market demands today. No guessing inflation: the market answers.

And breakeven? The price difference between ordinary bonds and these inflation-protected bonds = the amount of "inflation" implied in prices. If you believe inflation will exceed the breakeven, you buy TIPS; if you believe it will be lower, you buy ordinary bonds. Millions of such decisions produce 2.31%: a **market betting consensus**, not an opinion survey.

### 1.3 Why `DFII10` is called the #1 driver of `XAUUSD`

Of all macro indicators in this engine, the relationship between 10-year real yields and gold prices is the most consistent and most mechanically explained (not statistical coincidence):

- **Real yield = the "cost of sitting" in gold.** The moment `DFII10` sits at 2.34% (Aug-2026 example), anyone holding gold gives up 2.34% per year in near-risk-free real income (above inflation!). That is a high hurdle. The higher the hurdle → the more expensive "sitting in gold" becomes → downward pressure.
- **Conversely, when real yields drop to zero or negative**, even safe bonds cannot protect purchasing power: cash "burns itself" in interest-bearing instruments. That is when gold shines as the ultimate store of value.
- *(general context)* Rough history: 10Y real yields went below zero (~0 to −0.5%) in 2011–2012, then deeper (around −1%) in 2021–2022: two eras when gold hit historic peaks; then rose to ~2.4–2.5% in 2023–2025, the highest territory since TIPS existed. The Aug-2026 figure of 2.34% means we are still in a "high hurdle" era.

Because this relationship is so central, Block B is given a **20% weight in the regime score**: equal to Block A (Policy & Dollar), tied for largest. For your metals-heavy book (`XAUUSD`/`XAGUSD`), Block B's line is the first one to read every morning.

### 1.4 Modern twist: central banks are buying so much gold that the old rule bends

Since 2022 a new player has changed the game: **central banks** (China, Poland, Turkey, India, etc.) buying hundreds of tons of physical gold per year: not for profit, but to **diversify FX reserves away from the dollar** (geopolitical motive). These buyers **do not care about opportunity cost**. They are not comparing gold against Treasury interest; they are comparing dollars against "non-dollars".

As a result, around 2022–2026 gold prices were able to **rise even as real yields rose**: breaking a century-old inverse correlation. Such "wrong-way" behavior is actually valuable information: if gold rises despite rising real yields, there is a *structural bid* (persistent underlying demand) supporting price: and the #1 driver logic must be applied more carefully. Block B therefore includes a dedicated **gold↔RY divergence** signal (§3.4 and §4.5), combining central-bank data from Block H.

### 1.5 What this block produces in the daily brief

| Output in brief | From which series |
|---|---|
| "`DFII10` 2.34% FALLING (−15bps/20d) → tailwind gold" | `DFII10` + 20d momentum + 5y z-score |
| "`DFII10` 2.34% (−3bps) → tailwind gold" *("Changed overnight" line)* | `DFII10`, daily Δ |
| "RealYield=FALLING" *(Pillar line)* | Block B state |
| "breakeven 2.31%" | `T5YIE`/`T10YIE` |
| 5y5y level vs 2% target | `T5YIFR` |
| "gold rising despite RY rising = structural bid" *(Anomaly line)* | computed divergence signal |

### 1.6 Design decisions worth challenging

You have the right: and should: challenge the following choices, because all are v1 calibrations, not laws of nature (calibrations can change and be recomputed from raw):

| Decision | v1 rationale | When it should be challenged |
|---|---|---|
| Block B weight = 0.20 (tied with Block A, largest) | Real yield is the most direct mechanism into gold | If the CB-buying era proves the RY↔gold link stays weak for years, raise divergence/other pillar weights |
| Headline uses `DFII10` (not `DFII5`) | 10Y = literature standard & most liquid | When cycles move very fast, `DFII5` signals earlier: monitor both |
| Market expectations (TIPS), not actual inflation | Trading reacts to what is *priced forward*, not what already happened | For long-term validation, compare against Block C (actual inflation): the gap itself is informative |
| 5-year z window | Compromise: long enough for stability, short enough for relevance | 10 years is more stable but slow to react to regime shifts; risk of getting stuck in an old era |
| Single-source FRED without permanent secondary | Official Tier 0 + active freshness check | Already layered: EODHD failover + daily Fisher identity: three safety nets |
| Divergence requires TWO conditions (corr ≥ +0.3 AND active CB) | Anti false-positive; positive correlation alone can occur in low vol | If positive correlation appears without CB buying, that is an interesting finding to investigate |

---

## 2. Glossary: Block B terms from scratch

| Term | Plain-English meaning | Why it matters for your trading |
|---|---|---|
| **Bond yield / interest rate** | Annual interest promised by the borrower (US government) to bondholders. Yield up = bond price down (two sides of the same coin). | Basic language of all capital markets; almost every asset is priced relative to it. |
| **Nominal yield** | Stated interest, before subtracting anything. In the US measured by `DGS10` (10Y), `DGS2`, `DGS30`. | Identity leg; lives in Block A but used to verify Block B. |
| **Real yield** | Interest after subtracting inflation. This is the purchasing power that actually grows. | #1 driver of `XAUUSD`: the "cost" of holding gold. |
| **TIPS** | Treasury Inflation-Protected Securities: US bonds whose principal rises with inflation (CPI). | Source of real yield numbers directly from market prices, without guessing. |
| **`DFII10` / `DFII5`** | 10- / 5-year constant-maturity TIPS yield from the Fed (constructed from many bonds so it always represents "10 years", not one aging bond). | Core Block B series. |
| **Breakeven inflation** | Nominal − real = the inflation the market is "betting on". A market consensus number, not a survey. | Separates "gold rising because rates fall" vs "gold rising because inflation is feared": two different regimes. |
| **5y5y forward** | Breakeven for the window **years 5 through 10** ahead; pure long-term inflation, immune to short-term oil shocks. | Detects "unanchored inflation expectations": the thing the Fed fears most. |
| **bps (basis point)** | Unit of rate change: 1% = 100 bps. So −15bps = −0.15 percentage points. | Standard language for yield changes; used throughout the brief. |
| **Momentum (20d)** | Difference between today's level and 20 trading days ago. Speedometer: how fast and which direction. | Direction determines regime more than level; e.g., −15bps/20d → FALLING. |
| **z-score (5y)** | "How abnormal" today's number is vs the last 5 years' average, in standard deviation (σ) units. `z = (x − mean) / σ`. | Translates raw % into "high/low for its own era": fair across interest-rate regime shifts. |
| **Percentile** | Historical rank: "80th percentile" = higher than 80% of observations in 5 years. | A more intuitive alternative to z; used in other blocks (e.g., HY spreads). |
| **Population σ** | Computing the "normal band" width using all data in the window (not sample). Technical detail to prevent ambiguity. | Guarantees two implementations compute the exact same z. |
| **State** | Discrete pipeline label: `FALLING` / `FLAT` / `RISING` (direction), etc. | Concise language used by the regime score and brief. |
| **Pillar** | Group of series in one block; pillar value = average z of its members. | Block B is one of the 6 regime-score pillars. |
| **Regime score** | Composite −2…+2 score across all pillars; Block B weight = 0.20 (20%). | Single-number summary of "which way the wind is blowing right now". |
| **Opportunity cost** | Income you give up by choosing one asset over another. | Mechanical reason why real yields drive gold (§1.1). |
| **QE / QT** | Quantitative Easing / Tightening: Fed BUYS bonds (printing money → ample liquidity, QE) or LETS its portfolio shrink (QT). | Explains why real yields stayed near zero/negative (QE era) then surged (QT era) in §3.1. |
| **Stagflation** | Toxic combo: STAGNANT economy (weak growth) + high inFLATION. | "RY falling because BE rises" regime (§3.2): bullish gold, but a different story from healthy easing. |
| **Tailwind / headwind** | Sports wind terms: tailwind = helpful push; headwind = resistance. | Quick directional labels in the brief ("tailwind gold"). |
| **Correlation** | Measure of how often two things move together (−1 to +1). | Basis of the divergence signal: normally gold↔RY is negative. |
| **Divergence** | Two things that normally move oppositely suddenly move in the same direction. | Marker of the central-bank era; changes how to read the #1 driver. |
| **Structural bid** | Persistent underlying demand regardless of price or interest rates. | Explains why gold can rise while RY rises. |
| **CB buying** | Central bank gold purchases (Block H data: quarterly WGC + monthly PBoC). | Second condition of the divergence signal. |
| **FRED** | Federal Reserve Bank of St. Louis economic data library: official source (Tier 0) for all Block B series. | Free, authoritative, stable; rarely wrong. |
| **Failover** | Automatic backup source when primary has issues. For Block B: EODHD `/ust/real-yield-rates` (one call, full real yield curve). | Keeps the brief publishing during FRED outages. |
| **Daily identity** | Automatic daily cross-check: `DFII10 ≈ DGS10 − T10YIE` within ±25bps. | Guardrail against silent bad data (§4.4). |

---

## 3. Data map: series by series

Summary first, then one by one:

| Series | What | Source (tier) | Freq | Role |
|---|---|---|---|---|
| `DFII10` | 10Y real yield | FRED (T0) → failover EODHD (T1) | D | **#1 driver `XAUUSD`**; 5y z + 20d momentum |
| `DFII5` | 5Y real yield | FRED (T0) → idem | D | Short-tenor companion; 5Y breakeven leg |
| `T5YIE` | 5Y breakeven | FRED (T0) → idem | D | 5-year market inflation bet |
| `T10YIE` | 10Y breakeven | FRED (T0) → idem | D | Same, 10-year; verification identity leg |
| `T5YIFR` | 5y5y forward BE | FRED (T0) → idem | D | Long-term inflation anchor vs 2% target |
| `SYN:RYDIV` *(computed)* | Gold↔RY divergence | internal (T4) | D | Decoupling / structural bid flag |

### 3.1 `DFII10` & `DFII5`: the primary movers

**What it really is.** Annual yield on 10-year TIPS bonds, *constant maturity* version: the Fed stitches together outstanding TIPS so the number always represents a full 10-year tenor: making today's figure and 2007's figure "apples to apples". `DFII5` is identical for 5-year tenor.

**Who publishes, when.** Federal Reserve (H.15) via FRED, **every US market day (Mon–Fri)**; value locks at US market close (`et_close` convention). Our engine pulls it at **06:00 WIB**, stores UTC, displays WIB. US holidays = no new row; that is a *structural null* treated as normal, not an error.

**Why chosen (and what is not used).**
- FRED = Tier 0 (official institution). System rule: official sources may be single-source as long as freshness checks are active (automated update checks mark stale data).
- Official failover: **EODHD `/ust/real-yield-rates`**: single call for the entire real yield curve; cross-check tolerance **±2bps**.
- Deferred: Cleveland model inflation expectations (`EXPINF1YR`/`10YR`): potential future "model vs market" comparison, not a market replacement.
- Not an alternative: actual CPI (Block C) is inflation that **already happened**; real yield is the market price of **what comes next**. Both complement each other, neither replaces the other.
- Why 10 years instead of 30? 10Y is the standard market and gold-literature benchmark; `DFII5` is kept alongside to see the more sensitive front end of the cycle.

**How to read the numbers.**

| What you see | Meaning | Effect on `XAUUSD` |
|---|---|---|
| Level **2.34%** (Aug-2026 example) | Real hurdle of 2.34%/yr: high in TIPS history | Level headwind (but check direction first: next rows) |
| Large positive level (≥ ~2%, *general context*) | "Expensive vault" era | Pressures gold… unless structural bid exists (§3.4) |
| Level near 0 / negative | Cash parked in bonds loses purchasing power | Historically = best environment for gold |
| **−15bps / 20d** (Aug-2026 example) | Momentum: down 0.15pp in one trading month → state **FALLING** | **Tailwind gold**: this is the most valuable line |
| +15bps / 20d | Momentum rising → RISING | Headwind gold (check divergence first) |
| Overnight Δ **−3bps** (2026-08-29 brief example) | Daily change | Weak signal: noise; never build a thesis on one day |

Practical rule for swing traders: **direction (momentum) matters more than level**. Gold can keep rising as long as its derivative is sloping down, even when the RY level is still high. But do not read direction from a single day (−3bps is small); the 20-day window determines state.

**Rough era map of `DFII10`** *(general context: intuition builder, not live figures)*:

| Era | `DFII10` range | Big story | Gold at the time |
|---|---|---|---|
| 2011–2012 | 0 to −0.5% | Post-crisis, massive Fed QE, inflation feared | First peak ~$1,900 |
| 2013–2019 | 0 to +1% | Slow normalization; calm inflation | Sideways-down, then rebound |
| 2020–2022 | fell to ~−1% (deepest 2021–22) | COVID: zero rates + max QE | Broke above $2,000 |
| 2023–2026 | +1.8 to +2.5% | High inflation + QT: highest gold hurdle in TIPS history | **Kept rising**: this is where CB buying changed the rules (§1.4) |

This map also answers "why use z-score": without z, 2.34% in 2016 would read as "extreme" and in 2026 as "normal": even though the percentage is identical. The era defines meaning; z measures against the era.

### 3.2 `T5YIE` & `T10YIE`: breakeven, "the market's inflation bet"

**What it really is.** Yield difference between nominal bonds and TIPS at the same tenor (5Y and 10Y). This number is the average annual inflation the market "buys" for that period: the result of millions of trades, not interviews.

**Publisher & schedule.** FRED (computed from `DGS−DFII` pairs), daily, same convention as §3.1.

**Why chosen.** The only inflation expectation measure based on **real money prices**. Consumer surveys (`MICH`) exist, but those are opinions: used in Block C as a different anchor. Breakeven is also a daily verification identity leg (§4.4): nominal − real must return to breakeven.

**How to read the numbers** *(qualitative thresholds below = general context, not system thresholds)*:

| `T10YIE`/`T5YIE` level | How to read |
|---|---|
| **2.31%** (Aug-2026 example) | Slightly above the Fed's 2% target: market believes inflation is "nearly" under control |
| ~2.0–2.5% range | Modern-era normal zone |
| Climbing past ~2.5% and rising | Market starting to doubt Fed commitment/ability → old bias: gold & metals favored, bonds sold |
| Falling below ~1.8% | Growth/deflation fear → risk-off bias; gold usually stays supported only if RY falls even deeper |

Trick for reading the RY+BE pair: two "RY falling" stories with different meanings:
- **RY falling because nominal (`DGS10`) falls faster than BE** → market trusts the Fed will ease; usually dollar weakens too; most classic setup for a gold rally.
- **RY falling because BE rises faster than nominal** → market fears inflation (mild stagflation); gold rises, but a different regime: watch Block C and 5y5y (§3.3) to see if the fear is serious.

### 3.3 `T5YIFR`: 5y5y forward: the long-term anchor

**What it really is.** Breakeven for the window **years 5 through 10** from now (computed forward from the 5Y and 10Y curves). Because the first five years are "stripped out", temporary shocks: an oil spike, one bad CPI print: are filtered away. What remains is market trust in **long-term monetary policy**. Analogy: surface temperature vs core body temperature.

**Publisher & schedule.** FRED, daily, same convention.

**Why chosen.** Considered "cleaner than point BE": this is the number the Fed itself traditionally watches to answer: *are inflation expectations still anchored at 2%?*

**How to read.** Compare against the **2% target**:
- Hugging ~2% → anchor is safe; short-term inflation spikes will pass; Block C may panic, you do not need to.
- Shifting persistently higher (e.g., >2.3–2.4% for months, *general context*) → market losing faith in "inflation returning to 2%"; structurally bullish environment for gold in modern history.
- Shifting persistently lower → long-term deflation feared; gold needs RY to fall deeply as compensation.

### 3.4 Gold↔RY divergence signal: guardian of the central-bank era

**What it really is.** Not a downloaded series, but a **computed signal** (Tier 4, recomputable from raw): rolling correlation between gold returns and changes in `DFII10`.

- Formula: `corr( z(ret XAU, 60d), z(ΔDFII10, 60d) )`: 60-trading-day correlation between XAU returns (in z) and `DFII10` changes (in z).
- **Flag turns ON when BOTH are met:** (1) correlation ≥ **+0.3** despite its historical norm being **negative**, **and** (2) central-bank buying is active according to Block H.
- The +0.3 threshold is deliberately a **calibrated parameter** (not a vague word like "significant"): revisable during quarterly recalibration.

**Why it matters.** This is the "driver #1 rules are not fully applying" alarm. When gold rises *alongside* rising RY and central banks are buying aggressively → price is supported by a **structural bid**, not mere sentiment. Practical consequence in the brief: RY tailwind/headwind is read with lower weight, and crowded positioning signals (Block G) become the more important timing decider.

**Inputs & schedule.** `XAU` price (EODHD primary for spot) + `DFII10` + Block H CB status: **quarterly WGC** (historical criterion: >100 tons/quarter sustained = "active") and **monthly PBoC** via SAFE: real example: PBoC reserves 2,286 → 2,366 tonnes across Jan–Jul 2026, meaning **7 consecutive months of buying** (Aug-2026 example). Anomaly line output: *"gold rising despite RY rising = structural bid"*.

---

## 4. Downstream-to-upstream logic: from raw numbers to regime score

Read this diagram from left (upstream, raw) to right (downstream, decision); `ΦARK WATCH explore series FRED:DFII10 --trace` displays the same chain.

```text
raw FRED (append-only, UTC)
  → fresh/sanity check (06:00 WIB)
    → 20d momentum + 5y z-score      [transform §4.1]
      → state (FALLING/FLAT/RISING)
        → Pillar B = average member z
          → × weight 0.20 → REGIME SCORE (−2…+2, flip ±0.5)
  → daily identity DFII≈DGS−BE (§4.4)   [parallel verification path]
  → gold↔RY divergence (§4.5)             [parallel anomaly path]
```

### 4.1 Four transform concepts, explained first

1. **Basis point (bps)**: ruler for interest-rate changes. 1% = 100 bps. "−15bps" = down 0.15 percentage points. Why not just write percent? To avoid confusing "down 0.15%" vs "down 15% of the value".
2. **Momentum-N**: difference between today and N trading days ago. *Speedometer, not odometer*: 2.34% tells you position; **−15bps/20d** tells you speed and direction. For daily series like Block B, N = 20 trading days (~1 calendar month): well-matched to your swing horizon. Daily series momentum is always measured in **trading days**, not calendar days.
3. **z-score**: "how far from normal". Formula `z = (x − mean) / σ` on the **level** of the series, **5-year window matching frequency** (daily = 1,260 trading observations), population σ, and at least 80% data required: if less, state = `INSUFFICIENT` (honestly admitting blindness rather than inventing numbers). Intuition example: z = +1 means "one normal band above the 5-year average": uncommon but not an anomaly; z = +2.5 and above starts getting historic. Why use z instead of raw percent? Because whether "2.34% is high" depends on the era: in the 2010s it was extreme, in 2023–2026 it is ordinary. z always compares against the last 5 years: fair across era shifts.
4. **Weighted average**: how pillars are combined into one score. Like a report card: every subject is graded then multiplied by its weight. Block B carries **0.20 of the total regime score** (−2…+2); Pillar B itself = average z of its members (`DFII10`, `DFII5`, `T5YIE`, `T10YIE`, `T5YIFR`). Members of different frequencies are joined via *as-of join*: "the latest value actually released on the signal date" (using official release timestamp, anti-look-ahead).

### 4.2 Step-by-step pipeline

1. **06:00 WIB**: FRED data collector fetches latest `DFII10`/`DFII5`/`T5YIE`/`T10YIE`/`T5YIFR` → written to historical observations **append-only** (revisions = new rows, never overwriting).
2. **Freshness & sanity gates**: values past their release schedule without update → marked **stale** and never used silently; values outside sanity range → rejected.
3. **20d momentum** computed on level: `DFII10(today) − DFII10(20 trading days ago)`.
4. **5y z** computed on level (population σ, min-obs 80%).
5. **State** assigned from momentum: vocabulary: **FALLING / FLAT / RISING** (real example: −15bps/20d → FALLING; sample brief prints literally `"RealYield=FALLING"`). The FLAT threshold follows a convention similar to Block A (±10bps/20d: **v1 baseline**) and is **recorded as a calibration parameter in the registry**: not a law of nature, revisable during quarterly recalibration.
6. **Pillar & score**: average member z → regime state flips at ±0.5 → multiplied by weight 0.20 → feeds regime label (e.g., Aug-2026 brief example: `"EASING + LIQUIDITY EXPANDING, score +1.2 → risk-on"`).
7. In parallel: **daily identity** is checked (§4.4) and **divergence** is computed (§4.5) as an anomaly line when active.

### 4.3 Full reading example: "`DFII10` 2.34% FALLING (−15bps/20d) → tailwind gold"

*(mean/σ numbers below ILLUSTRATE the mechanism: not live figures)*

- Level 2.34%, say 5-year mean 1.90% and σ 0.45% → `z = (2.34−1.90)/0.45 ≈ +0.98` → "still high for its own era".
- Momentum −15bps/20d → **FALLING**.
- Combining those two sentences is the core of Block B: *"the hurdle is still high, but it is collapsing."* For gold, the second clause drives swing prices: markets buy **change**, not level → printed as **"tailwind gold"**.
- If tomorrow's line becomes "2.31% (−3bps)" as in the 2026-08-29 brief: level fell, momentum stays FALLING, tailwind persists: just slower.
- If two weeks later the line reads "2.20% (−2bps/20d)": momentum is practically zero → state FLAT → tailwind **disappears** even though the level is lower. This is trap #1 in §5.

**How a state is born: four snapshots** *(MECHANICAL illustration; final number matches reference)*:

| Trading day | `DFII10` | 20d Momentum (vs start 2.49%) | State | Brief line |
|---|---|---|---|---|
| T+5 | 2.44% | −5bps | FLAT (has not crossed threshold) | "`DFII10` 2.44% FLAT" |
| T+10 | 2.41% | −8bps | FLAT | "`DFII10` 2.41% FLAT" |
| T+15 | 2.37% | −12bps | **FALLING** (threshold crossed) | "`DFII10` 2.37% FALLING (−12bps/20d)" |
| T+20 | 2.34% | −15bps | FALLING | "`DFII10` 2.34% FALLING (−15bps/20d) → tailwind gold" |

Notice two things: (1) the level falls smoothly, yet **state does not change until momentum crosses the threshold**: preventing the brief from "changing its mind" on minor noise; (2) tailwind gold only prints once the state flips, not on day one of the drop. This lag is intentional: swing trading needs confirmed direction, not hair-trigger reactions.

### 4.4 Built-in verification: why this block's numbers can be trusted

| Check | Rule | Working example |
|---|---|---|
| **Fisher identity** | `DFII10 ≈ DGS10 − T10YIE`, tolerance **±25bps**; checked **daily** as a brief gate | 4.67 − 2.34 = 2.33 vs `T10YIE` 2.31 → 2bps gap *(nearby anchor dates, Aug-2026)* |
| **Failover cross-val** | FRED vs EODHD `/ust/real-yield-rates`, tolerance **±2bps**; if violated → **both quarantined** + flag line in brief: no silent fallback | — |
| **Golden anchors** | Locked expected values per series from research; mismatch = data-truth gate fails | Same mechanism locking `DGS10`=4.67@2026-08-27 |
| **Why 25bps tolerance, not 0?** | TIPS have an indexation lag (~3 months, *general context*) and different liquidity premia from nominal bonds: this identity is **structurally never exact**. 25bps = safe width catching data errors without false alarms | — |

### 4.5 Divergence signal logic (in plain English)

The 60-day correlation between "gold up/down" and "RY up/down" is normally **negative** (mirror: RY down ↔ gold up). The signal turns ON when correlation flips **≥ +0.3**: meaning for ~3 months gold has actually moved **in the same direction** as RY: **and** Block H reports active CB buying (e.g., PBoC consecutive monthly buys, WGC >100t/q). Two conditions together prevent false alarms: positive correlation alone can happen in low volatility; evidence of structural buyers makes the conclusion solid. This flag enters the **Anomalies & alerts** list and lowers the reading weight of RY in book implications.

**Working example of the signal (FLOW illustration, CB numbers from reference):**
1. Normal months: 60d correlation between XAU returns and `ΔDFII10` sits around −0.6 → old rule applies, RY is read at full weight as #1 driver.
2. Over one quarter, gold makes new swing highs **while** RY rises from 2.1% to 2.34% → 60d correlation creeps to +0.45 → first condition met.
3. Block H confirms: PBoC **bought 7 consecutive months** (reserves 2,286 → 2,366 tonnes, Jan–Jul 2026: Aug-2026 example) and WGC reports quarterly CB buying >100 tons → second condition met.
4. Brief prints the anomaly line: **"gold rising despite RY rising = structural bid"**: and from that day, "RY RISING = headwind gold" is read with lower weight; timing leans more on positioning (Block G: "crowded long: don't chase") and flows (Block H).
5. When either condition turns off (e.g., correlation returns negative, or CBs stop buying), the flag clears automatically and driver #1 resumes full force.

---

## 5. Reading Block B lines in the brief: anatomy & traps

Standard two-line anatomy (Aug-2026 example, 2026-08-29 brief):

```text
• DFII10 2.34% (−3bps) → tailwind gold          ← "Changed overnight" section
Pillar : RealYield=FALLING | ...                  ← state summary
• XAUUSD : tailwind (RY↓, dollar weakening) BUT crowded → wait for pullback   ← book implication
```

What to watch closely: the "overnight" line (1-day Δ = change detection) vs the Pillar line (20d momentum = regime decision). Trading decisions are anchored to the Pillar line; the overnight line is just radar.

**Dictionary of the five most common lines → 10-second read:**

| Brief line you see | How to read it in 10 seconds |
|---|---|
| `DFII10 2.34% FALLING (−15bps/20d) → tailwind gold` | Classic bullish gold setup: hurdle high but falling; look for dollar & positioning confirmation |
| `DFII10 2.40% RISING (+12bps/20d)` | Gold headwind: but CHECK FIRST: is the divergence flag on? And is it driven by rising BE or rising nominal? |
| `DFII10 2.34% FLAT (−3bps/20d)` | Tailwind **gone** even at the same level: market waiting for direction; do not carry over old thesis |
| `Anomaly: gold↔RY divergence ON (structural bid)` | Lower RY reading weight; shift focus to COT (Block G) and CB flows (Block H) |
| `Flag: cross-val FRED↔EODHD >2bps: quarantine` | Today's number is suspect; DO NOT base decisions on it until the flag clears |

**Seven most common misreads:**

| # | Trap | How to read it correctly |
|---|---|---|
| 1 | "Level is still 2.34%, high → gold must be pressured" | Direction beats level on a swing horizon: FALLING = tailwind even at high levels (§4.3) |
| 2 | Building a thesis on overnight Δ (−3bps) | One day = noise; state uses 20 trading days |
| 3 | Treating all "RY falling" identically | Check the cause: nominal falling (dovish, classic bullish gold) vs BE rising (inflation fear: bullish gold too, but stagflation regime; treat differently, check §3.2 & 5y5y) |
| 4 | Double-counting with other blocks | `DGS10` (nominal) belongs to Block A, actual CPI to Block C: do not add them as three independent signals; `DFII` already "contains" nominal & expectations |
| 5 | Forgetting z-score is era-relative | z is computed vs the last 5 years; in a high-RY era like 2023–2026, "normal" z still means a level that is extreme over 20 years |
| 6 | Ignoring the divergence flag | When "gold rising despite RY rising = structural bid" is on, the inverse link is suspect: read RY with lower weight, prioritize positioning (Block G) & flows (Block H) |
| 7 | Blind trust during market panic | TIPS-based breakevens/RY can be distorted by liquidity premia in crises (classic Mar-2020 case, *general context*: BE plunged not because markets expected deflation, but because TIPS were dumped): when Block F shows extreme stress, read BE numbers with suspicion |

---

## 6. Specific linkages per instrument

| Instrument | Block B transmission channel | Direction & notes |
|---|---|---|
| **`XAUUSD`** | Direct: opportunity cost of holding gold | **#1 driver**. RY FALLING = tailwind; RISING = headwind: unless divergence flag is on. Strongest gold combo: RY↓ **and** dollar weakening (`DTWEXBGS`, Block A): as in the Aug-2026 brief example |
| **`XAGUSD`** | Follows gold's channel (silver = "higher-beta gold") + industrial side (Block D: China PMI, copper) | Same RY tailwind, amplified: rises harder in rallies, drops harder on reversals; sizing follows vol (Block F CVOL) |
| **`XPTUSD`** | Same precious-metals channel, though platinum is more industrial (autos/catalysts) | RY influence thinner than `XAU`; growth (Block D) matters relatively more |
| **`HG1` / `XCUUSD`** | General discount-rate channel + dollar | Least "precious metal" of all: RY is only background; main focus: China, COMEX stocks, squeezes (Block D/H) |
| **`XAUEUR`, `XAGEUR`, `XAGGBP`, `XAUGBP`** | US RY drives the **`XAU`/`XAG` leg** and (indirectly) the **FX leg** | Arithmetic helps: `XAUEUR` = `XAUUSD` ÷ `EURUSD`. Because `EURUSD` is in the **denominator**, a stronger EUR DAMPENS `XAUEUR`: when US RY falls → gold rises **and** dollar weakens (`EURUSD` rises), `XAUEUR` rises LESS than `XAUUSD` (the EUR leg absorbs part of the move; sticky EUR → `XAUEUR` lags `XAUUSD`). EUR/GBP legs themselves live in Blocks A/D (ECB/BoE policy, EA HICP) |
| **`BTC` / `ETH`** | Discount-rate channel: RY falling = financial conditions easing → risk-on assets valued higher | **Not the main driver**: for crypto that is Block E (net liquidity) & H (flows/funding). When RY is negative, the "digital gold" narrative strengthens and `BTC` tends to trade more like gold |
| **`US100` / `US500` / `US30`** | Equity valuation = future earnings discounted by real yield | RY falling = lower discount rate → supports prices, **most sensitive `US100`** (long-duration growth); fast-rising RY = valuation pressure, especially `US100` |
| **`EURUSD` & majors** | Cross-country real yield differentials steer capital flows | US RY falling (without ECB following) → dollar weakens → `EURUSD` rises. Always cross-check with Block A (`DTWEXBGS`, ECB expectations from ESR futures) |
| **`DXY`** | Mirror of the FX channel above | US RY falling relative to the world = dollar headwind: remember Block A uses `DTWEXBGS` (trade-weighted, more honest) as first-class |

**Morning reading order (5 steps, ~2 minutes) for your metals book:**

1. **Pillar line first**: state `RealYield=FALLING/FLAT/RISING`: this is today's wind direction.
2. **The cause**: open Block A (`DGS10` nominal) & Block C: is RY falling because nominal is falling (classic dovish) or because BE is rising (stagflation)? Two bullish gold scenarios with different lifespans.
3. **Flags**: is there a divergence anomaly or data quarantine line? If so, adjust reading weight before continuing.
4. **Combine two other winds**: dollar (`DTWEXBGS` momo-20d, Block A) and positioning (gold COT, Block G): real Aug-2026 brief example: *"XAUUSD: tailwind (RY↓, dollar weakening) BUT crowded → wait for pullback"* = good wind, crowded boat, don't chase.
5. **Only then read book implications**: at the bottom of the brief, because it already synthesizes all of the above.

---

## 7. What can go wrong: degradation, data quality, limitations

### 7.1 Degradation modes (what happens when a source has issues)

| Scenario | System behavior | What you see in the brief |
|---|---|---|
| FRED slow / past schedule | Freshness stamp marks **stale**: never used silently | Block B line uses last valid value + stale marker |
| FRED total outage | **EODHD `/ust/real-yield-rates` failover**: one call for the whole real yield curve | Brief still publishes; source noted |
| Primary vs secondary gap > 2bps | **Both quarantined** + flag line (no silent fallback) | Explicit flag line: do not trade off a suspect number |
| `DFII≈DGS−BE` identity breaks > 25bps | Daily gate fails → investigate; could mean corrupted data **or** extreme liquidity dislocation | Flag in brief; read BE/RY numbers cautiously |
| Historical data < 80% of z window | State = `INSUFFICIENT`, not a made-up number | Honest "insufficient data" label |

### 7.2 Data quality: operational traps

- **Units**: all Block B series are in **percent** (2.34 = two point three four percent, not 0.0234). The registry stores `value_format='pct'` specifically to prevent mixups (e.g., comparing `DGS10`=4.67 vs 0.042).
- **Structural null vs error**: weekends & US holidays = normally no rows; null on a trading day = FAIL and logged explicitly.
- **Revisions**: market yields are practically never revised (not survey data), so ALFRED vintages are not critical in this block: though append-only storage is still maintained for auditability.
- **Timestamps**: stored in UTC (`et_close`), displayed in WIB with EDT/EST awareness (11/12 hour offset): the 07:00 WIB brief uses the US close that ended ~03:00 WIB during EDT (~04:00 WIB during EST).

### 7.3 Structural limitations: things more data cannot fix

1. **TIPS = real-world instruments, not perfect ones.** Real yields & breakevens carry liquidity premia and a ±3-month CPI indexation lag (*general context*). Consequently BE can "lie" in a crisis: plunging because TIPS are sold, not because markets expect deflation. When Block F is red, lower the reading weight of BE/RY.
2. **5-year z-score is blind to older history.** After a regime shift (e.g., 2022–2023 normalization), "z = 0" can still mean the highest level in 20 years. The solution is not changing the window arbitrarily, but reading z alongside era memory: which is why this guide includes the rough historical map in §3.1.
3. **20d momentum = swing signal, not an intraday button.** Too fast for multi-year structure, too slow for scalping. Fits your day-to-week horizon; outside that, do not force it.
4. **Divergence signal is slow and conditional.** 60d correlation takes time to flip; CB data is lagged (WGC quarterly; PBoC monthly: other central banks only appear next quarter). The +0.3 threshold = calibrated parameter, not absolute truth. Treat this flag as a **reading-weight adjustment**, not an on/off switch for gold–RY.
5. **"Pure" 5y5y is still TIPS-based**: clean of short-term shocks, but not clean of the instrument's own liquidity distortions.
6. **Block B is US-only.** Eurozone/UK real yields are not in the baseline: EUR/GBP cross legs are only covered through policy & inflation (Blocks A/D). If `XAUEUR` ever moves strangely, suspect the less-covered EUR leg before blaming `DFII10`.

### 7.4 Sanity checklist before using Block B numbers

Before using real yield numbers for a position decision, these five questions must be answerable with "yes":

1. **Fresh?**: no stale freshness stamp on `DFII10`/`DGS10`/`T10YIE` that day.
2. **Identity green?**: `DFII10 ≈ DGS10 − T10YIE` within ±25bps (daily gate); brief shows no identity flag.
3. **Quarantine-free?**: no FRED↔EODHD cross-val flag.
4. **Clear cause?**: you know whether the RY move came from the nominal leg or the breakeven leg (check Blocks A/C), and what that means for the regime.
5. **Matches horizon?**: 20d momentum & Block B state are for multi-day to multi-week swings; do not use them to prove a 1-year thesis or for a 15-minute entry.

If any answer is "no", that day's numbers drop to "context", not "decision basis".

---

*Cross-reading:* nominal & dollar drivers in `./Block A guide, actual inflation in `./archived research note, gold positioning in Block G (`z+1.8 crowded long`), structural buyers in Block H. Any chain above can be traced with: `ΦARK WATCH explore series FRED:DFII10 --trace`.
