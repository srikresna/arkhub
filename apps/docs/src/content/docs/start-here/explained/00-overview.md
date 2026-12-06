---
title: "00: System Overview"
description: "Zero-to-one macro foundations overview introducing the nine indicator blocks, EOD swing workflow, and ΦARK WATCH architecture."
sidebar:
  order: 1
---

:::note[Curriculum Note]
This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 39-Asset IMPACT Matrix, and Layers 1B & 2B), see the Swing Models & Active Formulas section.
:::

> Educational guide for the system owner (retail swing trader, non-finance background). All terms are explained from scratch.
> Role: introduction to the entire foundations curriculum series. The individual block guides (01, 02, …) cover each block in detail: this document provides the map and core concepts.
> Example values marked "(Aug-2026 example)" are drawn from live reference snapshots.

---

## 1. Why this document exists

The ΦARK WATCH system is a US-macro monitoring engine that compiles a one-page summary every morning (**"Daily Macro Overview"**) covering: the current big-picture market environment, what changed overnight, and what it means for the instruments you trade (`XAUUSD`, `XAGUSD`, `HG1`, crosses, `BTC`/`ETH`, `US100`/`500`/`30`, `EURUSD`/`GBPUSD`/majors, `DXY`) on a multi-day to multi-week swing timeframe.

The problem: the system pulls hundreds of series from dozens of sources. If you only read the final output, the system becomes a black box: you have to trust numbers whose origin you do not understand. The foundations curriculum guides exist to open up that black box: you can trace every number in the brief back to its raw source, and you understand **why** it is calculated that way, not just **what** it is.

An analogy for this guide's role: if the system is a house, the technical specifications are the bill of materials and contractor blueprints, while foundations curriculum is the guided tour for the homeowner. Document 00 is the first tour: the floor plan, where the light switches are, and which structural walls can or cannot be knocked down.

---

## 2. Core concept: REGIME: reading the season, not forecasting hourly weather

### 2.1 Basic analogy

There are two ways to look at markets:

- **Forecasting hourly weather**: "Tomorrow at 10:00 AM `XAUUSD` will rise 0.4%." That is a point prediction: nearly impossible to do consistently, and this system does NOT attempt it.
- **Reading the season**: "We are entering a season where the Fed leans toward cutting rates, liquidity is expanding, and inflation is cooling." The season does not tell you what hour it will rain, but it tells you that carrying an umbrella will be right more often than wrong over the coming weeks.

Multi-day to multi-week swing trading lives on the seasonal scale. That is why the system's single primary "product" is the **regime** reading: a big-picture condition label such as:

```text
REGIME : EASING + LIQUIDITY EXPANDING   (score +1.2 → risk-on)
QUADRANT: growth STEADY × inflation COOLING → "disinflationary growth"
```

(Aug-2026 example)

Those two lines are the conclusion; the rest of the brief is the supporting evidence.

### 2.2 How the regime is calculated (big picture; transform details in §6)

1. Every raw series (e.g., 10Y real yield) is converted into standardized numbers that can be compared across different units: **z-score** and **percentile** (explained in plain English in §6.3).
2. Series within the same group are averaged into a **pillar** (e.g., the Real Yield pillar = average z-score of Block B members).
3. Six pillars (A–F) are summed with fixed weights → **regime score** between −2 and +2.
4. The label is derived from the combination of each pillar's **state** (e.g., Policy=CUTTING + Liquidity=EXPANDING).
5. A score crossing ±0.5 = a state flip (this threshold is intentional so minor daily fluctuations do not make labels flicker).

Baseline v1 weights:

| Pillar (block) | Weight | Question the pillar answers |
|---|---|---|
| A: Policy, Rates & Dollar | 0.20 | Which way are central banks leaning? Is the dollar strengthening or weakening? |
| B: Real Yield | 0.20 | What is the "opportunity cost" of holding gold or cash? |
| C: Inflation | 0.15 | Is inflation heating up, stable, or cooling? |
| D: Growth | 0.15 | Is the economy expanding or slowing? |
| E: Liquidity & Fiscal | 0.15 | Is money circulating in the system increasing or shrinking? |
| F: Stress, Vol & Sentiment | 0.15 | Is the market calm or panicking? |

