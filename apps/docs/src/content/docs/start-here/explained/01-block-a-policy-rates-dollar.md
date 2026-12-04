---
title: "Block A: Policy, Rates & Dollar (Educational Guide)"
description: "Block A foundations guide covering central bank policy rates, yield curve slope, r*, and US dollar transmission."
sidebar:
  order: 2
---

:::note[Curriculum Note]
This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 14-Asset IMPACT Matrix, and Layers 1B & 2B), see the Swing Models & Active Formulas section.
:::

> Part of the foundations curriculum series.
> Written for the system owner: a retail swing trader, NOT a finance specialist. Every term is explained from scratch.
> Example numbers marked **(Aug-2026 example)** are taken from live research snapshots; the rest are mechanical illustrations and labeled as such.

---

## 1. Why this block exists

Imagine the entire global financial market is one big city, and **the Fed's interest rate (fed funds rate) is its main AC thermostat**. When the AC is set cold (high rates), borrowing money becomes expensive for everyone: credit slows, businesses think twice about expanding, and investors are happy parking cash in safe deposits or bonds. When the AC is turned warmer (falling rates), money is cheap, people take risks, and capital flows into "bold" assets: gold, growth stocks, crypto. One lever in Washington is moved 8 times a year by 12 people (the FOMC), and its vibrations are felt across EVERY instrument you trade: `XAUUSD`, `XAGUSD`, `HG1`, `BTC`, `ETH`, `US100`/`500`/`30`, `EURUSD`/`GBPUSD`, `DXY`.

A sharper analogy: **fed funds is the "overnight rental price of money"**. Banks short on cash overnight borrow from banks with excess cash. That rental price is what the Fed controls. At the most basic level, every asset's price is "the value of future cash flows discounted to today": and the discount tool is interest rates. Rates up → future value shrinks today; rates down → future value expands. That is why this block is the first one read in the brief, and carries the largest weight in the regime score (0.20, tied with Block B: see §4).

But there are three layers of information in this block, and telling them apart is key:

1. **Current rates** (already decided): history.
2. **Future rate expectations** (what the market has "priced in"): this is what moves prices TODAY. Markets move not on the decision itself, but on the gap between the decision and expectations.
3. **The dollar**: the transmission channel. Rates are just a number; the dollar is the price of that money against the world. Gold and the dollar almost always move inversely (gold is priced in dollars).

Block A also covers neighbors: the ECB (eurozone) and BoE (UK) central banks, because you trade crosses like `XAUEUR`, `XAGGBP`, `EURUSD`, `GBPUSD`: where what matters is not US rates alone, but the **rate differential between the US and Europe/UK**.

---

## 2. Block A glossary

