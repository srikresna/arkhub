---
title: "Block F: Stress, Volatility & Sentiment (Explained from Zero)"
description: "Zero-to-one macro education guide (06-block-f-stress-vol-sentiment) explaining indicator structure and ΦARK WATCH models."
sidebar:
  order: 7
---

:::note[Curriculum Note]
This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 14-Asset IMPACT Matrix, and Layers 1B & 2B), see the Active Models & Formulas section.
:::

> Part of the macro foundations curriculum educational series. Intended for retail swing traders (days–weeks) in XAU/XAG/XPT/XCU, BTC/ETH, US100/500/30, EURUSD & majors, and DXY.
> Technical references: [methodology specification](../methodology specification) §6 (Block F), §0 (principles), §11 (composite signal), §19.4 (CVOL); [methodology specification](../methodology specification) §3 (Block F transforms), §8 (upstream-to-downstream exploration).
> All sample figures marked **(Aug 2026 sample value)** are taken directly from the spec: not made-up illustrations.

---

## 1. Why This Block Exists

Other blocks in this engine answer "what is the state of the economy." Block F answers three questions of a different nature:

1. **How scared is the market?** (stress): credit, funding, CDS.
2. **How much vibration does the market expect?** (volatility): this determines **your position size**.
3. **What is the market's mood right now?** (sentiment): usually read contrarian: euphoria = caution, panic = often a buying point.

**Hospital analogy.** Imagine the market as a patient. Blocks A–E are organ lab results: heart (Fed policy), blood pressure (yields), lungs (liquidity). Block F is the **heart-rate monitor + blood-pressure cuff + the patient's face**: not a diagnosis of the disease, but the *current* condition: whether the patient is panicking, overly calm, or grimacing. A healthy patient can suddenly panic, and a sick patient can appear calm because they are sedated. This monitor changes fastest: often *before* the lab results come back.

**Why it matters for you specifically:**

- All of your instruments move in two broad "modes": **risk-on** (people dare to take risk: equities & BTC rise, gold loses shine) and **risk-off** (people seek safety: gold rises, equities & BTC are pressured). Block F is the most direct mode detector. Correlations across your instruments shift with this mode: during high stress, "diversification" between BTC and US500 can evaporate because both fall together.
- **Volatility = raw material for sizing.** Not "whether price will go up or down," but "how big of a swing is expected." Silver vol is ~2x gold vol **(Aug 2026 sample value: SIVL 45.9 vs. GCVL ~24.0)**: meaning a silver position must be roughly half the size of a gold position for the same risk. This is explained in full in §6.
- Block F carries a **15% weight** in the regime score (official weights §11: A.20, B.20, C.15, D.15, E.15, **F.15**). When stress spikes, the score can flip from risk-on to risk-off even if fundamentals haven't changed.

---

## 2. Glossary of Block F Terms

