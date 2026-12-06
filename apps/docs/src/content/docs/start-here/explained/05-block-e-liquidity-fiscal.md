---
title: "Block E: Liquidity & Fiscal (Explained from Scratch)"
description: "Block E foundations guide explaining US Net Liquidity, TGA, ON RRP, bank reserves, SOMA operations, and global G3 liquidity."
sidebar:
  order: 6
---

:::note[Curriculum Note]
This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 39-Asset IMPACT Matrix, and Layers 1B & 2B), see the Swing Models & Active Formulas section.
:::

> Part of the foundations curriculum educational series. Written for the system owner: a retail swing trader (days–weeks) across `XAU`/`XAG`/`HG1`, `BTC`/`ETH`, `US100`/`500`/`30`, `EURUSD` & majors, `DXY`.
> This block has the **densest technical chain of all nine blocks**: so this guide dissects it slowly. All example numbers marked **(Aug-2026 example)** are drawn directly from live reference snapshots: not made up. Synthetic numbers used purely to demonstrate math mechanics are labeled explicitly **(illustration)**.

---

## 1. Why this block exists: the swimming pool and its water pumps

### 1.1 One sentence first

Blocks A–D answer "how is the economy doing and how expensive is interest". Block E answers a more physical question: **how much money is actually circulating and available to buy assets: and is that pool being topped up or drained?** Asset prices are where two sides meet: assets in one hand, money chasing them in the other. Block E measures the money side directly.

### 1.2 The swimming-pool analogy (core framework of this block)

Picture financial markets as a **swimming pool**, and all the instruments you hold: `BTC`, gold, silver, indices: as **boats floating inside it**.

- **Pool water = liquidity**: dollars actually flowing and available to buy assets. Not money that "theoretically exists", but spendable cash in the hands of banks, money-market funds, and market participants.
- **QE (quantitative easing) = pumping water in.** In a crisis, the Fed buys bonds from the market and pays with newly created money: water is pumped into the pool. The Fed's balance sheet swells, water rises, all boats lift.
- **QT (quantitative tightening) = pumping water out.** The Fed stops replacing maturing bonds: water drains bit by bit (technically called *roll-off*, see glossary). The surface drops; the boats "floating shallowest" run aground first.
- **Fed drawers = RRP and TGA.** Some "water" is not in the pool, but sitting overnight in Fed drawers (details §4.1): money-market cash parked overnight at the Fed (RRP), and the US government's checking account balance (TGA). Water in drawers **cannot float boats**: which is why net liquidity **subtracts** both.

Why does this move `BTC` & risk assets specifically? When water overflows, money searches for a home all the way out to the most speculative assets: `BTC` and growth stocks are the last and greediest recipients of excess water. When water drains, assets with no cash flows (no dividends, no coupons: `BTC`) lack any other "value anchor", so they are marked down fastest. That is why net liquidity is treated as **"driver of `BTC` & risk"**.

### 1.3 Fiscal: the story of trust in US debt

Block E also carries two fiscal series (federal deficit & government interest expense). These are not for daily timing: they are the slowest-moving data in the entire engine (annual/quarterly): but for the **big picture**: a government running persistent large deficits while its interest bill balloons must attract global savings via higher yields (*term premium*, Block A) or be seen as "printing" its way out: both narratives are historically gold-friendly and dollar-heavy. This is the "fiscal channel (companion to term premium)".

### 1.4 Role in the composite engine

1. **Regime score** (−2…+2): Liquidity pillar = average z of its members; **Block E weight = 0.15** (A 0.20, B 0.20, C 0.15, D 0.15, **E 0.15**, F 0.15).
2. **Pillar state**: `EXPANDING` / `CONTRACTING`: feeds the regime label; full example from the brief: **"EASING + LIQUIDITY EXPANDING"** (Aug-2026 example).
3. **Two official alarms** use this block: *net-liquidity reversal* (anomaly) and *SRF take-up* as the **end-of-QT alarm** (§5 SRF line).

---

## 2. Block E glossary

Read top to bottom = from institutions to statistical tools. Other terms not listed here appear in §3–§4 with inline explanations.

