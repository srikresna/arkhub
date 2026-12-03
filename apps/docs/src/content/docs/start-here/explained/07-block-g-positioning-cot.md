---
title: "Block G: Positioning (COT): Educational Guide"
description: "Zero-to-one macro education guide (07-block-g-positioning-cot) explaining indicator structure and ΦARK WATCH models."
sidebar:
  order: 8
---

:::note[Curriculum Note]
This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 14-Asset IMPACT Matrix, and Layers 1B & 2B), see the Active Models & Formulas section.
:::

> Part of the macro foundations curriculum series. Written for non-finance learners who want a thorough understanding
> deep enough to challenge design decisions. Technical references: methodology specification §7 (Block G) + §18.1 (daily VOI),
> §18.3 (Disagg dataset); methodology specification §2 (`cot_raw`/`cot_snapshots`/`voi_daily` schema) + §3 (Block G pipeline).
> All contract codes and data feed behaviors below = live-test results from 2026-08-29/30, not theory.

---

## 1. Why This Block Exists

All blocks A–F answer one question: **"what does the world look like right now?"** (rates, real yields,
inflation, growth, liquidity, stress). Block G answers a different and equally important question
for a swing trader:

> **"Who is already in this market, and how crowded is the elevator?"**

### The Elevator Analogy

Price is like an elevator. Blocks A–F tell you the direction of gravity (fundamentals). But there is one thing
fundamentals cannot tell you: **how many people are already inside the elevator**.

- If the elevator is packed with passengers all wanting to go up (*crowded long*), the moment one person
  yells "fire!": everyone hits the down button at once and the elevator drops faster than
  gravity alone. This is called *long liquidation* / flushing.
- Conversely, if the elevator is full of people betting on going down (*crowded short*) and price ticks up
  slightly, they panic and jump aboard: the elevator shoots sharply upward (*short squeeze*).

Block G does not predict the direction of gravity. Block G measures **crowding**: and crowding determines
how rough the ride is, not where it ends up.

### Why Can This Be Measured?

Because in US futures markets, **large traders are legally required to report their positions to the regulator** every week.
The CFTC (Commodity Futures Trading Commission: "the US futures market police") collects those reports and
publishes them in aggregate form (not by name). This report is called **COT: Commitments of
Traders**. Think of it like this: you aren't allowed to see people's bank balances, but every Friday the government publishes an
"aerial photo of the parking lot": you see the lot is full of motorcycles (lots of long speculators), without needing to know who owns them.

### Block G's Place in the Architecture (This Is a Design Choice: Feel Free to Challenge It)

Notice the regime score weights in §11: A.20, B.20, C.15, D.15, E.15, F.15: totaling 1.00.
**Block G is not a regime score pillar.** This is intentional: positioning is a *market condition*, not
a *fundamental*. It does not change the direction of the regime bias; it changes **how you execute that bias**:
"tailwind BUT crowded → don't chase, wait for a pullback" (exact brief example in §14). Block G enters the
system as (1) a per-instrument execution filter, (2) an anomaly/alert source (§11.5: "COT crowded"),
(3) a squeeze tell. If you object and think positioning should be promoted to a pillar: that is a valid calibration
debate, but the argument must answer: why should "crowding" alter the *direction* of the regime, rather than just
its *execution*?

---

## 2. Glossary of Block Terms