| Term | Plain-English Meaning | Why It Matters to You |
|---|---|---|
| **Credit spread** | Interest rate gap between corporate bonds and US government bonds = "default insurance premium." Riskier companies must pay higher interest; that gap is the spread. | The market's finest barometer of courage. Widening fast = market starting to fear corporate defaults. |
| **HY (high yield) / "junk"** | Low-credit-rating corporate bonds: borrowers with "irregular income, unverified finances." Their insurance premium is expensive and sensitive. | HY is the first part of the market to panic. Early risk-off signal. |
| **IG (investment grade)** | High-credit-rating corporate bonds: "salaried borrowers, credible institutions." Spreads are stickier. | IG vs. HY divergence is informative: if HY widens while IG doesn't, panic is local; if both widen, panic is systemic. |
| **OAS (option-adjusted spread)** | A method of computing spreads that "purifies" bonds with embedded options. Technical: just know this is the BAML calculation standard. | Ensures HY/IG spread numbers are comparable consistently over time. |
| **NFCI** | Chicago Fed National Financial Conditions Index: a composite of many measures (rates, spreads, dollar, etc.; often cited as ~100 indicators: *general context, not a spec number*) in one figure. Negative = loose conditions, positive = tight. | "Report card average" of the entire financial system, free and official. Example: **NFCI −0.57 = loose (Aug 2026 sample value)**. |
| **CMDI** | Corporate Market Distress Index built by the NY Fed: a corporate credit market distress indicator, read on a 0–1 probability-like scale (*general context, not from spec*). Has market/IG/HY variants. | **Leading** companion to **lagging** BAML spreads. Lifts before bond prices actually fall. |
| **Sovereign CDS (credit default swap)** | Sovereign default insurance. If the insurance premium on US debt rises = the market is starting to question US finances. | Fiscal tail risk. Rising US CDS usually aligns with the "debasement trade": a positive narrative for gold. |
| **VIX** | S&P 500 implied volatility index from option prices = "the price of insurance against stocks plunging over the next 30 days." Rising = expensive insurance = fear. | Equity vol regime; spills over into BTC & risk assets. |
| **Implied volatility (implied vol)** | Vibration that *real money is betting on* in the options market: not past vibration. | More forward-looking than historical vol: the options market buys "information" about upcoming events. |
| **Vol term structure** | Shape of the insurance curve: 30-day premium (VIX) vs. 90-day (VIX3M/VXV) vs. 9-day (VIX9D) vs. 6-month (VIX6M). | Curve shape = psychology: momentary panic or structural calm. |
| **Contango** | Normal condition: long-term insurance costs more than short-term (VIX < VXV). Just as 90-day travel insurance costs more than 30-day: more time, more risk covered. | Normal backdrop; the market is "pricing time." |
| **Backwardation** | Abnormal: 30-day premium IS MORE EXPENSIVE than 90-day (VIX > VXV). People are panicking and need protection NOW, regardless of tomorrow. | One of the system's official **alarm anomalies** (§11.5). Often appears at selling climaxes. |
| **VXN** | "The Nasdaq-100's VIX": implied vol of the US100 index. | Its raw level is structurally always > VIX (Nasdaq is inherently more "nervous"): hence used as the **VXN/VIX ratio** (see §4). |
| **GVZ** | Gold implied vol index (CBOE, from GLD gold ETF options). | Gold vol regime → directly determines XAUUSD sizing. |
| **OVX** | Oil implied vol index. | Energy event risk: headline inflation channel (Block C). Example: **OVX 46 (Aug 2026 sample value)** → "watch energy." |
| **CVOL** | CME's implied vol index for futures: covering **metals (GCVL gold, SIVL silver, HGVL copper, POVL platinum), FX majors, energy, rates**. Plus a full suite: atm, **skew**, upvar/dnvar, convexity. | **Implied vol for silver/copper/platinum does not exist in any free source other than this**: the main reason the CME backdoor is retained. |
| **Skew** | Price difference between upside options vs. downside options. In metals, expensive calls = someone is rushing to hedge/price an UPSIDE move. | Squeeze/rally "tell" (spec §6 wording): one-sided upside demand before price moves. |
| **Upvar / dnvar / convexity** | Vol variation when the market rises vs. falls; convexity = curvature of option pricing. Advanced details of the CVOL suite. | Complements skew analysis; stored in the `cvol_snapshots` table. |
| **MOVE (proxy)** | "The bond market's VIX": yield volatility. Our version = **self-computed proxy** from 10Y yield vibration (formula §4). | Rates vol = policy uncertainty; rising is usually gold-friendly, pressuring growth stocks. |
| **Put/call ratio** | Ratio of option volume "buying downside insurance" (put) vs. "upside tickets" (call). | Sentiment. Extreme low = euphoria (everyone buying upside tickets); extreme high = capitulation. |
| **Fear & Greed (CNN)** | 0–100 score from ~7 components (momentum, price strength, breadth, put/call, vol, junk bond demand, safe haven). | Quick mood barometer; gray source: can go down (see §7). |
| **Percentile** | Position of today's value in the ranking of the last 5 years. 8th percentile = only 8% of the time in 5 years was it lower than this. | Block F's standard tool: **more important than raw level** (why: see §4.1). |
| **Z-score** | Distance of a value from its mean, measured in "standard deviation" units. z=+2 = two normal-vibration units above the mean. | Common language across all regime score pillars. |
| **Notional** | Total value of a position (number of contracts × unit price): "how much money is actually exposed to market movement." | Keyword in the §6.1 sizing formula: `notional XAG ≈ ½ notional XAU` for equal risk. |
| **Flight-to-quality** | "Running to safe assets": when scared, capital moves out of risky assets (stocks, junk credit) into Treasuries/gold. | Why high stress often acts as a tailwind for gold (§6.2). |
| **Debasement (trade)** | Bet that large debt/deficits will erode long-term currency value → buy gold. | Narrative behind rising US CDS + rising term premium → gold-friendly (§6.2). |