Notice: G (positioning), H (flows), and I (calendar) **do not enter the score weights**. They are timing and confirmation layers: see §5.2. This is a design choice you can challenge, and the rationale is: G/H answer "who is already in the trade" (which can be an entry contraindication, e.g., "tailwind BUT crowded → wait for a pullback"), not "what season is it right now".

Alongside the regime score, there are two companion composites:

- **Dalio quadrant**: growth momentum axis (from Block D) × inflation momentum axis (from Block C) → 4 quadrants, each mapped to historical instrument return tendencies. Example: "growth STEADY × inflation COOLING" = the classic season friendly to metals and bonds.
- **Dollar smile**: the dollar's position on the "smile" curve: right (dollar strong because US growth outperforms), middle, or left (dollar strong because the world is panicking). Uses `DTWEXBGS` 20-day momentum + US−EU rate differential + ex-US PMI. Determines whether the dollar is a tailwind or headwind for your entire book.

### 2.3 Why the "season" approach fits your swing timeframe

The economic reasoning is straightforward:

- **Macro data ticks slowly.** Most inputs in this system release weekly or monthly (claims every Thursday, CPI monthly, COT every Saturday, SLOOS quarterly). That cadence cannot be exploited by 5-minute trading, but it is highly relevant for positions held for days to weeks: matching your exact cadence.
- **Transaction costs & noise.** The shorter the horizon, the larger the share of price movement that is pure random noise relative to signal. On a swing horizon, seasonal signals have room to play out: whereas short-term forecasts rarely pay off after friction.
- **Seasons can be wrong, but they are verifiable.** Because every seasonal component is scheduled public data, you can audit when a reading was wrong, and historical backtesting measures hit-rates per regime: something impossible with intraday "gut feel".

### 2.4 What a regime is NOT

A regime is not a prediction of tomorrow's price direction, not an automated entry/exit signal, and not absolute truth. It is a **condition compass**: it tells you the prevailing wind direction so your positioning decisions (long/flat/size) have context. The system also deliberately displays score + label + evidence rather than bare recommendations: the decision always remains yours. One practical directional cue from the brief example: a combination supporting risk assets is labeled explicitly ("score +1.2 → risk-on"); the opposite combination (e.g., HIKING + LIQUIDITY CONTRACTING + high STRESS) reads as a defensive season: and the full regime→bias mapping per instrument is calibrated via historical backtesting, not guessed from raw scores.

---

## 3. System glossary