| Term | Everyday meaning | Why it matters for you |
|---|---|---|
| **Fed balance sheet** | List of the central bank's assets & liabilities, like a company's cash and debts: except its "cash" can create dollars | Container of all water: total assets (`WALCL`) = size of the pool pump |
| **QE (quantitative easing)** | Fed buys bonds with printed money → pumps water into the pool | 2020–2021 QE era = flood lifting all risk assets |
| **QT (quantitative tightening)** | Fed lets bonds mature without replacing them → water drains | Current regime; what Block E wants to know: when does the drain start hurting |
| **Roll-off** | Bonds on the Fed's balance sheet maturing without reinvestment: a slow leak rather than a big tap | QT runs via roll-off *caps*, not outright fire-sales |
| **SOMA** | System Open Market Account: the Fed's "portfolio account" holding all its bonds | Roll-off is calculated **bond-by-bond** from here (§3.3) |
| **CUSIP** | Unique ID number for each bond issue, like a national ID for a debt security | Enables exact per-security QT accounting, not guesses |
| **WAM** | Weighted average maturity: average remaining life of the SOMA portfolio | QT duration: younger portfolio = QT finishes sooner. Currently **8.26 years** (Aug-2026 example) |
| **MBS / TBA** | Mortgage-backed securities on the Fed's balance sheet; TBA = their forward market | MBS roll-off is unpredictable (depends on homeowners refinancing) |
| **Reserves (bank reserves)** | Cash balances commercial banks hold "on deposit" at the Fed | **"The true constraint variable"**: the water banks actually use to settle transactions |
| **Repo** | Overnight collateralized cash borrowing using bonds as collateral ("pawning a bond's title") | Daily interbank money market; its temperature = `SOFR` |
| **Reverse repo (Fed's view)** | Fed *lends* bonds & takes cash overnight: absorbing cash temporarily | Fine-tuning tool for rates; its balance = drawer #1 |
| **RRP / ON RRP** | Overnight reverse repo facility: money-market funds park cash at the Fed overnight | "Fed drawer" #1. Balance is near zero now: the QT buffer is exhausted (§4.5) |
| **TGA** | Treasury General Account: the US government's checking account at the Fed, like a company operating account | "Fed drawer" #2; rises and falls with tax receipts & government spending |
| **DTS** | Daily Treasury Statement: the Treasury's daily cash report | Source of daily TGA; unit **$ millions** (trap! §5) |
| **H.4.1** | Weekly Fed balance-sheet release every Thursday (Wednesday snapshot) | Event-driven refetch trigger for `WALCL`/`WRESBAL` |
| **SOFR** | Secured overnight repo rate: today's money-market temperature | First leg of funding-stress spreads |
| **IORB** | Interest paid by the Fed on bank reserves: official rate "floor" | Second leg; `SOFR−IORB` = upward pressure = scarcity |
| **EFFR / TGCR / BGCR / OBFR** | Overnight rate variants (effective Fed funds, tri-party, broad GC, overnight bank funding) | Companion spread inputs from EODHD (§3.2) |
| **Target range / target band** | Fed policy rate corridor (e.g., 4.25–4.50%) | `SOFR_TARGET_LOWER` etc. = SOFR's position inside the corridor = early scarcity radar |
| **SRF (Standing Repo Facility)** | "Permanent emergency door": banks can pledge bonds to the Fed anytime for cash | Sudden jump in usage = cash getting scarce → end-of-QT alarm |
| **CP (commercial paper)** | Corporate "IOUs": short-term unsecured corporate borrowing | Non-bank funding; rates spike when credit freezes |
| **`DTB3`** | 3-month T-bill rate (government debt, safest) | Benchmark: `DCPN3M−DTB3` = short-term corporate risk premium |
| **Net liquidity** | Net pool water: `WALCL − RRP − TGA` | Primary number of this block; `BTC` & risk driver |
| **M2** | Broad money supply (cash + checking + savings/time deposits) | Slow monthly big-picture map; different nature from net liq (§5) |
| **Term premium** | Extra compensation demanded by investors to hold long-dated bonds | Fiscal bridge → yields (Block A `THREEFYTP10`) → gold |
| **Xccy basis** | *Implicit* cost of borrowing dollars through another country (borrow euros, swap to dollars, repay later) | Global dollar funding stress thermometer: "Bloomberg FXBAS equivalent" |
| **CIP (covered interest parity)** | Theoretical formula for "what the forward FX rate should be in a frictionless world" | Its small deviation is the basis; full formula in §4.6 |
| **IMM / settlement / strip** | Regular quarterly futures dates; official daily closing price; sequence of consecutive contracts | Raw inputs for xccy from 3 CME futures |
| **Basis point (bp)** | 1/100th of a percent; 4bp = 0.04% | Unit for xccy & all rate spreads in this block |
| **Percentile** | Today's rank within the last 5 years | Standard way to read extremes (same as Block F) |
| **Z-score** | Distance from the mean in standard deviation units | Common regime-score language; full spec in §4.3 |
| **Vintage (ALFRED)** | "Edition" of data on a specific release date: numbers can be revised later | Honest handling of `WALCL`/`M2SL` revisions (§7) |

---

## 3. Data map: what, who, when, why, how to read

Tier conventions: T0 official institution · T1 paid subscription · T2 free market data · T3 secondary/degradable · T4 computed. Block E is the deepest-blue block (T0 dominant): institutions: FRED, NY Fed API, Treasury fiscaldata, BEA. General schedule: FRED & peers at 06:00 WIB, EOD refresh at 07:00 WIB; H.4.1 triggers an event-driven refetch. Any chain can be inspected with: the ΦARK WATCH L1→L4 provenance inspector → the ΦARK WATCH L1→L4 provenance inspector.

### 3.1 Net liquidity core

| Series | What it really is | Publisher & schedule | Why chosen | How to read numbers |
|---|---|---|---|---|
| `WALCL`: Fed balance sheet | Total assets on the Fed's balance sheet: all Treasuries + MBS + loans held by the Fed; **Wednesday** snapshot, released Thursday afternoon | Federal Reserve (H.4.1) via FRED; **weekly**; event-driven refetch on H.4.1 (T0) | Official water-pump size; no substitute | Level $ trillions. **BS $6.73T (Aug-2026 example)**; ΔWoW direction = QT pace |
| `RRPONTSYD`: reverse repo | Cash balance money-market funds park overnight at the Fed (drawer #1) | NY Fed via FRED; **daily** (T0); also available from NY Fed API directly (§3.3) | Subtracted leg of net liq; buffer indicator | Level $ billions. **RRP $0.2B = "exhausted" (Aug-2026 example)**: drawer empty, big message (§4.5) |
| TGA: daily DTS | US government checking account balance at the Fed (drawer #2). `operating_cash_balance` fiscaldata data feed; **3-era recipe + COALESCE** (§4.2) | US Treasury DTS `api.fiscaldata.treasury.gov`; **daily**; secondary FRED `WTREGEN` weekly (T0) | Only **daily** TGA: without it, net liq is weekly-only | **Unit $ millions**: TGA 950,804 million = **$950.8 billion** (verified anchor: 950,804 @ 2026-08-27, Aug-2026 example) |
| **Net liquidity** (computed) | `WALCL − RRP − TGA` = net water in the pool | Computed (T4); **weekly (Wednesday snapshot) → daily once DTS is ready** (§4.2 rule) | `BTC` & risk-asset driver; key series of this block | **Net liq $5.8T, +$45B/wk → EXPANDING (Aug-2026 example)**: check math in §4.1 |
| `WRESBAL`: reserves | Commercial bank balances at the Fed: money banks actually use to settle trades & buy assets | Federal Reserve (H.4.1) via FRED; weekly Wednesday (T0) | **"The true constraint variable"** + identity-check leg (§4.1) + `SOFR−IORB` context | **Reserves $2.92T (Aug-2026 example)**: question attached in brief: *"thinning?"* |
| `M2SL`: M2 | Broad money supply (cash + deposits); monthly | FRED (T0); in weekly ALFRED revision job | Long-term money-cycle context; contrast with net liq | YoY. **M2 YoY +3.8% (Aug-2026 example)** |

### 3.2 Daily funding stress: money-market "temperature"

| Series | What it really is | Publisher & schedule | Why chosen | How to read numbers |
|---|---|---|---|---|
| `SOFR`−`IORB` (computed) | Gap between market temperature and official floor. SOFR above IORB = banks/dealers paying a premium for overnight cash = scarcity | FRED (T0) + computed (T4); daily | Most direct scarcity detector, free, official | Spread in bps + state; widening = caution |
| EODHD `/spreads/funding-stress` | Daily spread bundle **complete with formulas & both rate legs** per spread | EODHD (T1); daily | Verified valid codes: `EFFR_SOFR`, `OBFR_EFFR`, `TGCR_BGCR`, `SOFR_TARGET_LOWER`, `EFFR_TARGET_MID`, `TARGET_UPPER_SOFR`. **`SOFR_OIS` in example docs = 422 error: invalid code** | Shrinking `SOFR_TARGET_LOWER` = SOFR pushing toward **top** of range = **early scarcity** |
| `DCPN3M` + `COMPOUT` (CP) | 3-month commercial paper rate & total CP outstanding | FRED (T0) | `DCPN3M−DTB3` = non-bank funding; **CP outstanding contraction = classic pre-crisis drain**; `CPFF`+`DPCREDIT` = rare flags (emergency facilities: historically only light up in acute episodes) | Widening spread + shrinking outstanding = real corporate sector strain |
| SOFR percentiles p1/p25/p75/p99 | Distribution of repo rates that day: not just one average | NY Fed API (T0; **requires `.json` suffix, 400 without it**) | **p75−p25 = repo-tail stress**: wide dispersion = some players paying far more than median | Percentile spread widens before average SOFR moves |
| `sofrai30`−`SOFR` | 30-day SOFR average minus overnight SOFR = **term-SOFR/OIS proxy** | NY Fed API (T0) | Not available on FRED | Short-term premium: positive & rising = market paying for >1-day cash certainty |
| `SOFRINDEX` | Compounded SOFR index (daily interest compounding like a daily savings account) | NY Fed API (T0) | Internal consistency input for 30-day averages | Benchmark, not standalone signal |

### 3.3 NY Fed operations: SRF, ON RRP, and exact bond-level QT

| Series | What it really is | data feed & schedule | Why chosen | How to read |
|---|---|---|---|---|
| SRF usage | Take-up of the Fed's permanent emergency repo door (full-allotment) | official data feed?operationTypes=Repo`, filter `operationMethod=Full Allotment` (= SRF; 2 ops/day) (T0) | **End-of-QT alarm**: banks that normally avoid the emergency door suddenly lining up = cash genuinely scarce | Take-up + flag; spike = signal, not noise |
| ON RRP propositions | Daily reverse repo facility take-up | official data feed (T0) | Official daily source alongside `RRPONTSYD` | ⚠️ **Amount = raw USD; "($Billions)" label in CSV is misleading**: misreading = 1000x error |
| SOMA per-CUSIP `changeFromPriorWeek` | Weekly change in Fed holdings **per individual bond** = exact QT roll-off, not a guess | NY Fed API (T0) + WAM (**8.26y**, Aug-2026 example) | Daily identity check input: ΣΔSOMA ≈ ΔWALCL | Summed → weekly QT figure; verified vs `WALCL` (§4.4) |
| Treasury outright ops per-CUSIP + MBS TBA pace | Fed buy/sell-drain operations; accepted/submitted ratio = market resistance; TBA pace = MBS purchase pace | NY Fed API (T0) | See the "machinery" behind aggregate numbers | Falling ratio = market reluctant to sell to the Fed at that price |
| Primary Dealer module | 1,539 primary dealer statistical series | NY Fed API (T0) | **Optional, episodic**: switched on when funding starts breaking | Investigation context, not a routine brief line |

### 3.4 EUR/USD xccy basis: global dollar funding stress

| Series | What it really is | Publisher & schedule | Why chosen | How to read |
|---|---|---|---|---|
| **EUR/USD xccy basis** (computed) | Gap between *actual* forward FX rate and *theoretical CIP* forward rate: the hidden premium paid to obtain dollars via Europe (full plain-English explanation §4.6) | **Computed (T4) from 3 CME settlements: SR3 `8462` + ESR `10247` + 6E `58`**; daily; CIP formula **verified ±0.00bp vs official tool** | Bloomberg FXBAS equivalent: expensive institutional signal reproduced free; always recomputable from 3 raw prices | **"xccy Dec26 −4.0bp → funding normal" (Aug-2026 example)**. Currently **\|basis\| ≤ 4bp = calm**; what to watch for = sudden widening |
| Weekly cross-check: XCCY Basis Watch | Official CME/QuikStrike basis table (EUR/USD, 6 IMM forward periods) | QuikStrike view via Referer header (T3 gray) | Weekly external calibration: computed remains primary | Gap vs computed must be ≤ ±0.1bp |

### 3.5 Fiscal

| Series | What it really is | Publisher & schedule | Why chosen | How to read |
|---|---|---|---|---|
| `FYFSGDA188S`: federal deficit | Gap between US government revenue vs spending as % of GDP, per fiscal year | FRED (T0); **annual** | Fiscal channel: "companion to term premium" (Block A) | **"%GDP −5.8%" (Aug-2026 example)**: minus sign = 5.8% of GDP deficit (not an inverted surplus) |
| `A091RC1Q027SBEA`: federal interest | US government interest payments on its debt | BEA via FRED (T0); **quarterly** | Interest burden → fiscal pressure → debasement narrative | **"interest $1.25T/yr, rising" (Aug-2026 example)**: rising trend matters more than level |

What is **not** used: OIS-on-FRED (does not exist: replaced by `sofrai30−SOFR` proxy); Bloomberg FXBAS (paid: replaced by computed §3.4); non-EUR xccy tools (the official tool only covers EUR/USD: documented limitation §7.3).

---

## 4. Downstream-to-upstream logic: from Fed drawers to regime score

### 4.1 Why RRP and TGA are SUBTRACTED: the balance sheet as an equation

Every balance sheet has two sides that always equal: **Assets = Liabilities**. At the Fed:

```text
Assets (WALCL)  =  Reserves (WRESBAL)  +  RRP  +  TGA  +  currency in circulation  +  other small liabilities
```

Move two terms to the left:

```text
WALCL − RRP − TGA  ≈  Reserves + currency in circulation + small liabilities   ← this is the "pool water"
```

Intuition via the drawer analogy: money sitting overnight in Fed drawers: whether money-market overnight parking (RRP) or government checking (TGA): **is technically on the Fed's balance sheet, yet does not circulate in markets**; nobody can use it to buy `BTC`, gold, or stocks. Net liquidity strips both out so what remains is genuinely "the water floating the boats".

**Real-number check (all Aug-2026 examples):** BS $6.73T − RRP $0.0002T − TGA $0.9508T ≈ **$5.78T ≈ "Net liq $5.8T"**: matching the brief line. Also note: net liq $5.78T is **larger** than reserves $2.92T. That gap is not an anomaly: it is exactly the identity above (currency in circulation + small liabilities). That is why `WRESBAL` is wired as an **identity leg**: if `net liq` and `WRESBAL + currency` drift apart, a component is misread: verified by the weekly *"net-liq vs WRESBAL+ identity"* check. And why are reserves called "the true constraint variable"? Because the pool water that actually moves and can "run dry" for settlement is reserves: physical currency sits passively in wallets. When reserves thin out, `SOFR−IORB` rises and SRF starts getting tapped: those three series lock together as one story.

### 4.2 The 3-era TGA + COALESCE recipe, and the Wednesday snapshot rule

**Why the TGA recipe is mandatory (not cosmetic).** Treasury repeatedly renamed its account line in the DTS API: `Federal Reserve Account` (2005–2021) → `TGA` (2021–22) → `TGA Closing Balance` (2022–present). A naive data collector querying only the latest label would get data starting in 2022 and a **silent historical hole**: the exact enemy of anti-drift design. Official recipe: query **all three labels**, test the seam (**tolerance: no gap > 5 business days**), and daily value = `COALESCE(close_today_bal, open_today_bal)`: use closing balance, and if null (half-baked row), fall back to opening balance: never a blank day. Native units (**$ millions**) are stored raw alongside conversion factors in the unit registry, so converting to trillions for net liq is never "eyeballed".

**Wednesday snapshot rule (alignment).** `WALCL` and `WRESBAL` are **Wednesday** snapshots (released Thursday); RRP & TGA are daily. If components are mixed across timestamps: Wednesday `WALCL` minus Friday TGA: fake changes appear immediately, because TGA can swing tens of billions in 2–3 days around tax dates. Transform rule: **all components are timestamped to the same Wednesday snapshot** until daily mode is active; once daily DTS is ready, net liq becomes **daily** with `WALCL` carrying forward its latest Wednesday snapshot: so intra-week daily moves reflect pure RRP/TGA shifts, while weekly comparisons (Δ/w) are always Wednesday-to-Wednesday, free of artifacts.

### 4.3 Transform: Δ, z, state: general specification

- **Weekly Δ ($B/week)** is the primary reading of net liq: brief example: "+$45B/w". Z-score follows the system standard: **5-year window matching series frequency** (weekly = 260 obs), **population σ**, **min-obs 80%**: insufficient data → state `INSUFFICIENT`, never invented numbers. Net liq is read as a **change** (Δ): flagged as such ("z computed on level except where marked Δ").
- **Pillar state** `EXPANDING`/`CONTRACTING` from direction of change; its label attaches to the regime (e.g., "EASING + LIQUIDITY EXPANDING"). The general ±0.5 state-flip threshold applies to the pillar z-score.
- **Official anomaly: net-liquidity reversal**: Δ direction flipping after a sustained trend → alert, as historically it marks regime turning points for risk assets.

### 4.4 QT identity: ΣΔSOMA ≈ ΔWALCL (±$15B)

Two ways to measure the QT drain: (a) from outcome: weekly `ΔWALCL`; (b) from process: sum of SOMA `changeFromPriorWeek` **per CUSIP**. Both must agree within **±$15B/week**. Why a tolerance? Because `WALCL` includes items outside scheduled roll-offs: other assets (lending facilities, FX swap lines) fluctuate, and MBS can prepay faster or slower. This identity runs **daily as a brief gate**: if red, one of the fetchers is lying, and QT numbers must not be used silently.

### 4.5 End-of-QT scenario: why "RRP $0.2B" is a big message

The logical chain locking this entire block together:

1. QT drains pool water every week (§4.4): unavoidable while roll-off runs.
2. As long as the RRP drawer is full, that drain **empties the drawer first**: money-market funds pull cash from the Fed → cash returns to the pool → reserves stay relatively shielded. Falling RRP actually means net liq **rises** (less subtracted).
3. Now RRP is ~zero: **"exhausted ($0.2B)" (Aug-2026 example)**: the buffer is gone.
4. Consequence: every subsequent drain (ongoing QT, plus TGA refills for government spending) **eats directly into reserves**: which is why `WRESBAL $2.92T, "thinning?"` becomes a headline question, not a formality.
5. Follow-on alarms are tiered: `SOFR−IORB` widens → `SOFR_TARGET_LOWER` pushes toward the top of the band → repo percentile dispersion (p75−p25) widens → SRF spikes. When this chain lights up together, that is the **"end-of-QT alarm"**: the exact reason SRF is monitored daily.

### 4.6 Xccy basis in plain English + worked example

**The story:** a European bank needs dollars (e.g., for clients investing in US markets). It has no dollars, only euros. Solution: borrow euros, swap them for dollars today, and *lock in* the future repayment FX rate (a forward contract). In a comfortable world, this route costs ≈ borrowing dollars directly: the gap is zero. When global dollars get scarce, European banks are forced to accept a slightly cheaper forward rate than theory dictates: that small gap is the **basis** (expressed in bps per year). So: **basis = the price of borrowing dollars across borders**. More negative/wider = more expensive = dollar funding stress: often preceding pressure visible in spot `EURUSD`, and historically appearing at the end of QT / dollar-panic episodes.

**Official formula:**

```text
F_cip      = S · (1 + r_US·τ) / (1 + r_EU·τ)
basis_bps  = ((F_actual − F_cip) / F_cip) / τ · 10^4
τ          = ACT/360 per IMM period
```

where `S` = spot `EURUSD`, `r_US` & `r_EU` = implied rates from SR3 (dollar) & ESR (euro) futures strips, and `F_actual` = exact forward price from 6E futures.

**Worked example (mechanics; round numbers = illustration, not live values):** `S = 1.0850`; `r_US = 4.0%`; `r_EU = 2.2%`; `τ = 0.25`.
1. `F_cip = 1.0850 × (1 + 0.040×0.25)/(1 + 0.022×0.25) = 1.0850 × 1.0100/1.0055 ≈ 1.08986`.
2. Actual market forward `F_actual = 1.08980`: slightly *cheaper* than theory.
3. `basis = ((1.08980 − 1.08986)/1.08986)/0.25 × 10^4 ≈ −2.0bp`.

Read as: borrowing dollars via Europe "costs" ~2bp per year: nearly zero, calm funding. Compare with the live reference state: **|basis| ≤ 4bp, example "xccy Dec26 −4.0bp → funding normal" (Aug-2026 example)**. Validation: computed vs official tool **±0.1bp** (research reproduction: ±0.00bp); weekly cross-check via QuikStrike.

### 4.7 From pillar to regime score

`regime score (−2…+2) = Σ (pillar_weight × pillar_z̄)`. Block E weight **0.15**. Mechanical illustration (synthetic numbers): Liquidity pillar z̄ moves +1.0 → score rises 0.15 toward risk-on: moderate alone, yet Block E is the pillar **whose direction is hardest for narratives to reverse** (real money entering/leaving the system), often acting as the tie-breaker when other pillars conflict. Sample brief display: `Liquidity=EXPANDING (+$45B/w)` (Aug-2026 example).

---

## 5. Reading Block E lines in the brief + misreading traps

Block E lines in the sample brief **(Aug-2026 example)**:

```text
REGIME : EASING + LIQUIDITY EXPANDING   (score +1.2 → risk-on)
Pillar : ... Liquidity=EXPANDING (+$45B/w) ...
• BTC    : liquidity ↑ + flows ↑, funding healthy
```

Followed by typical block lines: `BS $6.73T` · `RRP exhausted ($0.2B)` · `reserves $2.92T, thinning?` · `M2 YoY +3.8%` · `xccy Dec26 −4.0bp → funding normal` · `%GDP −5.8%` · `interest $1.25T/yr, rising`. How to read the story: pool water is still being added (+$45B/wk) despite the QT pump running: because the contributor is not QE, but emptying drawers (RRP) and TGA drawdowns; meanwhile global funding is calm (xccy ≤4bp) and TGA is in neutral mode. For the book: friendly to `BTC` & risk assets, neutral-positive for metals.

**Common misreading traps:**

| Trap | Misread | What is true |
|---|---|---|
| **Net liq up = Fed easing** | "+$45B/wk → Fed is back to QE!" | Check the components. A rise from **falling TGA / draining RRP = neutral-good, not easing**: that is money moving from drawers to the pool, total system dollars did not grow. True easing = `WALCL` rising |
| Falling RRP read as bad | "RRP plunging = liquidity shrinking" | Falling RRP actually **adds** water to the pool (less subtracted). What is bad is what comes **after**: RRP empty → the next drain eats reserves |
| Wrong TGA unit decimal | "TGA 950,804 = $950 trillion?!" | DTS unit = **$ millions** → 950,804 million = **$950.8 billion**. The unit registry stores native units + factors specifically for this |
| NY Fed "($Billions)" label | Taking the column as-is | NY Fed API amounts = **raw USD**; the CSV label is misleading: misreading it = 1000x error |
| Using `SOFR_OIS` | Copying EODHD doc examples | That code returns **422 (invalid)**. Valid list: `EFFR_SOFR`, `OBFR_EFFR`, `TGCR_BGCR`, `SOFR_TARGET_LOWER`, `EFFR_TARGET_MID`, `TARGET_UPPER_SOFR` |
| Mixing timestamps | `WALCL` (Wed) − today's TGA | Fake Δ artifacts; the Wednesday snapshot rule (§4.2) exists specifically to prevent this |
| Treating `WALCL` as fresh | "Thursday morning's number" | **Wednesday** snapshot released Thursday: in Monday's brief it is 3+ days old; H.4.1 = event-driven refetch trigger |
| Negative xccy read as crashing | "Negative basis = sell EUR signal" | Basis is normally slightly negative. The signal is **sudden widening** from baseline, not the minus sign itself |
| Equating M2 with net liq | "M2 +3.8% ≈ liquidity up 3.8%" | Different animals: M2 is monthly, via bank deposit creation, slow; net liq = Fed/Treasury market cash, weekly-daily |
| Negative deficit read backward | "−5.8% = surplus?" | Series convention: minus = **deficit** of 5.8% of GDP |
| Panicking on any reserve drop | "WRESBAL down → sell everything" | Dropping while RRP is still large = drawer shuffling. What is scary: dropping **after** RRP is empty, especially alongside widening `SOFR−IORB` + SRF usage |
| One week = a trend | "+$45B once → EXPANDING, all-in" | Check multiple weeks + net-liquidity reversal anomaly; state labels can flip quickly around tax/spending dates |

---

## 6. Specific linkages per instrument

### 6.1 General philosophy

Block E is the pillar closest to the mechanics of "money chasing assets". Rule of thumb: **net liq sets the big wind; funding stress sets the storms; fiscal sets the climate.**

### 6.2 Implications table

| Instrument | Main channel from Block E | How to use |
|---|---|---|
| **`BTC`** | **Most sensitive across the whole book**: net liquidity is the "driver of `BTC` & risk". Water rises → greedy cash enters here first; water drains → with no cash flows, runs aground first | Net liq EXPANDING + healthy crypto funding (Block H: funding rates, ETF flows) = double confirmation; liquidity CONTRACTING = trim real exposure even if charts look good |
| **`XAUUSD`** | Three paths: (1) fiscal/debasement: −5.8% GDP deficit + $1.25T rising interest → term premium (Block A) → gold-friendly; (2) end of QT = funding panic = flight-to-quality; (3) abundant water = asset inflation | Wind tends to be friendly either way: almost every Block E state (flood or storm) is historically good for gold, only the speed differs. Sizing still comes from vol (Block F) |
| **`XAGUSD`** | Higher beta to the same story as gold + industrial side (risk-on) | EXPANDING = upside amplification; CONTRACTING = drops harder than gold: combine with Blocks D/F for sizing |
| **`HG1` / `XCUUSD`** | Copper = growth metal: abundant water + risk-on = demand; funding drain = drag | Use as risk-appetite confirmation, not a standalone signal (main driver stays Block D China) |
| **`US100`/`500`/`30`** | Classic risk assets: EXPANDING = upward bias, especially `US100` (greediest for liquidity); funding stress = multiple compression | When `SOFR−IORB` widens + xccy blows out: indices bias weak, `US100` pressured first |
| **`EURUSD` & majors** | **Xccy basis = dollar funding window**: basis blowing out negative = world paying up for dollars = USD bid → majors pressured: often before spot shows it | Watch xccy as early radar for dollar direction; confirm direction via Block A (`DTWEXBGS`, rate differentials, smile) |
| **`XAUEUR` / `XAGGBP` / crosses** | Two legs: global dollar liquidity (xccy) + local policy (Block A ESR/ECB path) | Crosses get interesting when dollar funding is tense while local stories are calm: leg divergence is the signal |
| **`DXY`** | End of QT & fiscal (interest burden) = structural dollar drag; funding panic = short-term dollar spike | Separate short-term push (stress) from long-term drag (fiscal debasement): they can point in opposite directions |
| **Stablecoin/`BTC` native** | Cross-check stablecoin supply (Block H) vs net liq: dollar liquidity vs crypto-native liquidity | Both rising = confluence; diverging = investigate before trusting a "liquidity" narrative |

### 6.3 Practical checklist before a swing entry (using Block E alone)

1. **Weekly net liq Δ + contributing components.** Rising from `WALCL` (true easing) ≠ rising from falling TGA (neutral) ≠ rising from draining RRP (good, but a countdown: buffer shrinking).
2. **Reserves position & RRP status.** Thick RRP = safe slack; RRP empty → immediately check the alarm trio: `SOFR−IORB`, `SOFR_TARGET_LOWER`, SRF take-up (§4.5).
3. **Xccy basis.** Widening past 4bp = global dollar funding tightening → caution on majors & risk assets, brace for USD bid.
4. **Fiscal for narrative only.** Deficits & interest do not change overnight: use for multi-week to multi-month conviction on gold/dollar, never for daily entry timing.

---

## 7. What can go wrong: degradation, data quality, limitations

### 7.0 Block E verification gates

- **Net-liq vs `WRESBAL`+ identity** (reserves + currency in circulation + small liabilities): consistent every week.
- **ΣΔSOMA per-CUSIP ≈ `ΔWALCL` (±$15B)**: daily reconciliation gate.
- **3-era TGA with no gap > 5 business days**: label stitching tested.
- **Verified anchor**: TGA = 950,804 @ 2026-08-27: official data feed suddenly returning another value = drift alarm, not "new data".
- **Computed xccy vs official tool ±0.1bp** (fixture + live).
- Standard z/percentile spec: population σ, 5y window, min-obs 80% → `INSUFFICIENT`.

### 7.1 Degradation modes by source (and Block E is almost all T0)

| Dead source | Official degradation mode |
|---|---|
| **FRED** | `WALCL`/`WRESBAL`/`M2SL`/fiscal series stale → freshness flag, **never silently substituted**; TGA stays live from fiscaldata; RRP has dual path (FRED `RRPONTSYD` ↔ NY Fed propositions API: watch unit trap) |
| **fiscaldata DTS** | TGA falls back to secondary `WTREGEN` (FRED, weekly Wednesday): net liq loses daily resolution, reverts to weekly mode; flag in brief |
| **NY Fed API** | SRF/ON-RRP/SOMA-per-CUSIP/percentiles lost → QT roll-off falls back to `ΔWALCL` (less precise, identity tolerance loosened & noted); end-of-QT alarm weakens to `SOFR−IORB` only |
| **EODHD** | Funding-stress spreads lost → funding trio stays live from `SOFR−IORB` (FRED) + NY Fed percentiles |
| **CME public feed** | SR3/ESR/6E settlements dead → **computed xccy dies** (SR3/ESR lack a consistent Yahoo substitute) → fallback = QuikStrike XCCY view (roles swap: cross-check becomes primary, frequency drops to weekly) |
| **QuikStrike view** | Weekly xccy cross-check lost → computed stays primary (raw+derived philosophy: independent of web tools) |

### 7.2 Data quality & operational traps

- **Revisions**: `WALCL` & `M2SL` are in the weekly ALFRED vintage job: revisions enter as new rows, never overwriting (append-only raw).
- **Structural delay**: `WALCL`/`WRESBAL` Wednesday snapshot released Thursday; M2 monthly; fiscal annual/quarterly: brief lines always read the freshest officially available data, not the freshest event.
- **Young ESR** → xccy = snapshots starting at build day; **medium-term backtesting limited**: recorded as an official depth exception.
- **Depth coverage**: `WALCL` 2002+, TGA-DTS 2005+, RRP 2013/2015: full 10-year net liq is covered; xccy is not.
- **NY Fed endpoints without `.json` suffix = 400**: syntactic trap that looks like a "dead source".
- **Primary Dealer (1,539 series)** optional & episodic: never make it a routine brief dependency.

### 7.3 Conceptual limitations (worth challenging)

1. **Net liquidity is not a `BTC` crystal ball.** The water→asset link was strongest in the 2020–2022 flood; its structure shifted when the RRP drawer entered play (why RRP is subtracted now even though people used to ignore it). The system uses Δ + state + reversal anomalies, not rigid regression: and everything can be recomputed from raw if calibration changes.
2. **Nobody knows the exact "reserves thinning" threshold.** Even the Fed was caught off guard in 2019; there is no magic number. That is why the design uses a **tiered alarm system** (`SOFR−IORB` → percentiles → SRF), not a single threshold.
3. **Xccy is EUR/USD only**: the official tool lacks JPY/CHF (yen basis is a famous classic stress barometer). This is a consequence of reproducing it from available CME futures; future expansion needs another source.
4. **Fiscal is the slowest series of all**: narrative channel, not timing; never use it to justify a daily entry.
5. **Block E weight 0.15 is a v1 design choice** (calibrations can change). Case for raising it: money is the single fuel for risk assets. Case for keeping it: signals are weekly and often lag funding stress (already captured in Block F).

---

*Educational guide. Any number chain in the brief can be traced with: the ΦARK WATCH L1→L4 provenance inspector / the ΦARK WATCH L1→L4 provenance inspector.*