---

## 3. Data Map: What, Who, When, Why, How to Read

Tier convention (model specification §0): T0 official institution · T1 paid subscription · T2 free market-data · T3 gray/backdoor. Overall fetch schedule: FRED 06:00 WIB; gray sources daily; brief 07:00 WIB (model specification §13).

### 3.1 Credit & Systemic Stress

| Series | What It Actually Is | Publisher & Schedule | Why Chosen (Rejected Alternatives) | How to Read the Numbers |
|---|---|---|---|---|
| `BAMLH0A0HYM2`: HY spread | US junk bond yield minus Treasury, OAS, daily | Calculated by ICE BofA (formerly Bank of America Merrill Lynch); FRED loads daily after US session close (T0) | Industry standard, long history, official | **5y percentile, not raw level** (§4.1). Example: **HY 263bps = 8th percentile (Aug 2026 sample value)** → market is very complacent |
| `BAMLC0A0CM`: IG spread | Same for investment-grade corporates | Same (T0) | Complements HY | Compare with HY: divergence = local vs. systemic panic |
| `NFCI` | Composite financial conditions indicator (often cited ~100: *general context, not spec number*) | Chicago Fed, weekly (T0) | Single central-bank-built figure: hard to beat | Negative = loose. Example: **−0.57 = loose (Aug 2026 sample value)** |
| CMDI (EODHD `/credit-risk/corporate/cmdi`) | NY Fed's corporate credit distress indicator (0–1 probability-like scale: *general context, not from spec*); market/IG/HY variants | NY Fed, **weekly**, 1,129 weeks of history; fetched via EODHD (T1) | **Not on FRED**: EODHD is the only clean path (audit finding §16); leading, complements lagging BAML | Level + weekly Δ; **IG-vs-HY divergence itself is informative** (spec §6 wording) |
| US sovereign CDS (EODHD `/credit-risk/sovereign/cds-spreads`) | US debt default insurance premium | EODHD, daily (T1) | Fiscal tail risk not covered by BAML/NFCI | Spread + Δ; uptrend = debasement narrative → gold-friendly |

### 3.2 Equity Volatility

| Series | What | Publisher & Schedule | Why Chosen | How to Read |
|---|---|---|---|---|
| `VIXCLS`: VIX | 30-day SPX implied vol | Calculated by CBOE (real-time); FRED loads daily close; secondary TradingView (T0 → T2) | Global standard | Level + **percentile**; >30 generally panic, <13 complacent: but always read the percentile |
| `VXVCLS`: VIX3M | 3-month implied vol. **Spec note: VXV = VIX3M is ONE series: do not register twice** | FRED, daily (T0) | Long leg of term structure | Compared against VIX: `VIX < VXV` = contango (normal); `VIX > VXV` = **backwardation = alarm anomaly (§11.5)** |
| VIX9D, VIX6M | Short & long ends of the curve | CBOE CSV from `cdn.cboe.com` (T0). Note §18.5: VIX1D is not on FRED: CDN only | Completes the curve into 9D/30D/3M/6M ratios | "Fully inverted" curve = acute panic |
| `VXNCLS`: VXN | Nasdaq-100 implied vol | FRED, daily (T0) | US100 vol | **DO NOT read its level directly**: VXN is structurally always above VIX. Used as the **VXN/VIX RATIO** compared to that ratio's own history (self-z). Ratio at high percentile = Nasdaq relatively more feared → tilt US500 over US100. Example: **ratio at 80th percentile → US500 > US100 (Aug 2026 sample value, brief line §14)** |