| Term | Plain-English meaning | Why it matters |
|---|---|---|
| Series | A single time-ordered data sequence (e.g., "daily 10Y yield"). The smallest unit of data in the system. | All analysis is built from series; the registry tracks hundreds of them. |
| Block (A–I) | A group of series answering one big question (e.g., Block C = everything about inflation). | The main mental structure of the system; the brief and terminal inspection tool are organized by block. |
| Pillar | The average z-score of one block's members that enter the regime score (A–F only). | The bridge between "many numbers" and "one score". |
| State | A word label for a series or pillar: `FALLING`/`FLAT`/`RISING`, `COOLING`/`STABLE`/`REACCEL`, etc. | Humans read words better than decimals; state is the official translation of numbers. |
| z-score | "How many steps away from normal": today's value minus the 5-year average, divided by normal volatility. Analogy: an exam score of 80 only has meaning if you know the class average is 70 and standard deviation is 5 (z = +2 = well above normal). | A common language for comparing things with different units (bps, %, thousands of people). |
| Percentile | Today's ranking in its own history. "8th percentile" = only 8% of historical observations were lower. Analogy: 8th out of 100 tests. | Answers "is this extreme or ordinary?" without assuming a bell-curve distribution. |
| Momentum-N | Change over N trading days. Analogy: not the car's position, but its speed. | Direction of change often matters more than level for swing trading. |
| Weighted average | An average where certain members count for more. Analogy: final course grade = 40% final exam + 60% assignments. | Used in pillar weights and in the surprise index (newer news weighs more, decaying over 90 days). |
| Surprise / deviation | Actual release minus consensus (economist forecast), normalized into a z-score. | Markets move on surprises, not on the number itself; "US Surprise +8.2 → USD supportive" (Aug-2026 example). |
| Primary / secondary | Main source for a series + its official backup. | If primary dies or looks strange, secondary takes over: and the gap between them acts as a quality alarm. |
| Tier 0–4 | Source trust ranking (see §7). | Determines which source is trusted first when two sources disagree. |
| Secondary / Degradable source | A source accessed through an unofficial path (undocumented API, header trick). | Its data is often unique and valuable, but it can change or break anytime: a backup plan is mandatory. |
| Raw / derived | Raw = numbers exactly as received from the source. Derived = our calculations (z, state, score). | Golden rule: derived data can always be recomputed from raw. No number ever loses its source. |
| Append-only | Raw tables are never edited; corrections = new rows. | Official data revisions (which happen often!) are recorded rather than overwriting history. |
| Vintage | An "edition" of a value: the number known on a specific date, including before revisions. | Prevents backtest cheating: a 2026 system must not "know" 2023 revised numbers before they were released. |
| Look-ahead bias | A historical analysis error that uses information not yet available at that time. | Enemy number one of backtesting; official release timestamp exists specifically to prevent this. |
| Freshness stamp | Data age marker: every series has an official release schedule; past schedule without an update = marked stale. | Stale data used silently is more dangerous than missing data. |
| Degradation | Fallback mode: source dies → system steps down to backup and WRITES it in the brief. | So you always know when this morning's quality is lower than usual. |
| Brief | The daily summary sheet (**Daily Macro Overview**). | The final product you read every morning before the US session. |
| UTC / WIB / ET | UTC = global standard time (storage). WIB = your display time. ET = US market time (release schedules). | WIB–ET gap is 11 hours during EDT (Mar–Nov), 12 hours during EST. Wrong conversion = misreading CPI/FOMC schedules. |
| Regime score | A −2…+2 number from weighted six pillars; the season label comes from state combinations. | The top-level conclusion of the entire pipeline. |
| Risk-on / risk-off | Risk-seeking market mood (capital flows into risky assets) vs defensive (capital flees to safe havens). | The fastest way to translate the season into portfolio posture. |
| Tailwind / headwind | Wind at your back (pushing your position) vs wind in your face (fighting it). | The brief uses these terms per instrument, combining multiple blocks. |
| Crowded | Too many participants in the same position (measured by positioning z-score). | Entry contraindication: a panicked crowd exiting together = sharp move against you. |
| Squeeze | Rapid price move caused by crowded positions getting trapped (not by new news). | Why the system monitors positioning concentration + physical stocks (silver/copper). |
| Quarantine | Primary & secondary disagree beyond tolerance → neither is used + flag raised. | The system chooses to be honestly blank rather than silently wrong. |
| Golden anchor | Locked expected values per series from research (e.g., `DGS10`=4.67 @2026-08-27) for data-truth verification. | Repeated check that the official data feed pulls the RIGHT data, not just ANY data. |
| As-of join | How series of different frequencies are combined: use the latest value ALREADY released on that date. | Look-ahead variant: joining with an unreleased number = cheating backtest. |
| `INSUFFICIENT` | Official state when there is too little data to compute a z-score. | The system says "don't know yet" rather than inventing a number. |
| Daily identity | Mathematical check run every morning (e.g., real yield ≈ nominal − breakeven). | The last safety net before the brief is published. |

---

## 4. Documentation map

| Layer | Role (one word) | Contents | When to open |
|---|---|---|---|
| Data Specification | **WHAT** | Official data dictionary: 9 blocks, all series, primary/secondary sources, schedules, per-source traps, live verification | Want to know "where does this data come from and can it be trusted?" |
| Technical Architecture | **HOW** | Technical blueprint: build phases + quality gates, database schema, locked transform formulas, terminal inspection tool structure | Want to know "how is it calculated and how is accuracy enforced?" |
| foundations curriculum | **WHY** | Plain-English education, one guide per block + this overview 00 | Learning & challenging design decisions |
| Research & Methodology | **RESEARCH** | Research studies (e.g., inflation regimes, ESTRWatch) | Want to understand the research behind a decision |

Recommended reading order: this overview 00 → a sample **Daily Macro Overview** → the block guide matching your favorite instrument (start with Block B for gold) → methodology when you want deeper detail.

---

## 5. Map of the 9 blocks + how they connect

### 5.1 The nine blocks