| Term | Plain-English meaning | Why it matters for you |
|---|---|---|
| **Fed / The Federal Reserve** | The US central bank. Setter of the "price of US money". | The only institution that can shift all your instruments at once. |
| **FOMC** | The 12-person committee that meets ~8×/year to set rates. Decision at 14:00 ET (01:00 WIB next day during EDT), presser at 14:30 ET. | Exact hours matter for swings: vol spikes on FOMC night, and the day before markets "wait". |
| **Fed funds rate (target range)** | Target range for the "overnight rental price of money": the Fed sets e.g. 4.00–4.25% as guardrails, not a single number. | Benchmark for all dollar interest rates; these guardrails are raised/lowered in 25bp steps. |
| **Fed funds effective (`DFF`)** | The actual rate occurring in the market each day (average of real transactions): must fall inside the guardrails. | "Ground truth"; if it hugs the edge of the range = stress signal (linked to Block E). |
| **bp / bps** | Basis point = 0.01%. 25bp = 0.25%. Standard unit for talking about interest rates. | All state thresholds in Block A use bps (e.g., ±10bps/20d). |
| **IORB** | Interest the Fed pays on bank reserves held at the Fed ("Interest on Reserve Balances"): the system's floor. | First leg of the `SOFR−IORB` funding spread (Block E). Stored here in Block A. |
| **SOFR** | "Secured Overnight Financing Rate": overnight collateralized (repo) borrowing rate. Modern market reference rate, replacing LIBOR. | Barometer of daily funding costs; a spike = liquidity alarm (see Block E). |
| **Treasury / yield** | US government bonds. **Yield** = annual return: what percent per year you earn. **Price and yield move inversely**: price down = yield up. | The 10Y yield is the "long-term interest rate" truly set by the market, not the Fed. |
| **Tenor** | Loan maturity length: 3 months (3M), 2 years (2Y), 10Y, 30Y. | Building blocks of the curve. |
| **Yield curve** | Collection of yields across all maturities, drawn as a line from short to long. Normally slopes upward. | The market's "map of the price of time" (see parking analogy in §3). |
| **Slope / 2s10s** | 10Y − 2Y yield spread, in bps. Positive = upward-sloping (normal). Negative = **inverted** (the gap people worry about). | Brief example: "2s10s +39bps, STEEPENING" **(Aug-2026 example)**. |
| **3M10Y (`T10Y3M`)** | 10Y − 3M spread. Classic recession proxy: prolonged inversion precedes recessions. | Recession model input (Block D). |
| **ZQ (30-Day Fed Funds futures)** | Futures contract priced at `100 − monthly average rate`. Short-term trading: a price of 96.75 "means" a 3.25% rate. | Raw material for FedWatch-DIY: #1 window into market expectations. |
| **Implied rate** | The rate "implied" by futures prices: `100 − price`. | Home of all Block A expectations (used by both Fed and ECB). |
| **FedWatch / implied probability** | Probability of the next meeting's outcome (cut/hold/hike) calculated from futures prices: "according to the market, not pundits". | Most-quoted line: "market pricing 2 cuts by Dec (68%)" **(Aug-2026 example)**. |
| **SR1 / SR3** | 1-month / 3-month SOFR futures. Cousins of ZQ, based on SOFR. | ZQ companions; SR3 is also a leg in the xccy basis formula (Block E). |
| **ESR (3M €STR)** | 3-month futures based on €STR: "Europe's ZQ". | ECB's FedWatch: ECB policy expectations for `XAUEUR`/`EURUSD`. |
| **MPT (Atlanta Fed)** | Official file containing the **probability distribution** of rates 3 months ahead (option-implied method, not linear). | Official backup if the CME path goes down; long history. |
| **`DTWEXBGS`** | **Trade-weighted** dollar index against ~26 US trading partners, updated daily. | First-class dollar line in the brief: more honest than `DXY`. |
| **`DXY` (ICE)** | Classic dollar index against 6 major currencies (euro is ~57.6% weight). | Familiar on trading charts; used as secondary + positioning (Block G `098662`). |
| **ECB deposit rate (`ECBDFR`)** | Key ECB policy rate (rate on bank deposits in the eurozone). | European leg of the US−EU rate differential. |
| **BoE Bank Rate** | UK policy rate, announced 8×/year by the MPC. | UK leg of the US−UK differential → `GBPUSD`, `XAGGBP`. |
| **Term premium** | "Extra insurance" demanded by long-term bondholders ABOVE the average expected future short rate. | Fiscal channel for gold: rising term premium = market wary of US debt: gold tailwind **(Aug-2026 example: 0.87%)**. |
| **Nominal vs real yield** | Nominal = stated interest rate; Real = nominal − expected inflation. | Teaser: #1 driver of `XAUUSD` is real yield, covered fully in Block B **(Aug-2026 example: `DFII10` 2.34%)**. |
| **Dollar smile** | Pattern: the dollar strengthens when the US economy is strong (right) AND when the world is scared (left), weakening in the middle. | Framework for reading the dollar line → bias for metals/BTC/majors. |
| **Dovish / hawkish** | Dovish = leaning toward easing policy/lower rates; hawkish = leaning toward tightening/higher rates. | Standard central-bank narrative language; §6 scenarios and settlement reads use these terms. |
| **Presser** | FOMC press conference, 30 minutes after the rate decision (14:30 ET). | Extra source of volatility on FOMC night: nuances in wording often move markets more than the decision itself. |

---

## 3. Data map: series by series

General reading rule: **primary → secondary** in the source column means the fallback direction; gray series (CME public feed) must have backups. All daily series are fetched ~06:00 WIB (FRED), EOD refresh at 07:00 WIB.

### 3.0 Quick map (12 Block A series)