### 3.3 Commodity Volatility: Heart of This Block for Your Instruments

| Series | What | Publisher & Schedule | Why Chosen | How to Read |
|---|---|---|---|---|
| `GVZCLS`: GVZ | Gold implied vol (from GLD options) | FRED, daily (T0) | Long history for gold z | **Percentile → sizing**. Example: **"GVZ 75th percentile → small sizing" (spec §6 sample phrasing)** |
| `OVXCLS`: OVX | Oil implied vol | FRED, daily (T0) | Energy event risk → CPI channel | Flag; example: **OVX 46 = extreme percentile → "watch energy" (Aug 2026 sample value)** |
| **CVOL suite** (CME backdoor `GET /services/cvol?symbol=GCVL,SIVL,HGVL,POVL,MVL,EUVL,GBVL,JPVL,ADVL,CAVL,FXVL,CLVL,NGVL,TYVL,USVL,SRVL`) | Futures implied vol: metals (GCVL gold, SIVL silver, HGVL copper, POVL platinum, MVL), FX majors (EUVL/GBVL/JPVL/ADVL/CAVL, FXVL), energy (CLVL oil, NGVL gas), rates (TYVL 10Y, USVL 30Y, SRVL SOFR: in basis points). Suite per symbol: cvol, atm, **skew**, upvar, dnvar, convexity | CME, anonymous, **daily; fetch after 21:00 ET** (fixing from pre-clearing settlement published ≤21:00 ET → morning WIB fetch is safe). Tier T3 gray | **Non-gold metal vol (silver/copper/platinum) does not exist in any free source**: this is unique. Skew = squeeze/rally tell. Bonus: FX major vol (for EURUSD etc. stop distances) & bp-vol rates | **Aug 2026 sample values: SIVL silver 45.9 · HGVL copper 26.8 · POVL platinum 38.9 · GCVL ~24.0** (anchor F0: GCVL 23.9999 @ 2026-08-28). Cross-section across metals is directly valid: "silver vol 46 vs gold 24 → XAG sizing ½ XAU" |

### 3.4 Rates Volatility

| Series | What | Publisher | Why | How to Read |
|---|---|---|---|---|
| MOVE proxy (computed) | 10Y Treasury yield vol: `std(ΔDGS10, 20d) · √252 · 100` in bps: self-computed from FRED `DGS10` | Computed (T4); official MOVE index belongs to ICE = licensed/paid → rejected, proxy satisfies raw+derived principle (§0.4) | Rates vol = policy/fiscal uncertainty | Level + spike; spike = yields moving wildly |

### 3.5 Sentiment

| Series | What | Publisher & Schedule | Why Chosen | How to Read |
|---|---|---|---|---|
| Total put/call (`totalpc.csv`) & S&P-only (`spxpc.csv`) | Ratio of put vs. call volume | CBOE CDN, daily (T0) | Only sentiment source based on real options transactions; stays alive even if F&G dies | **Z-score**; extremes in either direction = contrarian indicator |
| CNN Fear & Greed | 0–100 composite score of ~7 components | CNN dataviz, daily; **stealth = gray, degradable (T3)** | Widely recognized mood barometer | 0–100; >75 greed / <25 fear as a rough guide to *hold back*, not an entry signal |

What is **not** used and why: FMP `/sentiments` was dropped in audit §16 (GLD proxy only, crypto silently removed from response); official CVOL history = paid DataMine license → replaced by self-built append-only data collector (§19.4); VX futures (VIX futures) are not on CME (owned by Cboe): not an issue since term structure is built from VIX/VXV indices alone.

---

## 4. Downstream-to-Upstream Logic: From Raw Numbers to Regime Score

The full chain can be traced end-to-end via the exploration command interface (`explore block F` → `explore series SYN:MOVE --trace` → down to historical observations + source freshness audit log, model specification §8).

### 4.1 Transform Concepts, Explained First