| Block | Name | Core question | Sample brief output (Aug-2026 values) |
|---|---|---|---|
| A | Policy, Rates & Dollar | Which way are Fed/ECB/BoE leaning? Where is the dollar going? | "market pricing 2 cuts by Dec (68%)"; "10Y 4.67%, 2s10s +39bps, STEEPENING"; "dollar weakening 0.4%/20d → tailwind metals+BTC" |
| B | Real Yield | Is inflation-adjusted yield rising or falling? | "`DFII10` 2.34% FALLING (−15bps/20d) → tailwind gold" |
| C | Inflation (+ energy channel) | Which way is inflation heading? | "CPI 3m-ann 2.8% COOLING"; "WTI 83.9, OVX 46 → watch energy" |
| D | Growth (+ non-US) | Economy & labor market? (including China/EA/UK) | "GDPNow Q3 2.8% (from 2.6%)"; "claims 203K, MA down 3 weeks" |
| E | Liquidity & Fiscal | Is system money growing or shrinking? Fiscal pressure? | "Net liq $5.8T, +$45B/w → EXPANDING"; "xccy Dec26 −4.0bp → funding normal" |
| F | Stress, Vol & Sentiment | Is the market tight on cash or loose? Is volatility high? | "HY 263bps = 8th percentile"; "silver vol 46 vs gold 24 → size XAG ½ XAU" |
| G | Positioning (COT) | Who is already crowded in which position? | "Gold MM z+1.8 crowded long: don't chase" |
| H | Flows & Crypto-Native | Is real money flowing into or out of instruments? | "GLD +2.1t (confirmation)"; "BTC ETF +$240M"; "PBoC buying 7 consecutive months" |
| I | Calendar & Data Momentum | What events are coming? Has recent data been surprising? | "CPI Thu 19:30 WIB"; "US Surprise +8.2 → USD supportive" |

### 5.2 How the blocks connect

```text
                    ┌──────────────────────────────┐
                    │  REGIME SCORE  (−2 … +2)     │
                    │  = 0.20·A + 0.20·B + 0.15·C  │
                    │    + 0.15·D + 0.15·E + 0.15·F│
                    └──────────────┬───────────────┘
      A ── Policy/Rates/Dollar ┐   │
      B ── Real Yield ─────────┤   │         G ── Positioning ──┐
      C ── Inflation ──────────┼───┤                            ├──► PER-INSTRUMENT
      D ── Growth ─────────────┤   │         H ── Flows ────────┘    IMPLICATIONS (book)
      E ── Liquidity ──────────┤   │              (confirmation &
      F ── Stress/Vol ─────────┘   │               timing layer, outside score)
                                   ▼
              QUADRANT (D × C)  +  DOLLAR SMILE (A)
                                   │
      I ── Calendar/Surprise ── radar & surprise weighting (changes "how
                                confident" the day's read is, not the season)
```

Three distinct roles:

1. **Season-forming blocks (A–F)**: enter the regime score with the weights in §2.2. C and D also form the quadrant axes; A feeds the dollar smile.
2. **Confirmation & timing blocks (G, H)**: do not change the score, but change the implication. Real example from the brief: `XAUUSD` tailwind (from B and A) BUT COT gold z+1.8 crowded → conclusion "wait for pullback", not "chase". `GLD` flows +2.1t validate that gold's rally is backed by Western demand rather than just a short squeeze.
3. **Radar block (I)**: the calendar flags upcoming event risk (CPI day, FOMC), while the surprise index shows whether recent data flow supports or contradicts the seasonal reading.

Cross-block dependencies are explicit: net liquidity (E) is cross-checked against stablecoin supply (H); gold↔real yield divergence (B) is only treated as serious when central-bank buying (H) is active; funding stress (E) is read alongside market stress (F); dollar positioning (G, ICE `DXY` futures) complements the dollar reading (A).

### 5.3 Suggested learning order

| Priority | Block | Reason for your profile |
|---|---|---|
| 1 | B: Real Yield | #1 driver of `XAUUSD`; the concept most worth mastering until you can challenge it |
| 2 | A: Policy & Dollar | Fed = cross-instrument mover; dollar = cross-book driver |
| 3 | E: Liquidity | Primary driver of `BTC`; explains "why everything rises together" |
| 4 | F: Stress & Vol | Sizing language: when volatility dictates cutting position size in half |
| 5 | G + H | Swing entry confirmation & timing layer |
| 6 | C, D, I | Radar & context; important but mostly official scheduled releases (more stable) |

