---
title: "Block I: Calendar, Events & Surprise Index"
description: "Block I foundations guide covering scheduled macro calendars, surprise z-scores, and the US Economic Surprise Index (ESI)."
sidebar:
  order: 10
---

:::note[Curriculum Note]
This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 14-Asset IMPACT Matrix, and Layers 1B & 2B), see the Swing Models & Active Formulas section.
:::

> Educational document (1 of 9 blocks): written for non-finance readers who want to understand deeply enough to challenge design decisions.
> Technical references: methodology specification §9 (Block I), §18.1 (CME calendar), §0, §11, §13–14, §15.3 (v1.4, 2026-08-30) and methodology specification §3 Block I, §2 (`events` + `indicator_stats` tables).
> All sample figures marked **(Aug 2026 sample value)** are taken directly from the spec: nothing made up.

**30-second version:**
- Block I = two tools: (1) **event radar**: WHEN risky/surprise moments occur, with exact times in WIB; (2) **surprise index**: HOW MUCH recent US economic data has missed market expectations, in a single number.
- Core principle: **prices already embed expectations**. What moves prices is not the state of the economy, but the gap between the actual number and expectations.
- Block I **is not a weighted pillar** of the regime score: it is a risk radar, surprise input for Block D, and trigger for the "surprise flip" anomaly.

---

## 1. Why This Block Exists: Economic Background for Beginners

### 1.1 Markets Don't React to Conditions; Markets React to SURPRISES

Imagine today's price as the **average bet of thousands of people about tomorrow**. Before data is released, analysts make forecasts (consensus), traders position themselves around those forecasts, and all those forecasts are **already baked into the price**. When the official figure drops, what moves the price is strictly the **part that differs from what was assumed**.

Everyday analogy: chili prices in the market don't jump when the harvest fails: they jump when news of the failed harvest turns out to be **worse than what people had already heard**. News already circulating was priced in; news deviating from the rumor is what moves today's price.

Levels (10Y yield 4.67%, inflation 2.8%) tell you the **state**. Surprises tell you the **narrative shift**. For day-to-day and weekly moves, the second is far more powerful.

### 1.2 Causal Chain: One CPI Print Can Move Gold

Example flow (the chain monitored by Blocks A–B, triggered by Block I):

```
CPI hotter than consensus (positive surprise)
  → market raises Fed rate expectations (FedWatch, Block A)
  → nominal yields rise (Block A) → real yields rise (Block B)
  → dollar strengthens (Block A) → XAUUSD pressured from two sides
```

Important caveat: the chain above is not a mechanical law. Hot CPI also lifts inflation breakevens (Block B), so the direction of **real yield**: nominal minus breakeven: can go UP OR DOWN: depending on whether the market reads that CPI more as a shift in the Fed path (nominal rises faster → RY up) or as rising inflation expectations (breakeven rises faster → RY down); in 2021–22 hot CPI actually often depressed real yields and supported gold. The most mechanical link is actually the dollar leg.

That is why a single 08:30 ET release can move XAUUSD further than a month of slow drift: and why release times must be known **precisely**, not "in the morning."

### 1.3 Block I's Two Jobs

| Job | Form in the Brief | Question Answered |
|---|---|---|
| **Event radar** | line "This week (EDT→WIB): CPI Thu 19:30 · FOMC Minutes Thu 01:00 …" **(Aug 2026 sample brief format)** | When should I shrink size / prepare scenarios? |
| **Surprise index (ESI)** | "US Surprise +8.2 → USD supportive" **(Aug 2026 sample value)** | Has recent US data consistently beaten expectations (dollar bias)? |

### 1.4 Why Swing Traders (Days–Weeks) Care Specifically

A swing timeframe = holding positions overnight across many release sessions. The calendar is a **temporal minefield map**: knowing the exact hour = knowing when not to add risk, when to widen stops, or when to prepare an if-then plan (see §6). Without this block, all other blocks only tell you wind direction: Block I tells you when storms are scheduled.

### 1.5 Division of Labor: Blocks A–H Speak LEVEL, Block I Speaks SURPRISE

So expectations aren't misplaced:

| Question | Answered By | Example |
|---|---|---|
| "Where is inflation now, heating up or cooling?" | Block C (level + momentum) | "CPI 3m-ann 2.8% COOLING" (Aug 2026 sample output) |
| "Was that release a surprise or not?" | **Block I** (surprise) | "Claims 203K (cons 208K) → positive surprise" |
| "When is the next risky moment?" | **Block I** (radar) | "CPI Thu 19:30" |
| "So should price go up or down?" | Composite regime (§11): not Block I alone | "EASING + LIQUIDITY EXPANDING (score +1.2)" |

Block I intentionally does not answer the final question alone: a surprise is an *input*, while trade direction remains a decision of the regime + your risk management.

---

## 2. Glossary of Block I Terms

| Term | Plain-English Meaning | Why It Matters to You |
|---|---|---|
| **Event / data release** | Official economic data announcement (CPI, NFP, ISM, FOMC decision) | Source of scheduled price spikes |
| **Consensus (consensus/forecast)** | Average prediction of economists/analysts before release | This is "market expectation": baseline for measuring surprise |
| **Actual** | Official released figure | Compared vs. consensus to measure surprise |
| **Previous (+revision)** | Prior period's figure, sometimes revised | A large revision alone can move the market |
| **Beat / miss** | Actual better / worse than consensus | Trader shorthand for surprise direction |
| **Surprise** | Difference actual − consensus | Raw material for all calculations in this block |
| **Surprise index / ESI** | One summary number: weighted average surprise across all indicators (inspired by Citi Economic Surprise Index: custom formula, not a Citi replica) | "Data momentum": whether the economy has recently over-/under-delivered |
| **z-score** | Surprise measured in "normal surprise units" for that indicator (see §4.2a) | Makes CPI and ISM comparable apples-to-apples |
| **5y rolling σ (sigma)** | How wide actuals typically miss consensus over the last 5 years, per indicator | Denominator of z: whether a "0.3pp miss in CPI" is big or small depends on σ |
| **Winsorize ±4σ** | Extreme surprises are capped at ±4 so they don't distort statistics | One crazy event doesn't warp σ forever |
| **90-day decay** | Older surprises fade exponentially in weight | Market stops caring about March CPI by August |
| **Weighted average** | Average giving different weights per item (here: newer = heavier) | How ESI summarizes without letting stale data pollute it |
| **low_conf** | "Low confidence" marker (insufficient historical data, <30 observations) | Don't place big decisions on numbers carrying this flag |
| **Name normalization + dedup** | Four sources name events differently; system unifies then drops duplicates | 4 "CPI" rows from 4 sources become 1 clean row |
| **Time precedence** | Trust hierarchy for timestamps: curated > TV/CME > FMP > EODHD | Wrong time = you stand by at the wrong hour |
| **00:00 = date-only** | Many sources only know the date and write 00:00 as a placeholder | Does NOT mean a midnight release! |
| **Importance/impact tier** | Event importance level (TV uses −1/0/1 scale) | Filters the radar: not all releases are equal |
| **Speech** | Central bank official speech (e.g., Powell) | Often moves markets without any numbers |
| **Presser** | FOMC press conference, 14:30 ET (after the 14:00 ET decision) | Often more volatile than the statement itself |
| **Minutes** | FOMC meeting minutes (released ~3 weeks post-meeting) | Second-order event, still on the radar |
| **Jackson Hole (JH)** | Annual Fed symposium in Wyoming (Aug), with a keynote address | Real case of why "exact time" is hard: see §3.3 |
| **Point-in-time (official release timestamp)** | Every number records WHEN the market first learned it | Prevents analytical cheating: no peeking into the future |
| **EDT/EST vs. WIB** | New York is 11 hours behind during EDT (Mar–Nov), 12 hours during EST | WIB event times shift 1 hour at every seasonal change |
| **Source tier (T1/T3)** | T1 = paid subscription (FMP/EODHD); T3 = gray/unofficial (TV, CME public feed) | Determines how much we trust it & fallback plan |
| **Append-only** | Stored data is never overwritten; corrections = new row | Surprise history cannot be "quietly fixed" later |
| **Upsert (consensus only)** | Updating a row is allowed: only pre-release | Consensus is live: analysts revise forecasts leading up to release |
| **Event radar** | Upcoming event list display in the brief | Your risk planning tool, not a buy/sell signal |
| **Variance event** | Event that widens the price movement range (volatility) | Reason to shrink size ahead of CPI/FOMC: not a directional forecast |
| **Symposium** | Calendar row typed as "multi-day affair" (not a timed release) | Always shows 00:00: ignore; look for the speech row inside it |
| **Gray source (T3)** | Unofficial/unsupported source (TV, CME public feed): can die anytime | Why the calendar is built as a union + fallback |
| **NFP** | Nonfarm Payrolls: US non-farm job change (BLS release, first Friday monthly) | Alongside CPI = the labor release that moves dollar & indices most |
| **BLS** | Bureau of Labor Statistics: US labor & price statistics agency (CPI, NFP) | Publisher of the 08:30 ET releases most watched by markets |
| **BEA** | Bureau of Economic Analysis: US national accounts agency (GDP, PCE) | Publisher of PCE (the Fed's target metric) |
| **SPF** | Survey of Professional Forecasters: professional economist forecast survey (Philly Fed) | Documented research alternative for thin historical ESI eras (§18.4) |
| **MPC** | Monetary Policy Committee: BoE policy committee (8 decisions/year) | Calendar for the GBP leg of crosses & GBPUSD |

---

## 3. Data Map: Where This Calendar and Surprise Come From

### 3.1 Source Table (Union-4 + Curated Table)

| # | Source | What It Actually Is | Who's Behind It & Schedule | Why Chosen (Rejected Alternatives) | Reading Notes |
|---|---|---|---|---|---|
| 1 | **Primary calendar: FMP** `/stable/economic-calendar` | Economic calendar aggregator (subscription, Tier T1) | Daily fetch, **14-day** window | Most complete structured consensus + actual, already subscribed | Times are often only exact for regular releases; serves as name/event anchor |
| 2 | **Union-2: EODHD** `/economic-events` | Second aggregator (T1) | Daily | Main role: **cross-verifying** FMP rows | Not a primary time source (lowest precedence) |
| 3 | **Union-3: TradingView** `economic-calendar.tradingview.com/events` | TV calendar; **live-verified**; gray (T3): requires Origin/Referer headers; params `from/to` ISO-ms + `countries=US`; importance −1/0/1 | Daily | **Primary exact UTC time source for central bank speeches**: rejected alternative: guessing times from dates | **"Symposium" type rows at 00:00 = ignore** (not real times) |
| 4 | **Union-4: CME** `/services/economic-release-filters` → `POST …-dates` → `POST …-events` | CME economic calendar via gray path (T3, backdoor: see §18.1) | Daily | Unique bonus: **exact UTC time + impact tier + actual + consensus + previous**: direct surprise input from one place | Technical trap: `impact` param **must be `null`** (string = 403); old cchummer data feed is **DEAD** |
| 5 | **Curated table** (internal config, updated quarterly) | Hand-curated list from official agency announcements: **authoritative for times** | FOMC 14:00 ET + presser 14:30; **JH keynote 10:00 ET**; official BLS/BEA release schedules a year ahead | Guarantees exact times for the most market-moving events; FOMC vendored through 2028-01 and **checked every January** vs. federalreserve.gov | Time precedence #1: overrides all other sources |
| 6 | **Speeches** (FMP events) | Official speech rows (Powell etc.) | Daily | "Who speaks when" radar for Block A | Sample output: "Powell 21:00 WIB (10:00 EDT)" **(Aug 2026 sample brief format)** |
| 7 | **Surprise index (ESI)**: computed | Not fetched: computed from collected actual+consensus | Computed daily at 06:30 WIB fetch | Inspired by Citi Economic Surprise Index, custom-implemented formula (raw+derived, §0.4 principle): not a replica of Citi's methodology | Output: "US Surprise +8.2 → USD supportive" **(Aug 2026 sample value)** |

All calendar sources are merged via **union + dedup**, not picking just one. Fetch scheduled **06:30 WIB** (before the 07:00 brief: §13).

### 3.2 Why a UNION of Four Sources + Curated Table (Not One Source)

Each source has different weaknesses:

| Weakness | Covered By |
|---|---|
| FMP/EODHD often only know the date (00:00 time) for speeches & non-regular events | TV + CME (exact UTC time) |
| TV lacks consensus as complete as FMP | FMP + CME |
| CME is gray: can die anytime | Curated table + three other sources |
| Any aggregator source can miscopy major event times | **Curated table** (from official agency announcements, precedence #1) |

Alternatives **rejected** by design: (a) relying on a single source: one wrong timestamp = you stand by at the wrong hour; (b) paid institutional calendars: not purchased for this need; (c) guessing times from general patterns ("CPI is usually 8:30") without verification: violates integrity over speed.

Mechanics: event names are normalized (`normalized_name`) → deduped on (name, time) → **timestamp taken from the highest-precedence source with a real time**: curated > TV/CME > FMP > EODHD; 00:00 is marked date-only. Acceptance test is explicit: 4 rows from 4 sources must become **1 row** (model specification §3-I).

### 3.3 Exact Times: The Jackson Hole Story

**Problem**: Jackson Hole is a multi-day symposium. Many calendars show it as ONE row named "Symposium" with time 00:00: nearly useless, whereas what moves the market is **Powell's keynote at a specific hour** (10:00 ET during EDT = 21:00 WIB). Ordinary aggregator calendars often omit the speech time altogether.

**Three-layer solution** (all live-verified 2026-08-29, §15.3):
1. **TV** proved to return central bank speeches with **exact UTC time**: this closes the Jackson Hole case.
2. **CME** also provides exact UTC times.
3. **Curated table** pins "JH keynote 10:00 ET": if both gray sources above die, the time remains right.

Residual rule: "Symposium" type rows at 00:00 are ignored (not a real release time); any 00:00 time = date-only.

**Time conversion (worth memorizing briefly)**: timestamps stored in UTC, displayed in WIB (season-aware conversion):

| Event | ET | WIB during EDT (Mar–Nov) | WIB during EST (Nov–Mar) |
|---|---|---|---|
| BLS Release (CPI/NFP) | 08:30 | **19:30** (brief sample line "CPI Thu 19:30", Aug 2026) | 20:30 |
| FOMC Decision | 14:00 | **01:00 (next day)** | 02:00 |
| FOMC Presser | 14:30 | 02:30 next day | 03:30 next day |
| Jackson Hole Keynote | 10:00 | **21:00** ("Powell 21:00 WIB (10:00 EDT)", Aug 2026 sample) | 22:00 |

Seasonal trap: WIB times for US events **shift by 1 hour** at every EDT↔EST switch: Block I's radar recalculating automatically keeps you from arriving an hour too early/late every November and March.

### 3.3b Map of Key Hours Across the Day & Week (All from Spec; WIB during EDT)

| When (ET) | WIB (EDT) | What | Time Source |
|---|---|---|---|
| 08:30, release day | 19:30 | BLS Releases: CPI, NFP/payrolls (scheduled a year ahead → curated table) | Curated (BLS) |
| 10:00 | 21:00 | Jackson Hole Keynote (August); "Powell 21:00 WIB (10:00 EDT)" (Aug 2026 brief sample) | Curated + TV |
| 14:00 | 01:00 next day | FOMC Decision (8 meetings/year, vendored through 2028-01) | Curated (Fed) |
| 14:30 | 02:30 next day | FOMC Presser | Curated (Fed) |
| ~14:00 (3 weeks post-meeting) | 01:00 next day | FOMC Minutes | Curated + TV |
| Thursday 08:30 | Thursday 19:30 | Initial claims (weekly) | Curated (DOL/ETA: weekly claims are published by the US Dept of Labor, not BLS) |
| Friday 15:30 | **Saturday 02:30** | CFTC COT Release (Block G radar: used for weekend positioning brief) | Curated (CFTC) |

Note: the "ISM Services Tue 23:00" line in the Aug 2026 sample brief illustrates the brief display format: per-event times are still read from the union/curated exact-time column, not memorization.

### 3.4 How to Read the Numbers: Per-Event z and ESI

**Per-event z** (§4.2 definition): signed and unitless. Reading guide:

| \|z\| | Reading | Note |
|---|---|---|
| < 0.3 | Small: nearly in line with expectations | Usually just intraday noise |
| 0.3–1.0 | Real | Starts nudging policy expectations |
| 1.0–2.0 | Large | Often shifts session/day bias |
| ≥ 4.0 | Extreme: **capped at ±4** (winsorized, from spec) | Extreme surprises are capped at ±4 so statistics aren't poisoned |

**ESI (aggregate)**: positive = US data consistently *beating*; negative = consistently *missing*. Value 0 = data in line with expectations. What matters isn't just its level, but **its direction flipping**: that is the "surprise flip" anomaly (§11.5) that triggers an alert. Sample spec output: "US Surprise +8.2 → USD supportive" **(Aug 2026 sample value)**: tight data → strong dollar bias.

**Direction to assets is NOT one-to-one** (most common trap: details §5):
- Strong data (positive ESI) → usually **headwind** for XAUUSD/XAGUSD (dollar & real yields up) and EURUSD; **tailwind** for DXY.
- But in the *decoupling* era (gold rising despite rising real yields: Block B/H signals), that chain can break. Always read through the regime, not automatically.

---

## 4. Upstream-to-Downstream Logic: From Raw Numbers to Brief Line

### 4.1 Daily Pipeline (Runs 06:30 WIB)

```
[1] FETCH    FMP + EODHD + TV + CME (14-day window) + curated table
[2] NAME NORM   "CPI m/m" / "Consumer Price Index" / etc. → single normalized_name
[3] DEDUP    (name, time) → 1 row per event  (test: 4 sources → 1 row)
[4] TIME     precedence: curated > TV/CME > FMP > EODHD; 00:00 = date-only
[5] CONSENSUS recorded WITH ITS SOURCE (consensus_source);
    upsert ONLY pre-release (consensus can indeed change ahead of release)
[6] ACTUAL   append-only post-release (revision = new row, never overwrite;
    each figure carries official release timestamp = when the market knew)
[7] z        surprise_z = (actual − consensus) / σ_indicator
             5y rolling σ, updated per release, winsorize ±4σ, min 30 obs
             (quarterly with n<30 → permanent low_conf in indicator_stats table)
[8] ESI      aggregate = Σ z·e^(−Δt/90d) / Σ e^(−Δt/90d)
             days with no release → ESI carries forward last value (not 0!)
[9] BRIEF    "Changed overnight" lines (newly released events)
             + "This week" (radar) + "US Surprise …"
```

Everything is stored in the `events` table (fields: `event_uid, ts_utc, official release timestamp, country, name, normalized_name, importance, consensus, consensus_source, actual, actual_source, previous, surprise_z, is_curated`) and `indicator_stats` (`indicator, as_of, sigma, n_obs, window, low_conf`). The chain can be traced via the terminal inspection tool exploration tool (the L1→L4 provenance inspector) from the brief line down to the raw fetch log (model specification §8).

### 4.2 Transform Concepts, Explained from Zero

**(a) z-score: "how many surprise units."**
Problem: is a 0.3 percentage-point miss in CPI big or small? What about a 50k miss in NFP? They can't be compared directly: units differ, "normal" differs too. z-score divides the surprise by the **typical miss width** for that indicator (σ, computed from 5 years of historical surprises, rolling, updated every release). Result: "CPI missed by 1.4× its normal," "NFP missed by 0.6× its normal": now comparable. Analogy: being 15 minutes late for an intercity train is normal; being 15 minutes late for a promised 5-minute takeaway is a scandal. z tells you which one you're dealing with.

**(b) Winsorize ±4σ: anti-poison guardrail.**
If one crazy event (a 10σ miss during a crisis) were allowed in raw, it would inflate σ for the next 5 years, making all subsequent surprises look tiny. So surprises are capped at ±4 before use (spec: "one 10σ event doesn't poison").

**(c) 90-day exponential decay: fading market memory.**
Weight of each surprise = e^(−Δt/90d), Δt = age of surprise in days. Meaning: today's surprise has weight 1.0; a surprise 90 days ago has weight ≈ 0.37; 180 days ago ≈ 0.13; a year ago practically zero. Half-life ≈ 62 days. This mimics how markets work: December's CPI surprise no longer moves anything in August.

**(d) Weighted average: summarizing without getting dragged by stale data.**
ESI = Σ(z × weight) / Σ(weight). Unlike a simple average (all items weighted equally), a weighted average gives louder voice to fresh surprises. And because the denominator is Σweights (not number of days), **days without releases do not pull ESI toward 0**: ESI carries forward its last value until a new surprise arrives (explicit spec rule).

**Complete arithmetic illustration** (σ figures and event ages below are decorative for calculation practice: NOT verified values; only the structure is from the spec):

```
Step 1: per-event z:
  CPI: actual 3.1% vs. cons 3.0%; historical CPI σ = 0.15
       z = (3.1 − 3.0)/0.15 = +0.67
  ISM: actual 48.2 vs. cons 48.8 (Aug 2026 spec sample level);
       σ = 1.6 → z = (48.2−48.8)/1.6 = −0.38

Step 2: decay weight (90 days):
  CPI released 10 days ago → weight = e^(−10/90) = 0.89
  ISM released 40 days ago → weight = e^(−40/90) = 0.64

Step 3: ESI:
  = (0.67×0.89 + (−0.38)×0.64) / (0.89 + 0.64)
  = (0.596 − 0.243) / 1.53
  = +0.23  → recent data slightly above expectations
```

Notice two properties emerging from the example: (1) older events still vote, just more quietly; (2) one strong indicator can be "offset" by another indicator missing: ESI is a joint balance sheet of surprises, not a CPI-only megaphone. The next day with no releases at all, ESI is still +0.23 (carried), not 0.

**(e) Why not momentum/percentile here?**
Momentum (direction of change) and percentile (historical rank) are tools for other blocks. In Block I the equivalent is **ESI direction flipping** ("surprise flip"), captured as an anomaly/alert rather than a pillar state: see §4.3.

### 4.3 State & Contribution to Composite Signal

Design fact you should understand (and may challenge): **Block I has zero weight in the regime score**. Official weights (§11): A.20, B.20, C.15, D.15, E.15, F.15: summing to 1.00, without "I". Rationale (interpretation, not a spec quote): surprises are **drivers of change**, not **states**; most of their information is already reflected in prices and in Block D: giving them a separate weight risks double-counting.

Block I contributes via **four indirect paths**:

| Path | Mechanism | Feeds Into |
|---|---|---|
| ISM enters "level+surprise" | PMI from the calendar is used by Block D with both its level (>50/<50) AND its surprise | Block D → Dalio quadrant (growth momentum) |
| "Surprise flip" anomaly | ESI flips direction noticeably → alert | §11.5 anomaly list |
| Dollar narrative | "US Surprise +8.2 → USD supportive" → DXY bias | Reading metals/majors |
| Risk radar | "This week" line → your sizing/timing decisions (not an automated number) | Manual risk management |

---

## 5. Reading Block I Lines in the Brief + Common Misreading Traps

Block I lines in the brief (Aug 2026 sample):

```text
Changed overnight:
• Claims 203K (cons 208K) → tight labor, positive surprise
This week (EDT→WIB): ISM Services Tue 23:00 · CPI Thu 19:30 · FOMC Minutes Thu 01:00
(and in the data momentum section:)
US Surprise +8.2 → USD supportive
```

| # | Misreading Trap | Correct Reading |
|---|---|---|
| 1 | "Positive surprise = buy gold" | Positive surprise (strong data) is usually a **headwind** for gold (dollar/real yields up). Asset direction is read through the regime, not the surprise sign |
| 2 | Claims below consensus = "negative" surprise because 203 < 208 | Economy is strong when claims are **low**: the economic sign is inverted for "smaller is better" indicators. The brief writes its economic meaning ("tight labor, positive surprise") |
| 3 | "This week" 19:30 line = stays 19:30 year-round | WIB times for US events **shift by 1 hour** during EST (Nov–Mar): 19:30 → 20:30 WIB |
| 4 | ISM 48.2 vs. cons 48.8 = terrible | Level 48.2 is indeed contraction (<50), but vs. consensus it's just a slim miss. **Level ≠ surprise**: two different readings (Aug 2026 spec example) |
| 5 | ESI ticked on a given day = good data came out | On days without releases, ESI **carries forward prior value**: flat/carried movement isn't a new signal |
| 6 | 00:00 in raw data = midnight release | 00:00 = **date-only** (source only knew the date): system looks up the time from a higher-precedence source |
| 7 | Consensus = fixed certain number | Consensus shifts ahead of release (hence the system may only update it **pre-release**, logging `consensus_source`) |
| 8 | Actual in brief = final truth | Actuals are often **revised** the next month; surprises are computed on the first print (point-in-time), revisions are recorded as new rows |
| 9 | Large z in two different indicators = equally huge shock | z already standardizes per indicator: that's the whole point: z 1.5 in CPI ≈ z 1.5 in NFP in "relative surprise" |
| 10 | All events are equally important | There are tiers (TV: −1/0/1; CME: impact tier). Low-tier releases rarely change swing bias |
| 11 | Quarterly indicators have equal-quality z | Quarterly series with <30 observations in 5 years → **permanent low_conf**: low confidence, recorded in `indicator_stats` |

---

## 6. Specific Relevance to Your Instruments

| Instrument | Most Market-Moving Events | Channel | Swing Notes |
|---|---|---|---|
| **XAUUSD / XAGUSD** | CPI, NFP, FOMC + presser, PCE, Powell speeches | Real yield (Block B) + dollar (A) + Fed expectations | Ahead of CPI/FOMC: shrink size or widen stops; use implied vol for sizing: Aug 2026 spec example: "silver vol 46 vs gold 24 → XAG sizing ½ XAU" (CVOL, Block F) |
| **XCUUSD (copper)** | US releases above + **China PMI (Caixin/NBS)** via calendar | Dollar + China demand (non-US Block D) | Spec example: "Caixin mfg 49.8 → thin contraction: neutral"; US ISM mfg also relevant (industrial channel) |
| **BTC / ETH** | FOMC, CPI, NFP | Liquidity (E) + risk appetite (F) | Crypto now reacts to US macro; check funding/OI (H) before events: high leverage + event = big amplitude |
| **US100/500/30** | CPI, NFP, FOMC+presser, ISM, GDP | Rate expectations + growth | Spec example: strong releases can flip US500 vs. US100 preference (VXN/VIX ratio, Block F) |
| **EURUSD / GBPUSD / majors** | US releases (ESI → DXY) + **ECB/BoE** (local leg) | Rate differentials & policy | BoE MPC 8×/year (Block A); EA HICP/PMI enter calendar for EUR leg: e.g., market pricing ECB +45bp through Dec-26 (ESR, Aug 2026 research sample) |
| **XAUEUR / XAGGBP / crosses** | **Two calendars at once**: US events + EA/UK events | Both legs can move in opposite directions | Moves often come from the XAU leg (spec example: "XAUEUR: move from XAU leg"); check HICP/BoE schedule before judging the cross |
| **DXY** | All US releases | ESI = dollar bias | "US Surprise +8.2 → USD supportive"; cross with ICE DXY futures positioning (G) |

**Radar playbook for swings (prep before CPI/NFP/FOMC):**
1. **T-1 / morning of T**: open the "This week" line: note exact WIB hour, consensus, and previous.
2. **Prepare two if-then scenarios** before release: if big beat, where do my instruments react under today's regime (not a fixed assumption); if big miss, where. Write it down first, don't improvise while price gaps.
3. **Scale positions down** ahead of top-tier events: or partially neutralize; implied vol (GVZ/CVOL, Block F) tells you how "expensive" the expected move is.
4. **Don't place new entries in the release minute**: spreads widen, liquidity is a mirage. Swing traders wait 15–30 minutes post-release (or until the presser finishes) to see where direction converges.
5. **Two-act FOMC**: statement at 14:00 ET (01:00 WIB during EDT) then presser at 14:30 ET: big reactions often happen during Q&A, don't assume it's over once the rate number prints.

---

## 7. What Can Go Wrong: Degradation, Data Quality, Limitations

### 7.1 Degradation Modes (by Design: Gray Sources Can Always Die, §0.3)

| Scenario | Effect | System Action |
|---|---|---|
| **TV dead** | Lose exact speech times | Calendar remains FMP ∪ EODHD + curated (exact wording of §11.4 fallback rule; CME enters union via §18.1: practically the union stays 4 sources) |
| **CME public feed dead** | Lose one source of actual/consensus/time | Union drops to 3 sources + curated; times remain guaranteed for curated events |
| **FMP/EODHD dead** | Thinner consensus | Other sources + curated; rows without consensus do not generate z (never fabricated) |
| Curated table stale | Official event time changes | Updated quarterly; FOMC schedule vendored through 2028-01 and checked every January vs. federalreserve.gov |

### 7.2 Data Quality: Anticipated Traps

- **Consensus can differ across sources**: hence every value records `consensus_source`; consensus updates are only allowed pre-release, and logged thereafter.
- **Actuals get revised** (ICSA, CPI, payrolls love revisions): actuals are stored append-only with point-in-time official release timestamp; surprises are always computed from the first print the market saw, so analysis never cheats with future revised numbers.
- **CME technical quirk**: `impact` param must be sent as `null` (string = 403); old calendar data feed (cchummer) is dead: CME calendar must go through the filters → dates → events chain.
- **"Symposium" 00:00 rows in TV** = ignore (Jackson Hole case, §3.3).
- **Market holidays** (FMP `holidays-by-exchange`): US holidays have no 08:30 ET releases; also used as an alarm guard for the CME data collector so it doesn't misread holidays as "gaps."

### 7.3 Analytical Limitations (Which You Must Be Aware Of, Not Hidden)

1. **Pre-2018 historical ESI is thin**: limited consensus data; historical ESI for that period carries `low_conf` (documented research alternative: SPF survey median, §18.4). Long-term backtests must not lean on young ESI.
2. **Quarterly indicators (n<30 observations in 5 years) are permanently low_conf**: their z is displayed with a warning, not trusted blindly.
3. **±4σ cap** means crisis-scale extreme surprises are **slightly understated** by design (deliberate compromise for σ stability).
4. **ESI doesn't know "why"**: it only detects beat/miss patterns; interpreting the cause remains your job reading across blocks (e.g., beat from energy ≠ beat from wages: different implications for inflation & the Fed).
5. **Event times can change/be canceled** (rescheduled speeches, delayed releases): time precision means precision of the "latest verified schedule," not a guarantee.
6. **Speeches have no numbers**: z is undefined for speeches: the radar still shows them (their impact is real), but ESI excludes them.

### 7.4 Questions to Challenge the Design (Critical Thinking Exercise)

This block's parameters are choices, not laws of nature: worth questioning during calibration (quarterly re-calibration is part of the process, model specification §6.2):

1. **Why 90-day decay instead of 60 or 120?** 90 days ≈ one quarter: assuming the market "closes the books" on a quarter of data and resets. If your trading style is shorter, ESI can feel sluggish; that's why per-event z is still shown, not just the aggregate.
2. **Why a 5-year σ window?** Classic trade-off: long enough to be stable, short enough to track survey regime shifts. Too long → σ drags in irrelevant eras; too short → z jumps around.
3. **Why isn't ESI weighted in the regime score?** See §4.3: risk of double-counting with Block D. If ESI ever proves to lead the regime, it's a valid candidate for design revision.
4. **Why winsorize at ±4 instead of ±3 or ±5?** Tighter cap dampens crisis shocks more; looser cap lets a single event inflate σ more easily. This parameter can be re-tested on our own data once history accumulates.

---

> **Related reading**: Block A guide (where CPI surprises flow: FedWatch & yields) · Block B guide (gold's main channel) · Block D guide (consumer of PMI z: level+surprise) · Block F guide (sizing around events with implied vol).
> Any number's chain can be traced via the terminal inspection tool exploration tool (the L1→L4 provenance inspector once build is complete): from the brief line down to the raw fetch log.