| Term | Plain-English Meaning | Why It Matters to You |
|---|---|---|
| **Futures** | A contract promising to buy/sell an asset on a specific future date, with a **small security deposit** (margin, e.g. 5–10% of contract value). Originally for farmers & grain buyers to lock in harvest prices; later traders joined the same contracts without wanting the physical goods: just sell the contract back before expiry | All Block G data is futures data; "underneath" the spot XAUUSD you trade sits a much larger, regulated GC futures market |
| **Long / short** | Long = position that profits if price rises. Short = profits if price falls (borrow first, sell now, buy back later) | COT reports the number of long & short contracts per trader group |
| **Open interest (OI)** | Number of contracts **still open / unclosed**. Every contract needs one buyer AND one seller. Rising OI = new players entering; falling OI = long-short pairs closing out and exiting the market | This is "the number of passengers in the elevator," distinct from volume |
| **Volume** | How many contracts changed hands that day | Volume = traffic; OI = population. Daily VOI gives both |
| **Net position** | Long − short. +50,000 means that group is net long 50 thousand contracts | This is the main number z-scored. TRAP: never read the "long" column alone without subtracting "short" |
| **Margin / margin call** | Security deposit; if losses erode the deposit, the broker forces top-ups or forced position closure | Squeeze fuel: large players hit by margin calls are forced to close positions simultaneously |
| **COT (Commitments of Traders)** | Weekly CFTC report: who (which group) holds how much | Core of Block G |
| **Legacy report** | Old COT format: Noncommercial (speculators) / Commercial (real users) / Nonreportable (small) | We use it sparingly (e.g., copper legacy `085691`); FMP only has this format → rejected as primary (§16) |
| **Disaggregated (Disagg)** | More granular COT format for commodities: Producer/Merchant/Processor/User (real users), Swap Dealers, **Managed Money**, Other Reportables. Socrata dataset `72hh-3qpy` (194 columns) | Our primary format for metals (gold/silver/copper/platinum) |
| **TFF (Traders in Financial Futures)** | COT format for financial instruments: Dealer/Intermediary, **Asset Manager/Institutional**, **Leveraged Funds**, Other Reportables | Our primary format for FX, indices, BTC, ETH |
| **Managed Money (MM)** | (In Disagg) funds actively managing client money: practically hedge funds & CTAs running trend/momentum strategies. "Fast money" in commodities | The group we z-score for metals: they are the "crowd" driving XAU/XAG/XCU/XPT trends |
| **Leveraged Funds (Lev)** | (In TFF) funds using high leverage: macro/trend hedge funds. Similar in spirit to MM, but a TFF category with a different definition | "Fast money" leg for FX/indices/crypto. DO NOT merge into a single z with MM: different classification |
| **Asset Manager/Institutional (AM)** | (In TFF) real asset managers: pension funds, insurers, mutual funds: "real money," slow, long-term oriented, tend to buy when cheap | "Real money" leg. AM vs. Lev divergence in Euro FX = signal that "fast money vs. real money disagree" |
| **Commercial** | Players using futures for real business (miners hedging production, factories buying inputs) | Context: they are the "stabilizing" side of the market, not our z target |
| **z-score** | Distance of a number from its historical mean, measured in standard deviation units. z +1.8 = "1.8 steps more long than normal" | Standard way to express "crowded." Transform details in §4 |
| **Crowded** | A group's net position is at a historical extreme (\|z\| > 1.5 per this block's rule) | Not an automatic reversal signal: see §5 trap #1 |
| **Squeeze** | Explosive price move because extreme players are forced out simultaneously (short squeeze on upside; long flush on downside) | What we want to smell early via top-4 concentration + VOI + Block H |
| **Top-4 concentration** | What percent of reportable OI is held by just the 4 largest traders (`conc_gross_le_4_tdr_*` columns in Disagg) | If a handful of hands hold most of the position → one decision by them moves the market = squeeze tell |
| **VOI** | Daily Volume & Open Interest per CME product (`VoiTotals/V2` data feed, §18.1) | Daily "pulse": bridges the gap between COT Fridays |
| **Preliminary vs. Final** | Day-T VOI publishes *Preliminary*, replaced by *Final* on T+1 | Reading rule: always prefer *Final* per (date, product): never compare yesterday's Preliminary with today's Final |
| **Release lag** | COT snapshots positions as of **Tuesday**, but is only released **Friday 15:30 ET** (= Saturday 02:30 WIB during EDT) | Data is 3 days old when you read it: huge implication, see §5 |
| **CTA** | Commodity Trading Advisor: fund managers running client money with systematic trend/momentum strategies in futures | Primary component of "Managed Money": their synchronized trend signals make metals trends move: and reverse: violently |
| **COMEX / NYMEX** | Two contract exchanges within the CME group: COMEX (metals: gold/silver/copper) and NYMEX (energy + platinum) | Determines the right COT contract code: GC/SI/HG on COMEX, while platinum is actually on NYMEX (`076651`) |
| **OTC** | Over-the-counter: direct transactions between parties outside an organized exchange (no central clearing house) | The London spot market for gold is OTC: much larger than futures but invisible in COT (§7.3) |