| # | Series | Question answered | Freq | Source (primary → secondary) |
|---|---|---|---|---|
| 1 | `DFF` | What is the actual overnight rate? | D | FRED → FMP |
| 2 | `IORB` | Where is the system floor? | D | FRED |
| 3 | `SOFR` | What is the market's daily funding cost? | D | FRED → EODHD |
| 4 | ZQ `305` + SR1 `8463` | Where does the market believe the Fed is heading (per-meeting)? | D | CME public feed (gray) → MPT |
| 5 | Atlanta MPT | What is the full 3-month rate DISTRIBUTION? | ~Weekly | Atlanta Fed (official, fallback) |
| 6 | `DGS2`/`10`/`30` | What is the price of 2/10/30-year money? | D | FRED → FMP + Treasury XML |
| 7 | `T10Y3M` | Is the curve inverted (recession proxy)? | D | FRED → FMP |
| 8 | `DTWEXBGS` (+`DXY`) | How strong is the dollar vs the real world? | D | FRED → `DXY` EOD (gray-eligible) |
| 9 | `ECBDFR` + ESR `10247` | What is the ECB saying: now & ahead? | D | FRED/ECB/EODHD → CME public feed → ESTRWatch |
| 10 | BoE Bank Rate | What is the BoE saying? | 8×/yr | EODHD policy-rates (FRED `BOERUKM` DEAD) |
| 11 | `THREEFYTP10` | How much "worry premium" is in the 10Y yield? | D | FRED |
| 12 | (derived) US−EU / US−UK differential | Policy gap between the two legs of your FX pairs | D | computed from #1/#9/#10 |

### 3.1 Fed funds effective: `DFF`
- **What it really is:** weighted average of overnight interbank lending rates, published by the NY Fed for the prior day.
- **Who & when:** NY Fed/FRED, every business day (T−1 value, appears ET morning).
- **Why chosen:** the only measure of the "live real rate": regardless of guardrails, this is the actual temperature. Secondary: FMP `federalFunds`.
- **How to read:** compare against the guardrails (target range). Hugging the ceiling = money is tight; hugging the floor = money is loose. A 4–5% level = 2026-era "tight normal"; the level itself matters less than its position inside the range and its direction.

### 3.2 Interest on reserves: `IORB`
- **What:** interest paid on bank deposits at the Fed = the system's administrative floor.
- **Why chosen:** not meant to be read directly; it is an input to `SOFR−IORB` (Block E). When SOFR hugs IORB, cash is ample; breaking above = scarcity.
- **How to read:** as a denominator/reference leg, not a headline.

### 3.3 SOFR: `SOFR`
- **What:** overnight repo rate collateralized by Treasuries: daily funding cost of modern capital markets.
- **Why chosen:** quality as the "pulse of dollar funding"; secondary EODHD `/rates/reference-rates`.
- **How to read:** calm level ≈ middle of the Fed range. Moves of 5–10bp from IORB are normal; sustained >10bp = something is happening in the plumbing (Block E takes over the analysis). (General reading guide, not an official threshold: official state thresholds live in the registry.)

### 3.4 Per-meeting policy expectations: ZQ (product `305`) + SR1 (`8463`) settlements
- **What:** settlement prices of ZQ/SR1 futures by contract month, pulled from the CME public feed (CME settlements data feed, gray but verified; the only data feed that also returns open interest).
- **Who & when:** CME Group; settlement = EOD (end of ET day); data collector runs daily because **retention is only 5 business days**: any unfetched day is permanently lost.
- **Why chosen:** from this we COMPUTE FedWatch probabilities OURSELVES (DIY): reproducible, not reliant on fragile HTML parsing. Secondary/backup: MPT (3.5).
- **How to read:** `implied = 100 − settlement`. January contract settles at 96.00 → market prices an average January rate of 4.00%. Falling implied rate (rising contract price) = market pricing rate cuts = dovish bias.

### 3.5 Expectations (3-month distribution): Atlanta Fed MPT
- **What:** `mpt_histdata.xlsx` from the Atlanta Fed: the entire **probability distribution** (mean, mode, percentiles, cut/hike probabilities per 25bp bucket) for rates 3 months ahead, option-implied method.
- **Why chosen:** the only OFFICIAL probability source with deep history (2023-03-29+, hundreds of thousands of rows) → fallback if the backdoor breaks, and a DIY validation layer.
- **How to read & trap:** this is a **3-month average range**, not per-meeting. 68% "cut at September meeting" (FedWatch) ≠ 68% "Dec rate 25bp lower" (MPT): different semantics; the brief always labels "3M-range" when using MPT.