---

## 6. Upstream-to-downstream principle and `ΦARK WATCH explore` terminal inspection tool

### 6.1 The chain

Every number in the brief follows the same directional chain (from upstream/source to downstream/conclusion):

```text
original source (FRED/CME/...) → official data feed → historical observations (append-only, pure raw)
  → transform (z / percentile / momentum / block formula) → computed signals (state + input component breakdown)
  → composite (pillar → score / quadrant / smile) → brief line
```

Two rules keep this chain traceable from end to end:

- **Append-only raw**: raw numbers are never overwritten. Derived values can always be recomputed from raw.
- **input component breakdown references series identifier, not pasted values**: every signal records which series it was computed from: so the trail never breaks.

### 6.2 Exploration commands

```text
ΦARK WATCH explore blocks                      # list all 9 blocks + descriptions
ΦARK WATCH explore block E                     # all Block E series: current value, state, freshness, source
ΦARK WATCH explore series FRED:WALCL           # profile: definition, units, release schedule, primary/secondary,
                                             #   + history + revision vintages + cross-val status
ΦARK WATCH explore series SYN:NETLIQ --trace   # DOWNSTREAM-TO-UPSTREAM CHAIN: show inputs (WALCL, RRP, TGA),
                                             #   transform, input component breakdown, down to raw source freshness audit log
ΦARK WATCH explore signal REGIME_SCORE --trace # from raw across all pillars → z → state → weights → score
ΦARK WATCH export block F --csv                # raw data by category for your own analysis
```

What this means: you never have to take a +1.2 score on faith. You can run `--trace` and inspect all six pillars, each pillar's z-score, and the raw series. The brief also attaches series IDs to numbers so you can jump straight upstream.

### 6.3 Transform concepts, explained in plain English

This is the "kitchen" vocabulary where raw numbers are cooked:

- **z-score = "how unusual is today?"** Take the 5-year average as "normal", and the standard deviation (normal volatility size) as the "step unit". z = +2 means today is two steps higher than usual: a rare occurrence. The 5-year window adjusts by frequency (daily ≈ 1,260 trading days; weekly 260; monthly 60). If there is too little data (< 80% of the window), state = `INSUFFICIENT`: the system prefers saying "don't know yet" over inventing a number.
- **Percentile = "class rank".** "HY 263bps = 8th percentile" means junk credit spreads today are lower than 92% of their history: the market is very calm/complacent (which can actually mean vulnerable to a shock). Percentile and z complement each other: percentile does not assume a bell-shaped distribution.
- **Momentum = speed, not position.** A 10Y yield at 4.67% is a position; "−15bps over 20 days" (Aug-2026 example) is downward speed. For swing trading, speed often precedes a change in narrative.
- **Weighted average = final course grade.** Pillar weights (A heavier than C) are one kind; the surprise index is another: older surprises decay exponentially over 90 days, like yesterday's news fading over time.
- **State = word translation.** Example Block A rule: `FALLING`/`FLAT`/`RISING` with a ±10bps/20-day threshold; Block G: `|z|>1.5` = crowded. These thresholds are recorded parameters, not arbitrary taste: you can challenge them by inspecting the registry.

### 6.4 Two examples of the chain in action (Aug-2026 values)

- **`SYN:NETLIQ` (net liquidity)**: upstream = `WALCL` (Fed balance sheet, $6.73T), `RRPONTSYD` (reverse repo), TGA (Treasury account, e.g., 950,804 million USD = $950.8 billion on 2026-08-27). Formula = `WALCL − RRP − TGA` → $5.8T, +$45B/week → state `EXPANDING`. One brief line, three official sources, one subtraction: all traceable.
- **`REGIME_SCORE`**: upstream = dozens of A–F series → z per series → average per pillar → weights → +1.2 → label "EASING + LIQUIDITY EXPANDING". A full trace shows which pillars are pulling up and which are holding back.

---

## 7. Source tier hierarchy 0–4: and why primary/secondary rules exist

### 7.1 Five tiers