---

## 3. Data Map: What, Who, When, Why

### 3.1 Who Publishes & Schedule

- **Publisher**: CFTC (US futures regulator): **Tier 0 official institution** in our taxonomy. Accessed
  via CFTC's Socrata data portal (public report dataset, not scraping). Because it is official,
  single-source is permitted provided freshness-check is active (§0.1–0.2).
- **Cycle**: positions are snapshotted as of **Tuesday** (end of day), released **Friday 15:30 ET**. During EDT (Mar–Nov)
  = **Saturday 02:30 WIB**; during EST = Saturday 03:30 WIB.
- **Our operations**: fetch **Saturday 03:00 WIB** + publish *weekend positioning brief* (§13).
  Saturday morning markets are closed: you get quiet reading time before Monday's open.
- **Secondary**: EODHD "CFTC … net positions" event (released Friday 19:30 WIB): used for
  *direction verification*, not full figures (gate F2: "direction matches EODHD CFTC-events"). Schedule anomaly
  note: Friday 19:30 WIB is ±7 hours BEFORE the official CFTC release (Saturday 02:30 WIB): EODHD's figure
  is likely an earlier reconstruction/estimate; one reason it is only used for
  direction verification, not as a numerical source.
- **Rejected alternative**: FMP COT: legacy format only, lacks Disagg/TFF which are the exact
  formats we use → rated Tier 3 (§16), unused.

### 3.2 Three Report Types: and Why We Use Two of Them

| Report | What It Was Built For | Groups Reported | We Use It For |
|---|---|---|---|
| **Legacy** | Classic format (Noncomm/Comm/Nonreportable) | Speculators vs. real users, coarse | Copper legacy only (`085691`); FMP only has this → rejected |
| **Disaggregated (Disagg)** | Breaks commodities down more cleanly: who are real users, swap dealers, active funds | Prod/Merch/Processor/User · Swap Dealers · **Managed Money** · Other Reportables | **All metals** (GC/SI/HG/PL): MM net → z |
| **TFF (Financial Futures)** | Distinguishes real money vs. leveraged money in financial instruments | Dealer · **Asset Manager/Institutional** · **Leveraged Funds** · Other | **FX, DXY, indices, BTC, ETH** |

Selection logic: for commodities, the most informative lens is *Managed Money*: the crowd
driving metals trends. For financial instruments, what's informative is the tension between
*Leveraged Funds* (fast, high leverage) and *Asset Manager* (real, slow): two types of players with
different playbooks. One structural exception: **platinum is not available in TFF** (verified;
older spec mistakenly wrote legacy-only: v1.3 bugfix): so don't look for platinum TFF; Disagg is what exists.

Socrata datasets used: Disagg = `72hh-3qpy` (194 columns; bonus `pct_of_oi`, `change_in_*`,
**`conc_gross_le_4_tdr_*`** = gross concentration of ≤4 largest traders: material for HG/GC squeeze flag);
combined futures+options = `kh3c-gbw2` / `yw9f-hn96` for GC/SI.

### 3.3 Contract List (All Codes Live-Verified 2026-08-29)

| Your Instrument | COT Contract | Code | Report | Brief Output |
|---|---|---|---|---|
| XAUUSD | Gold COMEX | `088691` | Disagg MM net → z-3y | "z+1.8 crowded long: don't chase" *(Aug 2026 sample value)* |
| XAGUSD | Silver COMEX | `084691` | Disagg MM | same |
| XCUUSD | Copper COMEX | `085692` ⚠️ Disagg; `085691` legacy only | Disagg MM | z + top-4 conc flag |
| XPTUSD | Platinum NYMEX | `076651` | Disagg MM (no TFF) | z |
| BTC | BTC CME | `133741` | TFF | z |
| ETH | Ether cash-settled | `146021` (micro `146022`) | TFF | z |
| EURUSD | Euro FX | `099741` | TFF **Lev vs. AM** | fast vs. real money divergence |
| USDJPY / majors | Japanese Yen | `097741` | TFF | for majors |
| GBPUSD / XAGGBP GBP leg | British Pound | `096742` | TFF | GBP leg |
| AUDUSD | Australian Dollar | `232741` | TFF | Asia risk proxy |
| DXY | **ICE DXY futures** | `098662` | TFF | positioning of the dollar itself |
| US500 | S&P 500 consolidated | `13874+` | TFF | index |
| US100 | Nasdaq 100 E-mini | `209742` (official "NASDAQ MINI"); consolidated `20974+` (URL-encode `%2B`); micro `209747`; full `209741` **DEAD 2015: do not use** | TFF | index |
| US30 | — (not in our COT list) | — | — | VOI only (YM verified in VOI) |