- **Percentile: why it's used instead of raw level.** "HY 263bps" says nothing without context: in a low-rate era 263bps could already be expensive, in a stress era it could be very cheap. What remains stably meaningful is its position in the 5-year ranking: **8th percentile** means "the market is more confident than 92% of the time over 5 years." Analogy: scoring 7 on an exam means nothing until you know the class median.
- **Z-score.** `(x − mean) / std_dev`: "how many 'deviations' from normal." Difference from percentile: z preserves distance (z 2.0 is more extreme than 1.2), while percentile is purely rank. Official spec (model specification §3): z is computed on **level**, **population** σ, **5-year window matching frequency** (daily = 1,260 trading days), **80% min-obs**: if data is insufficient, state = `INSUFFICIENT`, never a made-up number. Percentile = rank over the same window.
- **Ratio (VXN case).** Many series have structurally different "normal levels." VXN is always > VIX because Nasdaq is inherently more volatile: comparing their raw levels is like comparing a marathon runner's pulse to a weightlifter's while walking. Spec solution: compare **VXN/VIX against that ratio's own history** (ratio z). Rising ratio = fear concentrating on the growth/tech side.
- **Momentum** = N-trading-day direction of movement (for daily series). Used as a directional complement.
- **MOVE proxy arithmetic.** Take daily 10Y yield changes over 20 days → compute their standard deviation (average daily vibration) → annualize by `√252` (square-root-of-time rule: vibrations accumulate like a random walk, not linearly) → multiply by 100 into bps. Result: "10Y yield swings ±X bps over the next year if recent vibration persists."
- **Pillar average.** Pillar F = average z of its members (direction standardized: positive z = more stress), then enters the regime score with its weight.

**Detailed calculation example (mechanism; illustrative numbers)**: suppose HY spread over the last 5 years has a mean of 350bps and standard deviation of 110bps:
- Today HY = 263bps (real level from spec, Aug 2026 sample value) → `z = (263 − 350)/110 ≈ −0.79` → well below normal = very calm/complacent.
- Percentile: out of 1,260 trading days, only ~8% of days were lower → **8th percentile** (exact figure from the spec line "HY 263bps = 8th percentile").
- Notice both measures agree on direction, but z also tells you "how far" (−0.79 ≈ nearly one deviation), while percentile tells you "how rare."

**Term structure calculation example (mechanism illustration):**
- Normal condition (contango): VIX 16, VXV 18 → VIX/VXV ratio ≈ 0.89 < 1 → 30-day premium is cheaper than 90-day: healthy, time is priced fairly.
- Stress (backwardation): VIX 27, VXV 22 → ratio ≈ 1.23 > 1 → this month's insurance is more expensive than 3 months' = the market is buying panic *right now*. This triggers the §11.5 anomaly.

### 4.2 Pipeline per Group (per Block F Transform Spec, model specification §3)

1. **Credit**: HY & IG → 5y z + percentile; CMDI level+Δ (leading); CDS spread+Δ. Official anomaly §11.5: **"Extreme HY percentile"** triggers an alert in both directions (too tight = complacent; too wide = distress).
2. **VIX family**: VIX → level+percentile; **VIX/VXV term structure → contango/backwardation state** (backwardation = §11.5 alarm anomaly); VIX9D/VIX6M complete the curve as ratios; VXN → **VXN/VIX ratio → self-z → percentile**.
3. **Commodity vol**: GVZ & OVX → percentile (long FRED history). CVOL → see interim rules below.
4. **MOVE proxy**: §3.4 formula → level + spike detection. Official test: spot-check against published MOVE & percentile vs. scipy (gate F3).
5. **Put/call → z-score. F&G → 0–100 score as-is.**

### 4.3 Interim CVOL Rules (v1.4 Decision, Important to Understand)

CVOL **has no history** (the date parameter is silently ignored by the data feed; history = paid DataMine product). Consequences:

- **First year**: display **raw level** + **relative percentile across CVOL symbols** (cross-section: SIVL vs. GCVL vs. POVL vs. HGVL compared against each other: valid without history because units match).
- **After ±1 year of self-collected data** (append-only data collector starts from day one of build; missed fetch days = **permanently lost**) → each symbol's own z/percentile is activated.
- **GVZCLS remains the historical gold primary**: GCVL and GVZ differ in construction (futures vs. ETF options), so **each is z-scored against its own history; never mix them**.
- **Structural breaks recorded in registry**: GCVL/SIVL changed tenor-group Mar 2026; MVL composition changed Nov 2025 → **z window resets at the break date** (mixing before/after a break = comparing apples to oranges).