| Tier | Class | Example members | Characteristics |
|---|---|---|---|
| 0 | Official institutions | FRED, CFTC, Treasury, NY Fed, Cleveland Fed, Atlanta Fed, ECB, CBOE, SAFE, LBMA-CDN, Philly Fed, NBER | Producers of official numbers; free; slowest to change |
| 1 | Paid subscriptions | EODHD, FMP | Reliable, carry unique data (e.g., CMDI, copper), bound by quota/plan |
| 2 | Free market data | Yahoo, TwelveData | Practical for long price history; no official SLA |
| 3 | Secondary / Degradable | CME public settlements, QuikStrike views, TradingView calendar, Farside, CNN Fear & Greed | Data is often unique (e.g., silver/copper vol from CVOL); unofficial path: can break/change anytime |
| 4 | Synthetic / computed | `XAGGBP` = `XAGUSD` ÷ `GBPUSD`; xccy basis from 3 settlements; net liquidity | Not "fetched" but "calculated"; accurate as long as formula + inputs are accurate |

### 7.2 Why the hierarchy and primary/secondary rules exist

Three economic reasons:

1. **Tiered trust.** When two sources disagree, the system does not flip a coin: the latest view uses the value from the lowest (most official) healthy tier.
2. **Different fragility.** Gray sources must have backups because they can die suddenly. System rules require primary+secondary for (a) all gray sources, and (b) every series appearing as a brief headline row. Official institutions may be single-source as long as freshness checks are active: data past its release schedule without an update is marked stale, not used silently.
3. **No silent fallback.** If primary and secondary disagree beyond tolerance, BOTH are quarantined + a warning line appears in the brief. This is an expensive design (you lose that day's number) but an honest one: a wrong number displayed is more dangerous than a blank number flagged.

A concrete example of why tiers matter: non-gold metal implied volatility (silver 45.9, copper 26.8: Aug-2026 example) only exists in a Tier-3 source (CVOL, without history). Consequently it is guarded with an append-only data collector and explicit warnings: never hidden. The reverse example: Treasury yields come from FRED (Tier 0) with the official Treasury par curve as a daily identity check.

---

## 8. Daily system cycle (fetch schedule)

| Time (WIB) | Activity | Why that hour |
|---|---|---|
| 06:00 | Daily FRED + FMP/EODHD cross-check | US market data (closed earlier in WIB morning) is final; cross-val runs before brief generation |
| 06:30 | Union-4 calendar (FMP ∪ EODHD ∪ TV ∪ CME) + curated table merge + surprise + crypto-native flows | Calendar & crypto flows are 24h; once before the session is enough |
| 07:00 | Generate & send **Daily Macro Overview** | Arrives before the European/US sessions relevant to your swing trades |
| Daily (gray) | FedWatch-DIY snapshot, GLD/funding/OI/stablecoin, CME public feed (settlements, CVOL, VOI) | Gray sources have short retention (CME settlements only 5 business days) → MUST be fetched daily, >3-day gap = permanent loss; CVOL fetched WIB morning as fixing publishes ≤21:00 ET prior day |
| Saturday 03:00 | COT pull + weekend positioning brief | CFTC releases Friday 15:30 ET = Saturday 02:30 WIB during EDT (03:30 during EST) |
| Event-driven | H.4.1 release → refetch `WALCL`/`WRESBAL`; GDPNow event → refetch `GDPNOW` | Liquidity components & nowcast only matter after their source document publishes |

Two consequences to keep in mind:

- **Saturday rhythm is different**: positioning is always as of Tuesday (the COT reporting date), released Saturday. This is the nature of the data, not a system bug: and the reason official release timestamp exists (3-day anti-look-ahead guard).
- **Timezones**: stored in UTC, displayed in WIB, exchange schedules in ET. March–November (EDT) WIB–ET gap is 11 hours; November–March (EST) is 12 hours. Example: "CPI Thu 19:30 WIB" in August because 08:30 EDT + 11 hours = 19:30 WIB.

### 8.1 Rhythms longer than a day

| Period | Activity | Reason |
|---|---|---|
| Saturday morning | Weekend positioning brief (COT-specific) | CFTC release schedule |
| Weekly | ALFRED vintage job: refetch revision-prone series (`ICSA`, `CPIAUCSL`, `PAYEMS`, `GDPNOW`, `M2SL`, `WALCL`) → revisions appended as vintage rows | Historical point-in-time integrity |
| Monthly | PBoC gold data (SAFE XLSX); monthly LBMA silver vault | Respective publisher schedules |
| Quarterly | WGC central-bank gold (manual terminal inspection tool insert with review); recalibration: re-run source verification + fresh golden anchors | WGC bot-gated; quarterly calibration cadence |
| Every January | Check vendored FOMC schedule vs `federalreserve.gov` (vendored through 2028-01) | Operational schedule hygiene |

---

## 9. How to read the brief + common misreading traps

### 9.1 Anatomy of the brief

1. **REGIME + QUADRANT**: two lines summarizing the season (and score).
2. **Changed overnight**: deltas only; so your eyes go straight to what moved.
3. **Pillars**: states of the six score-forming pillars.
4. **Positioning (COT)**: confirmation/contraindication layer.
5. **Flows**: real money entering/exiting.
6. **Book implications**: per instrument, always with a "BUT" when conflicts exist.
7. **This week + Anomalies**: event radar and alarms.

### 9.2 Common traps (most frequent pitfalls)

- **Reading the score as an entry signal.** A +1.2 score supports a risk-on long bias; entry timing, stops, and sizing remain your own analysis. The brief often states the opposite on timing: "tailwind BUT crowded → wait for pullback".
- **Forgetting the weekly COT lag.** "Gold MM z+1.8" describes positioning as of the prior Tuesday, released Saturday. In fast-moving markets, positioning may have already shifted.
- **Confusing z vs percentile vs level.** A 10Y level of 4.67% says nothing without context; z says "2 steps from normal"; percentile says "95th out of 100". All three answer different questions.
- **Equating `VXN` level with the ratio.** NASDAQ volatility is structurally higher than S&P `VIX`: that is why the `VXN`/`VIX` RATIO vs its own history is used ("80th percentile → `US500` > `US100`"), not raw levels.
- **Assuming gold↔real yield divergence is permanent.** Gold rising despite rising real yields is a flag taken seriously only with structural confirmation (central banks actively buying in Block H): not a law of nature.
- **Misreading "calm".** HY 8th percentile or xccy ≤4bp is GOOD news for stability, but means the market is unconcerned: a condition vulnerable to shocks. Read "calm" as "no insurance is being bought", not "nothing can go wrong".
- **Ignoring quality flags.** Degradation mode, stale data, and cross-val quarantine are shown in the brief on purpose. A day when the brief is full of flags = a day to lower conviction (and often: reduce size).
- **Over-interpreting a single day.** States only flip at ±0.5; small daily changes are not supposed to change the label. When the label changes, *that* is news.

### 9.3 One morning reading the brief, step by step (Aug-2026 example)

1. REGIME line first: "EASING + LIQUIDITY EXPANDING (+1.2 → risk-on)": overall posture today: conducive to risk assets.
2. QUADRANT line: "growth STEADY × inflation COOLING": "disinflationary growth" season, friendly to metals & indices.
3. "Changed overnight": did anything MOVE? Example: `DFII10` −3bps, GDPNow up 2.6→2.8%, dollar −0.4%/20d. All three align with the season → conviction rises.
4. Pillars: look for any pillar DIVERGING from the season (example: `OVX` 46 elevated amid cooling inflation): that is the anomaly candidate repeated at the bottom.
5. Positioning & flows: check whether they confirm (`GLD` +2.1t) or contraindicate (gold z+1.8 crowded). Book implications already combine this for you, complete with "BUT".
6. This week: plan risk sizing ahead of major events (CPI Thu 19:30 WIB): even the right season can be shaken briefly by a release.

---

## 10. Specific linkages per instrument

Quick map of "which block moves what most": full details in each block's guide:

| Instrument | Most relevant blocks | Key notes |
|---|---|---|
| `XAUUSD` (gold) | **B** (#1 driver real yield), A (dollar), E (term premium/fiscal), G+H (crowding & CB/`GLD`) | Example: "`DFII10` 2.34% FALLING → tailwind"; divergence flag when CB buying active |
| `XAGUSD` (silver) | B, A, + **F** (CVOL `SIVL` 45.9 vs `GCVL` ~24 → size ½ XAU), H (LBMA vault) | Squeeze watch = positioning + vault stocks |
| `HG1` (copper futures) | **D non-US** (China PMI/`USDCNY`), H (COMEX stocks + curve), G (top-4 concentration) | "Caixin 49.8 → neutral"; track via `HG1` futures |
| `BTC` / `ETH` | **E** (net liquidity), H (ETF flows, funding, OI, stablecoin), F | "liquidity ↑ + flows ↑, funding healthy" = favorite combo; extreme funding = leverage alarm |
| `US100`/`500`/`30` | D (growth), F (`VIX`/`VXN` curve, HY, NFCI), A | `VXN`/`VIX` ratio 80th percentile → rotate `US500` > `US100` |
| `EURUSD` / `GBPUSD` / majors | **A** (US−EU/UK rate differential; ECB path via ESR; BoE), D non-US (EA/UK), G (TFF by currency) | ESR implied "ECB +45bp by Dec-26" (Aug-2026 example) = input for `XAUEUR` too |
| `DXY` | A first-class (`DTWEXBGS` + dollar smile), G (ICE `DXY` futures positioning) | `DXY` = cross-book driver, not just another symbol |
| `XAUEUR` / `XAGGBP` etc. | Combination: metal leg (B/A) + fiat leg (A/EU, D-EA); `XAGGBP` synthetic | Each leg's trail can be traced separately |

---

## 11. What can go wrong: degradation, data quality, limitations

### 11.1 Degradation modes by source

| If this source dies | System does | Effect on brief |
|---|---|---|
| CME public feed (FedWatch) | Falls back to Atlanta Fed MPT | Expectations line replaced by "3M range probability" (different semantics: labeled) |
| Fear & Greed (stealth) | Sentiment line omitted | CBOE put/call still shown |
| Farside (ETF flows) | BitMEX/CoinGlass mirror, or "flow: N/A" | Flow line omitted or switches source |
| TradingView | Calendar stays FMP ∪ EODHD + curated | Exact times for speeches may have fewer sources |

General principle: degradation is ALWAYS written in the brief. There is never "silent use of old data".

### 11.2 Data quality & structural limitations

- **Gray sources can break anytime** (backdoor, views, stealth). CME settlement retention is only 5 business days: a >3-day data collector gap = permanent data loss; that is an accepted operational risk.
- **CVOL without history**: non-gold metal vol z-scores/percentiles only become valid after ~1 year of self-accumulation; during the first year, only levels and cross-symbol comparisons are valid. Structural breaks (e.g., Mar-2026 tenor change) are recorded in the registry as a window reset.
- **Some series are too young for long backtests**: xccy basis & ESR began accumulating at build time; medium-term backtesting is limited (recorded as an official exception). Ten-year backtests otherwise use long surrogates (`ADS` 1960→, `CFNAI` 1967→, NBER).
- **Thin historical surprise pre-2018** → historical ESI is marked `low_conf`.
- **v1 formulas can change**: weights, state thresholds, and composite formulas are calibrated parameters: recomputed from raw when changed (derived-recomputable principle), with recalibration scheduled quarterly.
- **Market expectations ≠ future forecasts.** Numbers like "market pricing 2 cuts by Dec (68%)" are the CONSENSUS already priced in (implied from futures), not a prediction of what the Fed will decide. Their use: measuring surprise: if the Fed differs from that 68%, markets jolt. Do not read implied odds as "guaranteed forecasts".
- **Data revisions change history.** Many official series get revised (that is why the vintage mechanism exists). A past "live" reading can differ from today's "final" reading: an honest backtest uses the version known at that time (official release timestamp), so backtest results will never match your memory of reading the brief identically.
- **The system reads, it does not predict**: the regime score describes the current season with all its data limitations. It does not see black swans, does not know geopolitics not yet in the data, and does not replace risk management.

### 11.3 Safeguards that DO exist (for perspective)

To balance that out: every number passes data-truth verification gates (golden anchors: locked expected values such as `DGS10` = 4.67 on 2026-08-27; `ICSA` = 203,000; TGA = 950,804 million USD; `GCVL` = 23.9999), sanity ranges, depth checks, and quarantined cross-validation; daily identities run before the brief (e.g., real yield ≈ nominal − breakeven); revision detection via vintages; and response-structure drift alarms. That is why you can challenge any number via the ΦARK WATCH L1→L4 provenance inspector.

---

*Next: `./Block A guide etc.: one guide per block, same structure (why it exists → glossary → data map → upstream-to-downstream logic → how to read the brief → instrument linkages → failure modes).*