Two v1.3 bugfix scars worth remembering: (1) copper `085691` in Disagg returns **0 rows**:
the correct Disagg code is `085692`; (2) platinum **is available** in Disagg (previously misstated as legacy-only).
Hence the bootstrap pipeline (model specification §3-G) performs **by-name verification** of all contract codes
once against the `market_and_exchange_names` column, then caches the result: "088691" must
truly be the GOLD COMEX row, not merely a numeric match.

### 3.4 Daily CME VOI: The Pulse Between Fridays

COT is weekly only. To know what happened *today*, we use **daily VOI** from the CME backdoor
(§18.1; **Tier 3 gray**: undocumented unofficial source, so it must be degradable):

```
GET  /CmeWS/mvc/VoiTotals/V2/TradeDates
POST /CmeWS/mvc/VoiTotals/V2/AssetClass/{code}   body: {tradeDate, excludeExchanges:[]}
     code: 2=Agriculture, 3=FX, 4=Equity, 6=IR, 7=Energy, 8=Metals
```

Provides **volume, OI, and `oiDiff`** (signed OI change) per product per day: GC/SI/PL/HG/BTC/
ES/NQ/YM/6E/6B/ZQ/SR1/SR3 all verified working. Technical traits that dictate usage:

- Day-T publishes **Preliminary**, replaced by **Final** on T+1 → reading rule: prefer *Final* per (date,
  product); never compare yesterday's Preliminary with today's Final.
- Numbers are sent as **comma-formatted strings**: must be parsed, not cast directly.
- XLS `V2/Download?tradeDate=` available anonymously (backup).
- Because this is the CME backdoor family: gray nature (short data feed retention, gate F2 requires
  snapshots have no gaps >3 business days), and an OI fallback is naturally available from the CME
  **settlements** data feed (§17: the only other path returning openInterest).

How to read the numbers (normal vs. extreme): gold OI usually moves slowly (small daily percentage);
what we look for isn't the level but the **combination pattern of price × oiDiff direction**: interpretation matrix in §4.4.

---

## 4. Upstream-to-Downstream Logic: From Raw Report to Brief Line

Reading direction: **raw legs → net → z-score → state → brief line / alert**. Transform concepts explained
first, then the engine.

### 4.1 Concept: "Net": Combining Long and Short

The raw report (`cot_raw`) stores separate *legs* per category: `long`, `short`, `spread`, plus
`open_interest_all`, `pct_of_oi`, `conc_top4_long`, `conc_top4_short`. Net for category c =
`long − short` (spread positions do not enter directional net). Why store raw separately instead of just net?
Principle §0.4: **raw + derived separate**: derived must always be recomputable from raw, and
one day you might want to swap the definition (e.g., net-long-ratio instead of net) without
losing history.

### 4.2 Concept: Z-Score for Beginners

z-score answers: "is this number weird compared to its own habits?" Formula: `(x − mean) / σ`
where σ (standard deviation) = how wide its normal spread is.

- Imagine today's temperature is 33°C. In Jakarta that's normal (z ≈ 0); in Bandung that's extreme heat (z ≈ +2)
same number, different meaning, because "normal" differs. z-score normalizes that.
- z = 0 → exact historical average. z = +1.8 → 1.8 times "normal width" above average.
- **Block G special window: 3 years** (±150 weeks of COT data), differing from the general 5-year spec of blocks
  A–F. Practical reason: trader composition and positioning regimes evolve; 3 years is enough to hold
  a full cycle without being polluted by a bygone era. Min-obs 150 weeks: if data is less
  than that, state = INSUFFICIENT, never guesswork.