### 4.4 From Pillar to Regime Score

Official §11 formula: `regime score (−2…+2) = Σ (pillar_weight × z̄_pillar)`; state flips at ±0.5. Block F weight **0.15**.

Arithmetic illustration (made-up numbers for mechanism, not spec figures): if Block F's average z moves from 0 to +1.0 (stress rises one deviation), the composite score moves 0.15 toward risk-off. Big? Not by itself. But Block F is often the one that moves *first* and *in unison* (all its members rise together during panic), so its real contribution at critical moments feels larger than its weight. Sample brief display **(Aug 2026 sample line)**: `Stress=CALM (HY p8)`: pillar state named + key figure.

---

## 5. Reading Block F Lines in the Brief + Misreading Traps

Block F lines in the §14 sample brief **(Aug 2026 sample values)**:

```text
Pillar : ... Stress=CALM (HY p8)
Inflation=COOLING (WTI 83.9 calm, OVX 46 high → watch)
• US500>US100 (VXN/VIX ratio 80th percentile)
• XCUUSD : China PMI 49.8 thin: neutral
Anomaly: OVX 46 extreme percentile: monitor energy
```

How to read the example above: credit stress is calm (HY at just 8th percentile → risk-on is running, but the market "forgot its seatbelt"); high OVX = energy-specific jitters (inflation channel: monitor headline CPI); fear is concentrated in Nasdaq (VXN/VIX ratio 80th percentile) → relatively safer in US500.

**Common misreading traps:**

| Trap | Wrong Reading | Correct Reading |
|---|---|---|
| Low percentile = safe | "HY 8th percentile, great, relax" | Low percentile = **complacent**: insurance is cheap right as fuel for a shock piles up. Read as "risk-on BUT shock-vulnerable," not "safe" |
| VXN level vs. VIX | "VXN 28 > VIX 18 → sell Nasdaq" | VXN is structurally always > VIX. Only the **VXN/VIX ratio vs. its own history** is meaningful |
| Double-counting VXV | Adding VIX3M and VXV as two series | **The exact same series** (spec §6): doubling = double-weighting the pillar |
| Reading backwardation too late | Waiting for tomorrow's brief | Inverted term structure often lasts only hours–days; this is a *real-time-ish* anomaly |
| Mixing GCVL vs. GVZ | "GVZ 24, GCVL 24, just merge their z" | Different construction: z-score each against its own history (§4.3) |
| Z-scoring CVOL in year one | "SIVL z +1.5" | No history yet: only level & cross-section across symbols until ±1 year of self-collected data |
| Reading put/call literally | "Put/call rising = market will definitely fall" | Extreme highs actually often mark *bottoms* (capitulation). This is a contrarian tool |
| F&G as entry signal | "Greed 80 → short now" | Slow composite score biased by momentum; useful for holding back during euphoria, not timing |
| Treating MOVE as official index | "MOVE 110 (ICE)" | This is a **computed proxy**: close to, but not identical to, the licensed index |
| Treating raw CVOL as official close | "SIVL 45.9 = yesterday's official close" | The data feed returns the **last live print snapshot**, not the official EOD fixing (spec §19.4) |

---

## 6. Specific Relevance per Instrument

### 6.1 Vol → Sizing: The Most Practical Relationship in This Entire Block

Principle: **position risk ≈ size × volatility**. If target risk per position is constant, then `size ∝ 1/vol`. Analogy: potholed road = slow the car down; smooth road = can step on the gas. Implied vol is the options market's "pothole map": and the options market bets real money, so its map is worth following.

Concrete example from spec numbers **(Aug 2026 sample values)**:

- Gold vol (GCVL/GVZ) ~**24**% annualized → daily vibration roughly `24/√252 ≈ 1.5%` per day.
- Silver vol (SIVL) **45.9**% → `≈ 2.9%` per day: nearly **2x** gold.
- Thus for equal risk: `notional XAG ≈ notional XAU × (24/45.9) ≈ half`. Exact spec line: **"silver vol 46 vs gold 24 → XAG sizing ½ XAU"**.
- Another spec phrasing example: **"GVZ 75th percentile → small sizing"**: even without comparing across metals, gold vol sitting in the top quartile of its own history is reason enough to shrink XAUUSD position size.