### 3.6 2/10/30Y yields: `DGS2` `DGS10` `DGS30`
- **What:** daily par Treasury yields, published by the Fed Board (FRED) near US close for the same day; secondary FMP `/stable/treasury-rates` + official Treasury par curve XML.
- **Curve analogy:** parking. 3-month parking rate vs 10-year parking rate. Normally long-term parking costs more (you carry risk longer) → upward-sloping curve. When 10-year parking is CHEAPER than 3-month parking (inversion) = the parking operator believes future interest rates will drop sharply: usually because a recession is feared.
- **How to read:** 10Y 4.67% **(Aug-2026 example, golden anchor 2026-08-27)**: nominal level; 2s10s slope +39bps STEEPENING; 30Y shows long-end term structure. Normal 2026-era figures: 2Y ~4.3%, 10Y ~4.6%; historical extremes: 10Y <1% (2020) or >7% (1990s).

### 3.7 3M10Y curve: `T10Y3M`
- **What:** 10Y − 3M spread, the curve version most favored by NBER-era recession research.
- **How to read:** negative (inverted) for months = classic recession warning light. A −50bp reading = deep inversion; +150bp = very steep. After an inversion period, re-steepening often marks the actual recession/recovery phase: do not read "back to positive = safe" (see traps §5).

### 3.8 Trade-weighted dollar index: `DTWEXBGS` (first-class) + `DXY`
- **What `DTWEXBGS` is:** dollar index against a basket of ~26 MAJOR US trading partners, weighted by actual trade share (China, Mexico, Canada carry large weights), updated DAILY by the Fed Board.
- **What `DXY` is:** 1973-era index: only 6 developed currencies, euro at 57.6% weight: does not reflect modern US trade, but is familiar, liquid, has futures (Block G positioning `098662`), and long history (Yahoo 1971+).
- **Why BOTH are used:** `DTWEXBGS` = economic honesty (cross-book driver); `DXY` = market language & positioning data. The gap between the two is itself informative: `DXY` rising while `DTWEXBGS` is flat = a "euro story" move, not a broad-dollar story.
- **How to read:** `DTWEXBGS` 20d momentum; brief example: "dollar weakening 0.4% (20d) → tailwind metals+BTC" **(Aug-2026 example)**. State thresholds: >+0.4% STRONG, <−0.4% WEAK.

### 3.9 ECB deposit rate: `ECBDFR` + ECB expectations (ESR `10247`)
- **What:** ECB policy rate; and ESR = 3M €STR futures → ECB expectations path. `implied = 100 − price` just like ZQ. Two outputs: level **path** (`ECB path:`) and: since D-006 (2026-09-10): **per-meeting probabilities** (`Policy: ECBWatch …`): because one quarterly contract spans 1–2 meetings, probabilities are solved simultaneously across the entire curve; meetings sharing a quarter are marked `≈` (split = min-norm convention, not direct observation).
- **Cross-check:** internal consistency vs path (fitted ≤3bp RMS); QuikStrike ESTRWatch view = scenario tool, not oracle.
- **Research example numbers:** ESR strip 2.19% → 2.77% into Dec-26, read in the brief as "market pricing ECB +45bp by Dec-26" **(Aug-2026 research example)**; live ECBWatch 09-10: "hike ≈85% (Sep-10, +21bp → DFR 2.46%)".
- **How to read:** this US−EU gap is what drives `EURUSD`: widening differential (US relatively tighter) → `EURUSD` pressured; narrowing → `EURUSD` rises and `XAUEUR` is pressured on the EUR leg.

### 3.10 BoE Bank Rate
- **What:** UK policy rate, 8 decisions/year (MPC).
- **Source:** EODHD `/rates/policy-rates`. **WIDESPREAD TRAP:** the FRED mirror `BOERUKM` has been DEAD since 2017: any number looking "fresh" from there is a data zombie.
- **How to read:** same as ECB: US−UK differential for `GBPUSD`, `XAGGBP`, `XAUGBP`.

### 3.11 10Y term premium: `THREEFYTP10`
- **What in plain English:** the 10Y yield can be broken into two parts: (a) the average short rate the market EXPECTS over the next 10 years, and (b) an **extra compensation premium** for locking up money that long: that premium is the term premium. Analogy: fuel cost vs long-haul travel insurance; the insurance rises not because fuel is expensive, but because the road is seen as riskier (deficits, bond supply, trust in US debt).
- **How to read:** 0.87% and RISING = gold tailwind **(Aug-2026 example)**: the market is demanding compensation for US fiscal risk, sharing a channel with deficits (Block E) and sovereign CDS (Block F). Term premium falling alongside falling yields = clean disinflation.

---

## 4. Downstream-to-upstream logic: from raw prices to regime score

Transform concepts used in this block (and across the whole system): learn once, use everywhere:

- **N-day momentum** = `today_value − value_N_days_ago` (or percentage). Not "did it go up or not", but "how fast and how far did it move in a fixed window". Used: slope ±10bps/20d, `DTWEXBGS` ±0.4%/20d.
- **Z-score** = `(x − 5y_mean) / 5y_std_dev`: "how many deviations from normal". z=0 is ordinary; z=+2 is historically very high. System standard: 5y window matching frequency, min-obs 80%, population σ.
- **Percentile** = rank: "does this value fall in the top 5% of the last 5 years?"
- **Implied probability**: explained step by step in 4.1, the heart of Block A.

### 4.1 FedWatch-DIY: from ZQ prices to "68% cut" (slowed down)

1. **Price → implied rate.** ZQ contracts behave as `100 − rate`. Dec contract settles at 95.50 → market says "average December rate is 4.50%". This calculation is free, deterministic, and reproducible by anyone: which is why DIY is chosen as primary over page scraping.
2. **Split days before vs after the meeting.** A meeting (e.g., Dec 18) splits the month: before → old rate, after → new rate. Formula `post = (implied·D − pre·(d−1)) / (D−d+1)` unwinds that blend (D = days in month, d = meeting date). Mechanical illustration (synthetic numbers): pre = 4.00, implied Dec = 3.83, D=31, d=18 → post = (3.83·31 − 4.00·17)/14 ≈ 3.62… exact math adjusts for days; the point is that monthly implied is a BLEND of two regimes and must be split first.
3. **Post-meeting rate → probability.** The Fed moves in 25bp steps. If the split result (`post`) falls BETWEEN two adjacent outcomes (e.g., 3.75 and 4.00), linear interpolation gives the probability: `p_cut = (pre − post)/0.25`. Sign convention note: the magnitude is `|post−pre|/0.25`: the amount is identical, the sign is interpreted by direction (post below pre = cut); the formula here uses the signed form so `p_cut` is directly positive for a cut. Illustration consistent with the brief format: a SEPARATE illustration branch using raw implied (3.83) directly as post rather than the 3.62 split in step 2: implied 3.83 with pre 4.00 → `p_cut = (4.00−3.83)/0.25 = 0.68` → **"68% 25bp cut"**: exact brief format **(Aug-2026 example: market pricing 2 cuts by Dec, 68%)**. Probabilities are normalized to Σ=1, anchored to `floor(pre/0.25)`.
4. **Meeting→contract mapping rule:** a month-M meeting uses the month-M contract, EXCEPT a meeting on day 1 of the month (prior month's remaining days matter more → use M−1); a meeting in the last 3 days of the month → use the next month's contract. This rule is based on the reference FedWatch calculation and tested with fixtures.
5. **Cumulative year-end** → state: `CUTTING` / `HOLD` / `HIKING` (total change Dec vs current target; "2 cuts by Dec" means cumulative −50bp by December, NOT a promise for the September meeting).

Mechanical illustration worksheet (synthetic numbers, not spec values): one December meeting:

| Step | Input/Result | Explanation |
|---|---|---|
| ZQ Dec settlement | 96.17 | contract closing price from CME settlements data feed |
| Implied Dec | 100 − 96.17 = **3.83%** | market's average December rate |
| `pre` (rate before meeting) | 4.00% | prior contract implied (fallback: EFFR/DFF) |
| Split `post` | ≈ 3.62% | separates pre- vs post-meeting days (D, d formula) |
| 25bp anchor | `floor(4.00/0.25)` = 16 → outcomes 3.75% vs 4.00% | two neighboring possible points |
| Probability | p(3.75) = (4.00−3.62)/0.25 ≈ …, normalized Σ=1 | linear interpolation between 2 outcomes |
| Read as | "25bp cut near certain" | if post were 3.83 → 68% cut: exact brief format |

Important note reading the table: probabilities are NOT capped at 0–100% before normalization (post can overshoot the neighboring outcome: that is the "pricing more than 1 cut" case); Σ=1 normalization is a daily gate.

**Why 68% instead of 100% even when "everyone knows"?** Because 68% is a bet backed by real traders' money: if you are 100% sure and the market is at 68%, YOU are disagreeing with billions of dollars. These probabilities also carry risk premia and contract liquidity friction, so they represent "expectations + market friction", not pure forecasts. The Δ1D/1W/1M columns (from the official FedWatch view) show how fast conviction is moving: changes in probability often matter more than the level.

### 4.2 CME & QuikStrike data paths: why "gray" and how they are guarded

- **Settlements backdoor** (ZQ `305`, SR1 `8463`, SR3 `8462`, ESR `10247`): public CME data feed accessed with browser fingerprinting (impersonated client; must run from local Windows: cloud IPs and raw PowerShell get 403). Status **gray**: non-contractual, can change unannounced: therefore must be degradable + raw JSON snapshots are saved alongside computed results (raw = recomputable anytime).
- **5-business-day retention** → daily data collector must not miss >3 trading days; holiday calendar (FMP `holidays-by-exchange`) is used so "blank due to holiday" is not treated as a failure.
- **Official FedWatch view (QuikStrike)** is Referer-gated: sending a `Referer` header from `cmegroup.com` renders the full anonymous "Pro - Limited" trial; without it, ErrorPage. Its probability matrix is public web page HTML (no JSON). **Design decision:** DIY remains PRIMARY (reproducible); official HTML = daily cross-check + free source for **Now/1Day/1Week/1Month** columns. Calibration gates: DIY vs official Δprob ≤ 3pp; ESR-implied vs ESTRWatch ±0.5bp.
- **Two traps found & locked:** (a) legacy delayed-quotes data feed is retired: use settlements only; (b) `get_history()` in third-party FedWatch packages can be buggy (applying today's EFFR to past dates) → snapshots must fetch explicit dates.
- **Anchor difference that can appear:** our DIY anchors probabilities to the PRIOR month's implied rate, while QuikStrike anchors to the current target: two valid views that can differ by a few percentage points; documented in the brief rather than hidden.

### 4.3 Complete Block A chain

```text
ZQ/SR1 settlement (CME)  →  implied = 100−settle  →  split pre/post  →  per-meeting probability (Σ=1)
                                                                     ↘ cumulative year-end → STATE-1 CUTTING/HOLD/HIKING
DGS2,DGS10,DGS30 (FRED)  →  2s10s = 10Y−2Y  →  momo ±10bps/20d      → STATE-2 FALLING/FLAT/RISING (+ STEEPENING/FLATTENING label)
T10Y3M (FRED)            →  level + direction                        → recession model input (Block D)
DTWEXBGS (FRED)          →  momo-20d ±0.4%                           → STATE-3 WEAK/FLAT/STRONG + dollar smile input
ECBDFR + ESR strip       →  US−EU differential + ECB path            → smile (RIGHT condition), EUR crosses
BoE policy-rates         →  US−UK differential                       → GBP leg
THREEFYTP10 (FRED)       →  level + direction                        → gold fiscal channel (Block E/F teaser)
DFF/SOFR/IORB (FRED)     →  position in range + SOFR−IORB leg        → brief header + handoff to Block E
```

Pillar A = average member z-score → state; flips at ±0.5. **Regime score** (−2…+2) sums pillars with weight **A 0.20** (B 0.20, C/D/E/F 0.15). Example: Policy=CUTTING + slope FALLING + dollar WEAK → Pillar A leans positive → supports the "EASING"-family regime label, which gives a tailwind bias to metals/BTC. Sample brief label: `Policy=CUTTING (market: 2 cuts by Dec, 68%)`.

---

## 5. Reading Block A lines in the brief + misreading traps

Typical Block A lines in the brief (Aug-2026 example):

```text
Pillar : Policy=CUTTING (market: 2 cuts by Dec, 68%)
• 10Y 4.67%, 2s10s +39bps, STEEPENING
• Term premium 0.87% rising → gold tailwind
• Dollar (DTWEXBGS) −0.4%/20d → tailwind metals+BTC
• Market pricing ECB +45bp by Dec-26 (implied from ESR futures)
```

**Common TRAPS: memorize these:**

1. **"68%" is neither a certainty nor a Fed forecast.** It is the consensus of market bets TODAY; it can be 40% tomorrow if one payroll print surprises (check Δ1D/1W/1M columns). Classic misread: opening a position "because a cut is guaranteed".
2. **"2 cuts by Dec" = cumulative through year-end**, not "next meeting will definitely cut 2×25bp". It could be one 50bp cut: per-bucket probabilities live in MPT.
3. **Positive 2s10s ≠ healthy, negative ≠ immediate recession.** Inversion is a LEADING indicator by many months (even >1 year); and post-inversion re-steepening is often the actual recession phase. The recession model uses `3M10Y`, not `2s10s`.
4. **Do not compare `%DXY` and `%DTWEXBGS` one-to-one.** Their basket weights differ; what is valid is direction + each series' momentum against its own threshold.
5. **Two ECB lines = two number families.** `ECB path:` = level PATH ("+45bp by Dec-26"), and since 2026-09-10 there is also `Policy: ECBWatch hike ≈85% …` = per-meeting PROBABILITY (solved simultaneously; `≈` marks meetings sharing a quarter: the split is a convention, not an observation). Do not mix them in one sentence; probability is not a simple derivative of the path.
6. **MPT line (fallback mode) is labeled "3M-range"**: different semantics from per-meeting FedWatch; never mix them in one comparison sentence.
7. **Falling yields ≠ automatic gold rally.** What matters for gold is REAL yield (yield − inflation): nominal 4.67% with 2.31% inflation → real ~2.34% **(Aug-2026 example, `DFII10`)**: covered fully in Block B. Block A gives nominal + expectations; Block B gives "after inflation".
8. **Settlement price ≠ live price.** Settlement = EOD; FedWatch numbers in the WIB morning brief are a snapshot of yesterday's close (ample for daily swing decisions).
9. **BoE updates rarely (8×/year)**: its column looking "quiet" is normal, not dead data; conversely, if FRED `BOERUKM` looks alive, that is 2017-dead data.

---

## 6. Specific linkages per instrument

| Instrument | Main Block A transmission path | Reading notes |
|---|---|---|
| **`XAUUSD` / `XAGUSD`** | rates↓ → nominal yields↓ → real yields↓ (Block B) + WEAK dollar → tailwind. Rising term premium = separate fiscal channel SUPPORTING gold even when rates are high. | If gold rises while rates rise, suspect the fiscal/CB-buying channel (not standard yield logic): check Block B divergence anomaly. |
| **`HG1` (copper)** | Main channel is growth/China (Block D), but US rates drive the dollar → USD-denominated commodity prices. | WEAK dollar = lifts all metals uniformly; copper is most sensitive to growth, not rates. |
| **`BTC` / `ETH`** | Easing expectations + liquidity (Block E teaser: net liquidity) → risk appetite. "Cheap cost of money" = fuel for risk assets. | Rapidly reversing FedWatch probabilities often precede crypto corrections. |
| **`US100` / `US500` / `US30`** | Discount factor: falling rate expectations → long-duration stock valuations (growth/tech) benefit most → `US100`. | Healthy steepening supports banks/`US30` relatively. |
| **`EURUSD` / `GBPUSD` / majors** | US−EU / US−UK rate differentials + dollar smile framework (RIGHT: `DTWEXBGS` momo-20d >+0.4% AND differential widening; LEFT: dollar rising AND ex-US PMI falling; MIDDLE: otherwise). | LEFT smile (flight-to-safety) flips the "strong dollar = hawkish Fed" reading on its head. |
| **`XAUEUR` / `XAGEUR` / `XAUGBP` / `XAGGBP`** | Gold in EUR = `XAUUSD` ÷ `EURUSD` → second leg is governed by ECB/BoE. ECB +45bp priced (Aug-2026 example) → sticky EUR → `XAUEUR` lags `XAUUSD`. | Crosses move on two legs: always ask which leg is moving tonight. |
| **`DXY` (as an instrument)** | Block A provides `DTWEXBGS` (cross-book driver) + differentials; `DXY` futures positioning lives in Block G. | Trading `DXY` = trading differentials + smile, not trading a bare index number. |

---

### 6.1 Two practice reading scenarios (mechanics, not trade advice)

**Scenario 1: "dovish surprise":** CPI prints cooler than consensus → Dec ZQ settlement rate drops (price rises) → FedWatch-DIY next morning: cut probability jumps from 68% to e.g. 90% → 2s10s STEEPENING (market confident short rates will drop) → `DTWEXBGS` weakens >0.4%/20d → brief: tailwind metals+BTC. Notice the SEQUENCE: expectations move BEFORE the actual Fed decision: that is where swing traders live.

**Scenario 2: "hawkish but dollar won't rally":** Fed holds rates + firm statement, yet `DTWEXBGS` stays flat. Two possible reads: (a) the market had already priced it in (FedWatch Δ1M column near zero), or (b) the dollar is viewed as expensive (smile in the middle). Lesson: don't trade the narrative; trade the combination of probabilities + dollar momentum written in the brief.

## 7. What can go wrong: degradation, data quality, limitations

**Degradation modes (automatic):**
- **CME public feed down** → Fed expectations line replaced by Atlanta MPT labeled **"3M-range probability…"**: different semantics announced explicitly, never slipped in.
- **ESR down** → ECB expectations from **ESTRWatch** view (QuikStrike Referer-based; retries on ErrorPage; `insid/qsid` sessions expire ~7 days → always start a fresh GET).
- **Total gray-source outage** → brief still publishes with Pillar A from official FRED paths (curve, dollar, term premium, `DFF`): only the expectations line changes shape. FRED/official institutions may be single-source because freshness checks are active.

**Data quality & operations:**
- 5-day retention → >3 trading days missed = permanent loss of CME data; per-`trade_date` column status (empty → retry T−1 → log) + holiday calendar.
- EOD settlements + raw JSON snapshots saved alongside computed outputs → brief numbers can always be reconstructed.
- Ongoing calibration: DIY vs official FedWatch ≤3pp; ESR implied vs ESTRWatch ±0.5bp; two-path slope identity (FRED spread vs Treasury XML recompute) ≤2bps; Σprobabilities = 1 checked daily as a brief gate.
- FOMC schedule vendored through 2028-01: must be checked every January against `federalreserve.gov`.

**Conceptual limitations (not bugs: nature of the data):**
- Implied probabilities carry risk & liquidity premia: not "pure" opinion; can be systematically wrong during market shocks.
- Historical DIY per-meeting probabilities are limited: snapshots started at build time; historical coverage = MPT (2023+) + Yahoo `ZQ=F` recompute 2000+ (validated first on 2023–26 overlap).
- ECB path (ESR) is a young contract → documented backtest exception.
- BoE is low-frequency & MPT is ~weekly → second-by-second resolution does not exist in this block; this is a daily-to-weekly swing system, and that is enough.
- Official FedWatch = anonymous public web page HTML: the most fragile path in the entire block; DIY was chosen precisely because that is where the system's resilience lies.

## 8. FAQ: for challenging this block's design decisions

The system owner may (and should) challenge the design. Official answers to the most likely questions:

- **"Why compute FedWatch ourselves instead of just pulling CME's official numbers?"**: Because the official path is fragile anonymous public web page HTML (no JSON API); any layout change could break the headline row. DIY from raw settlements = reproducible anytime, and the official figure is still used as a daily cross-check (≤3pp gap gate). Fragile goes to companion role; sturdy goes to primary.
- **"Why use `DTWEXBGS` for the dollar instead of `DXY` which is on every chart?"**: `DXY` is a 1973 basket (57.6% euro); it is a euro-yen story, not US trade. `DTWEXBGS` is weighted by actual trade partners (China, Mexico) and updated daily. `DXY` is still used: as market language, 1971+ backtest data, and positioning contracts (Block G). The divergence between the two is itself informative (§3.8).
- **"Why is MPT only a fallback when it is official?"**: MPT gives a 3-month average distribution, not per-meeting; its semantics are coarser for "market pricing X cuts by Dec". It wins on official status + long history, loses on resolution: hence its backup + validation role.
- **"Why not just use OIS swaps like institutions?"**: Daily OIS is not available on FRED; the proxy `sofrai30−SOFR` is used in Block E for other purposes. ZQ/SR are sufficient for a swing horizon.
- **"Why does ECB expectations only have a path without probabilities?"**: ~~The ESR (3M €STR) contract structure and ECB meeting calendar do not align monthly like the US; forcing per-meeting probabilities would invent false precision.~~ **REVERSED 2026-09-10 (D-006 ESTRWatch):** per-meeting ECB probabilities now EXIST (`Policy: ECBWatch …`), and that old reason itself shaped the design: because one quarterly contract holds 1–2 meetings, probabilities are solved SIMULTANEOUSLY across the entire curve (day-weighted least squares), rather than forced month-by-month. The misalignment that used to create "false precision" is now read honestly: meetings sharing a quarter are marked `≈` in the brief (the split is a min-norm convention, not an observation), while solo meetings in a quarter are exact.
- **"Can the system be wrong?"**: Yes, in three places: (1) a gray path dies (labeled fallback exists), (2) market probabilities themselves are wrong (that is reading risk, not a bug: the market can be 100% sure and still wrong), (3) data revisions (handled by append-only + vintages). What must never be silently wrong: calibration violations always become a flag in the brief, never a number used quietly.

---

> In short: Block A answers three questions every morning: (1) what is the cost of money right now, (2) where does the market believe that cost is heading, and (3) how expensive is the dollar today. All of your instruments are consequences of those three answers.