- **Population** σ is used (consistent with the general specification).
- z's cousin: **percentile** (`z_pct` in `cot_snapshots`) = "out of all historical weeks, this week
  is more long than what percent?" 95th percentile ≈ high z, but more resilient to outliers.

### 4.3 Concept: Why "Crowded" Is Read Contrarian: and Why ONLY at Extremes

The economic mechanism, not superstition:

1. **Fuel exhausted.** Rising prices need continuous *new* buyers. If MM is already super-long
   (z +1.8), it means most fast-money funds that *wanted* to buy *already* bought. Remaining buyers are thin → each
   further gain gets harder. (Full elevator.)
2. **Narrow exit door.** Those positions can only be closed one way: by selling. If all
   long holders sell at once (triggered by bad data / margin call), the drop is sharp and fast:
   this is *long liquidation*.
3. **The flip side: short squeeze.** A crowd of shorts hit by rising prices is forced to buy back
   (automatic stop-losses) → rally turns explosive to the upside.

HOWEVER: and this is key: **crowded is not a sell signal**. Trends can persist for weeks or even
months in crowded territory; big funds accumulate precisely during long trends. Thus Block G's state rule
only fires at **extremes** (|z| > 1.5), and the phrasing is an execution warning
("don't chase"), not a reversal call ("sell"). High z raises *amplitude risk*, not
predicting the *timing* of a reversal.

### 4.4 Full Pipeline (model specification §3-G)

```
raw legs (Socrata, as of Tuesday)
  → net per category (mm/lev/am)                       [cot_raw → cot_snapshots]
  → z-3y = (net − mean_3y) / σ_3y,  population σ, min-obs 150 weeks
  → state: |z| > 1.5 → CROWDED-LONG / CROWDED-SHORT; else NEUTRAL
  → ΔWoW (weekly net change: accumulation direction)
  → conc_top4 squeeze flag (focus HG/GC: COMEX metals where field is populated)
  → daily VOI companion (volume/OI/oiDiff; prefer Final)
  → §11.5 anomaly ("COT crowded") + per-instrument implication line in brief
```

VOI is read with the price × OI direction matrix (general reading framework, not spec numbers):

| Price | OI (oiDiff) | General Meaning | Swing Stance |
|---|---|---|---|
| up | up | new longs entering: rally has fuel | healthy trend, follow |
| up | down | *short covering*: rising because shorts are fleeing, not new buyers | fragile rally, don't chase |
| down | up | new shorts pressing: active distribution | avoid catching a falling knife |
| down | down | *long liquidation*: old holders surrendering | flushing, wait for exhaustion |

Combine with COT: COT says "the crowd is already extreme" (weekly photo), VOI says "today
fuel is entering or leaving" (daily pulse). Synergy example: gold COT MM z+1.8 + several consecutive days of VOI
showing price up while oiDiff is negative = covering-driven rally → even stronger reason to wait for a
pullback, not chase.

### 4.5 Top-4 Concentration: Squeeze Tell

The `conc_gross_le_4_tdr_long/short` column (Disagg) answers: "out of all reportable OI, what percentage
is held by just the 4 largest traders?" Analogy: at a small poker table, if 4 players hold most of the
chips, one player going *all-in* changes the game for everyone. A market with high concentration
means price can move not because world conditions changed, but because **one big hand
made a decision** (or got margin-called): that's a different "squeeze tell" from crowded z: z
shows *how large* the crowd is, concentration shows *how concentrated*: two different things
(can be many but dispersed, or a handful of giants). The spec restricts this flag to
HG/GC: for non-metal contracts this column is structurally empty (F0 null policy: structural-OK).

### 4.6 Contribution to the System

Block G **adds zero points to the regime score** (see §1). It contributes: (a) per-instrument implication
filter phrasing ("tailwind BUT crowded"), (b) anomaly/alert list, (c) squeeze tell (with physical Block H:
copper stocks drain, LBMA vault). If one day F4 backtest results show COT z
significantly improves hit-rate, that is the official path to revising this decision: with evidence, not taste.