This is also the reason for stop-loss ratios: sensible stop distance ~ proportional to vol: 2x vol = 2x wider stop = ½ position size so the capital at risk stays the same.

### 6.2 Directional Implications Table

| Instrument | Main Channel from Block F | How to Use |
|---|---|---|
| **XAUUSD** | Stress (HY/VIX spike) → flight-to-quality → bid. MOVE spike → policy uncertainty → gold-friendly. US CDS rising → debasement → gold-friendly. GVZ/GCVL → sizing | High stress = upside tailwind; BUT vol is also high → small position with wide stop, not large |
| **XAGUSD** | Same direction as gold, ~1.5–2x beta amplification *(general context, not from spec: ~2x vol verified via SIVL 45.9 vs. GCVL ~24)*. CVOL skew = squeeze tell | Sizing ±½ XAU; expensive call skew = watch for vertical upside moves (don't be naked short in a squeeze) |
| **XPTUSD** | POVL 38.9 **(Aug 2026 sample value)**: platinum vol is wilder than gold | Proportionally smaller sizing still; platinum also carries an industrial side (risk-off chokes demand) |
| **XCUUSD** | Copper = "growth" metal: widening HY / rising NFCI = bad news on demand side | Rising stress = downside bias for XCU; combine with Block D (China PMI, §4) & COMEX stocks (Block H) |
| **BTC/ETH** | Full risk-on asset: VIX backwardation + HY spike historically press BTC. Crypto-specific sentiment (funding, crypto F&G) lives in Block H: CNN F&G in Block F is general market sentiment | Systemic stress = shrink/cover; do not apply CNN F&G literally to crypto |
| **US100/500/30** | VIX & percentile = index sizing. **VXN/VIX ratio 80th percentile → US500 > US100** (spec line example) | When ratio is high: rotate into US500/US30, reduce US100 |
| **EURUSD & majors** | Risk-off → USD sought (dollar up, majors down: linked to Block A "dollar smile"). FX CVOL (EUVL/GBVL/JPVL/ADVL etc.) = stop distance & sizing per pair | Rising FX vol = widen stops/shrink positions; direction read via dollar (Block A) |
| **XAUEUR / XAGGBP / crosses** | Metal cross = combination of two legs: metal vol (CVOL/GVZ) + FX leg vol (FX CVOL) | Euro-area stress doesn't show up in VIX: check EUVL & ECB leg (Block A); synthetic XAGGBP uses GBPUSD (§10) |
| **DXY** | Dollar is global "insurance": rising stress = USD bid | Cross-check majors direction; DXY positioning in Block G |

### 6.3 Practical Checklist Before a Swing Entry (Using Block F Alone)

1. **Check sizing first, then direction.** What is this instrument's vol percentile (GVZ/SIVL/POVL/HGVL or VIX/EUVL)? Top quartile → automatically smaller position, wider stop. Low percentile → market may be too calm; don't get blindsided by a shock (also check HY percentile).
2. **Check mode.** `VIX < VXV`? HY not surging? → risk-on mode running: bias generally friendly to BTC/indices, neutral-heavy for gold. `VIX > VXV` or HY jumping percentiles in days → risk-off mode: gold benefits directionally, but high vol = small size.
3. **Check index relative value.** VXN/VIX ratio at high percentile → rotate US500/US30 over US100 (spec line: "US500>US100").
4. **Check skew if trading silver/platinum.** Relatively expensive calls (rising skew) = options market is bracing for a vertical move: don't be caught short in a squeeze, and recognize stops may get swept first.
5. **Do not use F&G/put/call for entry timing**: use them to exercise restraint during euphoria ("everyone is already in") and recognize capitulation.

---

## 7. What Can Go Wrong: Degradation, Data Quality, Limitations

### 7.0 Block F Specific Test Gates (from model specification)

Before Block F numbers are trusted, the pipeline must pass official tests (gate F3):

- **MOVE proxy spot-check** against published MOVE index: ensures the proxy doesn't drift from the real-world reference.
- **Percentile vs. scipy**: pipeline percentiles must match standard statistical libraries identically (anti-ranking-bug).
- **Shared z-score/percentile automated verification checks** (model specification §3 common spec): population σ, 5y window, 80% min-obs → `INSUFFICIENT`.
- **Golden anchor** (gate F0): locked value from research: e.g., **GCVL = 23.9999 @ 2026-08-28**: a official data feed suddenly returning another value = drift alarm, not "new data."

### 7.1 Degradation Modes per Source (Principle §0.3: All Gray Sources Degradable)

| Dead Source | Official Degradation Mode |
|---|---|
| **Fear & Greed (CNN stealth)** | Sentiment line **omitted from brief**: CBOE put/call remains displayed (explicit §11.4 rule) |
| **CVOL (CME backdoor)** | Non-gold metal vol becomes "N/A": **no free replacement** (reason this data feed is kept despite being gray); FRED GVZ/OVX remain live; column marked stale, not silently blanked |
| **TradingView (VIX secondary)** | Primary FRED (T0) remains sufficient: official single-source is permitted provided freshness check is active (§0.1–0.2) |
| **CBOE CDN** | VIX9D/VIX6M & put/call lost → incomplete vol curve; core VIX/VXV remain from FRED |
| **EODHD** | CMDI & CDS lost → credit left with BAML/NFCI family (FRED) |
| **FRED (DGS10 for MOVE)** | Curve failover: FMP `/stable/treasury-rates` / Treasury par XML (§16, §18.3) |

### 7.2 Data Quality & Operational Traps

- **CVOL without history & permanent gaps**: append-only data collector; missed fetch day = lost forever (§17 retention logic). Gap >3 trading days = alarm. Snapshot ≠ official fixing; date parameter is silently ignored: never attempt to "historical coverage."
- **CVOL structural breaks** (tenor-group Mar 2026, MVL Nov 2025): z must be reset at break date; forgetting = bogus z.
- **Fixing vs. brief**: CVOL publishes ≤21:00 ET (= ±08:00 WIB morning during EDT): morning brief line uses the latest final session fixing, which can be T-1 for this component. Normal, not a bug. This statement and the "snapshot, not official close" trap in §5 describe TWO different concepts, not a contradiction: the data feed always returns the latest live print snapshot whenever queried (that's the §5 trap for intraday users); because our data collector only runs AFTER the ≤21:00 ET fixing is published, the captured snapshot happens to be that session's final fixing: which is what the morning brief uses.
- **VIX on short days/Fridays** and post-holidays: thin options sample, numbers can be wild: percentiles help here.
- **Put/call shifts structurally** as institutional hedging habits evolve: rolling-window z is more trustworthy than absolute levels.
- **Composite F&G** blends components already used in other blocks (vol, put/call, junk bond demand): do not treat it as independent *additional* information over the pillars; better read as a "mood summary."
- **80% min-obs**: young series automatically enter `INSUFFICIENT` state: the brief honestly displays a gap rather than bogus numbers.

### 7.3 Conceptual Limitations (Which You Should Challenge If Found Lacking)

1. **Implied vol is not a directional forecast**: it measures swing width, not direction. The options market is notoriously bad at pricing complete regime shifts ("impossible" crashes arrive precisely when vol is low/complacent: that 8th percentile).
2. **Sentiment = discipline tool, not timing signal.** Extremes can persist for weeks longer than a trader's margin lasts.
3. **15% F weight is a design choice**: debatable (some schools rank credit spreads as the primary cycle indicator). v1 formula calibration is explicitly subject to change (§11), and all signals can be recomputed from raw (input component breakdown) if calibration is revised.
4. **First-year CVOL cross-section** compares metals against other CVOL symbols: valid, but cannot answer "is silver 46 high *by silver's own history*." For that, we must wait ±1 year for self-accumulation.

---

*Educational document; technical truth refers to model specification v1.4 §6/§19.4 and model specification v1.1 §3. Any number's chain in the brief can be traced via the command interface exploration tool.*