---

## 5. How to Read Block G Lines in the Brief + Misreading Traps

### 5.1 Reading Example (from §14 Sample Brief, Aug 2026)

```text
Positioning (COT, released 02:30 earlier):
• Gold MM z+1.8 → crowded long: don't chase
• Dollar: ICE DXY futures net short thinning
```

How to read: "z+1.8" = gold Managed Money net is now 1.8 standard deviations above its 3-year
mean → extreme long crowd. The sentence is an *execution* warning: XAU bias may well be tailwind
(Blocks A–F), but buying in this condition = paying an expensive ticket with flush risk. "DXY net short
thinning" = crowded dollar-bears are starting to unwind → dollar support could return → counter-headwind
for metals. Also note: z and ΔWoW are updated **once a week** (Saturday): don't be surprised if the number
showing up Monday morning is still from Tuesday's snapshot.

### 5.2 Ten Misreading Traps (Ranked by Frequency)

1. **"Crowded = guaranteed reversal."** False. High z raises amplitude risk; trends can continue.
   Proper reaction: don't chase / shrink sizing / prepare a plan if a flush hits: not
   immediately shorting against the trend.
2. **Forgetting data age.** Tuesday snapshot, read Saturday. Wednesday–Friday events (CPI, FOMC, speeches) may have
   completely shifted positioning. For daily-weekly swings it's still very useful; for Monday intraday,
   VOI is what's relevant.
3. **Reading "long" without "short."** Always net. Large longs + even larger shorts = crowded short.
4. **Mixing categories across reports.** MM (Disagg) ≠ Leveraged Funds (TFF) ≠ Noncommercial
   (legacy): similar in spirit, different official definitions. Each z is computed against its
   own history; never put them on one line.
5. **Wrong contract code.** Copper Disagg = `085692` (`085691` in Disagg = 0 rows); full-size NQ
   `209741` died in 2015 (use `209742` / `20974+`); `+` suffix must be URL-encoded `%2B`.
6. **Looking for platinum TFF.** Doesn't exist: platinum is Disagg only (v1.3 bugfix).
7. **Comparing Preliminary vs. Final VOI.** Day-T Preliminary is replaced by T+1 Final; always
   match versions before computing Δ.
8. **Comma-formatted VOI strings** used raw → wrong parsing (e.g. "1,234" read as 1.234):
   parsers must handle this format; this is why columns are checked fixture-first.
9. **Mixing up z windows.** Block G uses 3y; other blocks use 5y. If you recompute manually with a
   different window, numbers won't match: that's not a bug, that's the spec.
10. **Forgetting this is futures only.** The spot XAUUSD you trade ≠ the entire gold world (see §7).

---

## 6. Specific Relevance per Instrument

| Instrument | Positioning Link | Practical Notes |
|---|---|---|
| **XAUUSD** | GC MM z-3y + GC top-4 conc | Primary instrument; "z+1.8 crowded long: don't chase" *(Aug 2026 sample value)* is standard brief phrasing. Cross-check Western demand: GLD flows (Block H): crowded while GLD keeps absorbing = structural bid, different story from crowded without flow |
| **XAGUSD** | SI MM z + top-4 conc | Silver market is smaller → positioning reaches extremes easier & squeezes are rougher. Pair with LBMA vault (Block H) and SIVL vs. GCVL (Block F): crowded long + draining vault + relatively high silver vol = complex squeeze profile |
| **XPTUSD** | PL Disagg MM (no TFF) | Thin platinum liquidity → z easily looks statistically "extreme" even on modest capital moves: read sparingly, prioritize ΔWoW direction |
| **XCUUSD** | HG `085692` Disagg MM + **top-4 conc = COMEX squeeze tell** | Combine with physical copper (Block H: stocks drain + backwardation). Copper is a classic squeeze contract: high concentration + falling stocks = conditions that produce vertical moves |
| **BTC / ETH** | BTC `133741` TFF, ETH `146021` TFF | Crypto COT = CME institutional side only. For daily crypto pulse, Bybit funding & OI (Block H) are far livelier: read crypto COT as the institutional layer, not the perp crowd |
| **US100 / US500** | NQ `209742`/`20974+`, SPX `13874+` (TFF) | US30 has no COT row in our setup: VOI only (YM). Contrast with VXN/VIX ratio (Block F) for 500 vs. 100 preference |
| **EURUSD** | 6E `099741` **Lev vs. AM** | Unique signal of this block: divergence. Lev short while AM long = fast money bearish, real money riding along: resolution usually tells who gets caught when price moves. Link ECB expectations (Block A) for the EUR leg |
| **GBPUSD, AUDUSD, USDJPY** | `096742`, `232741`, `097741` (TFF) | AUD = Asia risk proxy: AUD positioning gets crowded during risk-on/off; pairs well with China PMI (Block D) |
| **DXY** | ICE DXY futures `098662` TFF | The only way to see "positioning of the dollar itself": cross-check dollar smile (Block A). DXY net short thinning as dollar starts rising = early rotation confirmation |
| **XAUEUR / XAGGBP / crosses** | No direct COT | Read both legs: XAU positioning + 6E (EUR leg) / 6B (GBP leg). Cross is "clean" when both legs align; leg divergence = its own source of movement |

---

## 7. What Can Go Wrong: Degradation, Data Quality, Limitations

### 7.1 Degradation Modes

| Failure | System Reaction | What Is Lost |
|---|---|---|
| CFTC Socrata down | Secondary EODHD "CFTC net positions" events (Friday 19:30 WIB): used for **direction** of move, not z basis | z-score & top-4 conc (need full legs); brief shows direction with source label |
| VOI backdoor down | OI fallback from CME settlements (also returns openInterest, §17) | Per-product `oiDiff` as clean as VOI; daily pulse becomes coarser |
| Both down | Weekly COT stays alive (separate official source) | Only daily resolution lost: block doesn't go completely dark |
| Delayed release (US holiday / shutdown) | §0.2 freshness stamp: past schedule without update → marked stale, not used silently | Saturday without positioning brief; last week's z stays displayed with clear age |

### 7.2 Data Quality & Technical Traps

- **3-day structural age** (Tuesday→Friday): not a bug, a product property; official release timestamp column in
  `cot_raw` protects backtests from 3-day look-ahead (using Tuesday data as if known on Tuesday).
- **VOI = Tier 3 gray**: data feed not guaranteed stable, short retention → data collector must not have
  gaps >3 business days or data is lost; Preliminary→Final is a normal revision, not an anomaly.
- **Trader reclassification by CFTC** happens occasionally → z can "jump" without real market
  movement. Remedy: read alongside ΔWoW and VOI; a jump without VOI confirmation = suspect reclassification.
- **Platinum & thin markets**: extreme figures in small markets more often reflect few
  players than a huge crowd.
- **ETH `146021` vs. micro `146022`** are different contracts: do not aggregate carelessly.

### 7.3 Fundamental Limitations (Why This Block Is a Complement, Not a Replacement)

1. **COT only sees futures reported to the CFTC.** The gold world also lives in the London spot market
   (OTC), ETFs, and central bank buying (Block H: PBoC, WGC). Futures MM crowding ≠ the entire market.
2. **Reporting thresholds.** Only traders above a certain size are reported per category;
   the rest become "Other/Nonreportable": small players are individually invisible.
3. **Aggregates, not intent.** We know how much, not why: hedging vs. speculation can look
   identical in net numbers. (Disagg mitigates this by separating real users: the reason we
   chose it for metals.)
4. **One snapshot per week.** Thursday's moves after Tuesday's snapshot won't show up until next
   Friday; VOI patches this, but without category breakdowns.
5. **Not a timing predictor.** All signals in this block speak to amplitude risk and market
   structure: *when* a flush happens cannot be known from here. That is the job of the calendar (I) and
   vol (F) blocks as triggers.

---

*Related: macro foundations curriculum Block F (vol: risk sizing), Block H (flows: physical demand accompanying positioning), Block A (dollar smile: DXY leg). Full technical chain: methodology specification §7 & §18.1, methodology specification §2–§3.*
