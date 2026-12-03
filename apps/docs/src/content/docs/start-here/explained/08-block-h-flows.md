---
title: "Block H: Flows & Crypto-Native (Educational Document)"
description: "Zero-to-one macro education guide (08-block-h-flows) explaining indicator structure and ΦARK WATCH models."
sidebar:
  order: 9
---

:::note[Curriculum Note]
This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 14-Asset IMPACT Matrix, and Layers 1B & 2B), see the Active Models & Formulas section.
:::

> Document family: macro foundations curriculum (upstream→downstream narrative explanation, for non-finance readers).
> Source of truth: [methodology specification](../methodology specification) v1.4 §8 (Block H) + §0 principles, §2/§6/§10 cross-links, §11 composite signals, §12–14 storage & schedule, §17–18 CME paths; [methodology specification](../methodology specification) v1.1 §0 tier taxonomy, §2 schema, §3 Block H transforms, §5 truth gates.
> If this document conflicts with the spec, **the spec is right**. In doubt = read the spec.

---

## 1. Why This Block Exists: "Price Is Up, BUT Who Is Buying?"

All blocks A–G treat the market like a doctor checking blood pressure: rates, inflation, growth, liquidity, vol, positioning. Block H asks a more fundamental question that retail often overlooks: **who is actually walking in and out of the door?**

Analogy: imagine a corner grocery store. The price on the board rises 2%. Naive question: "the store is booming!" Block H's question: "is the cashier busy or empty?" If the price rises while the cashier is empty: no new buyers: that rally is likely not genuine *demand*, but sellers pulling goods off the shelf (thinning supply), or shorts panicking to buy back (short-covering). A rally without new buyers is **fragile**: or conversely, it could mean the big buyer is quietly shopping at another store. Price tells you *how much*; flows tell you *who and how real*.

Block H answers three big questions:

1. **"Western" demand vs. "structural" bid (gold & silver).** Gold buyers fall into two major families: Western investors via ETFs (GLD/SLV) who buy and sell chasing price and macro narratives, and central banks (China/PBoC, etc.) buying for sovereign reserves: almost price-insensitive, buying every month no matter what. Since ~2022 this phenomenon is called the **decoupling era**: gold can rise *even* as real yields rise (whereas under the old theory, rising real yields = falling gold, because gold pays no interest and becomes less attractive). That divergence can only be read properly if we know central banks are actively buying: and that is Block H data.
2. **Crypto leverage temperature.** BTC/ETH prices on perpetual futures exchanges are set at the margin by leveraged (borrowed-money) traders. Block H measures that temperature: *funding rate* (who is paying "rent" to whom) and *open interest* (how many positions remain standing = fuel in the engine).
3. **Physical vs. paper tension (silver & copper).** XAGUSD and XCUUSD are metals whose markets can become "physically tight": warehouse stocks draining: long before price explodes. Block H monitors their warehouses directly (LBMA London for silver, COMEX New York for copper).

For crypto, Block H also has its own liquidity measure: **stablecoin supply**: the total balance of "electronic dollars" in the crypto world ready to buy. This is the cross-check partner of Block E's net liquidity (the tradfi side).

---

## 2. Glossary

| Term | Plain-English Meaning | Why It Matters to You |
|---|---|---|
| **ETF** (Exchange-Traded Fund) | A "locker" on an exchange holding gold/silver; 1 share of GLD ≈ a slice of gold in a vault. Buying the ETF = buying gold without shipping bars | Clear window into Western investor demand |
| **Holdings** | How many tonnes of gold are stored in that ETF's locker (GLD daily, SLV weekly) | Rising = Western money entering; falling = exiting |
| **Net flow** | Net money entering vs. leaving ETFs in a day (+$240M = $240 million more buying than selling) | "Marginal driver" of post-ETF BTC prices |
| **Creation/redemption** | Mechanism expanding/shrinking ETF share count to match demand: this is why holdings change | Changing holdings = changing demand, not ETF managers gambling |
| **Central bank (CB) buying** | Sovereign central banks buying gold for reserves (public mandate, not quick profit) | Buyers who don't panic when price dips = structural floor |
| **Decoupling** | Gold stops "obeying" real yields because CBs became the dominant buyer | Changes how you read Block B: rising RY isn't automatically gold-bearish |
| **WGC GDT** | World Gold Council: Gold Demand Trends, quarterly global gold demand report (including aggregate CB buying) | Official global CB figure, but delayed & revised |
| **SAFE / PBoC** | China's FX regulator & central bank; publishes monthly gold reserves | Detects China buying faster than WGC |
| **万盎司 (wan ounce)** | Unit in China's official XLSX: 1 万盎司 = 10,000 troy ounces = **0.311034768 tonnes** | Misreading the unit = off by ~3,000x (has happened, see §7) |
| **koz** | Kilo-ounce (1,000 troy ounces), LBMA silver data unit: 1 koz × 0.0311035 = 0.0311035 tonnes | Conversion must go through the unit registry, never ad-hoc math |
| **Troy ounce / tonne** | Precious metals weight units (1 ozt = 31.1035 grams). XAUUSD is price per troy ounce | Base unit of all numbers in this block |
| **TIC** | Treasury International Capital: "bank statement" of which country holds how much US debt | If foreigners pull funds → upward pressure on dollar / yields (DXY tail) |
| **Perpetual futures ("perp")** | Price-betting contracts with no expiry date, using borrowed funds (leverage) | 24-hour marginal price-setting market for BTC/ETH |
| **Funding rate** | 8-hourly "rent" between Longs and Shorts. Positive = Longs pay Shorts | Leverage thermometer: too positive = longs crowded & fragile |
| **Open interest (OI)** | Total contracts still standing (unclosed) | Fuel in the engine: large OI = moves can be explosive either way |
| **Long / Short** | Traders betting up / betting down | Basic vocabulary for reading funding & COT |
| **Crowded long** | Too many people piled into the same side (long) | Source of "tailwind BUT don't chase" in the brief |
| **Liquidation cascade** | Chain of forced position closures as price moves against them → pushing price even further | Why extreme funding = anomaly alert |
| **Squeeze / short squeeze** | Price explodes upward as shorts are forced to buy; can be triggered by physical supply tightening | Classic XAG/XCU scenario when warehouse stocks fall |
| **Contango / backwardation** | Futures curve: contango = future price > today (normal); backwardation = today is MOST expensive = people pay a premium for immediate goods | Backwardation + falling stocks = classic squeeze signal |
| **COMEX stocks** | Metal stocks in New York exchange warehouses (copper = product HG, id `438`) | Weekly/daily XCUUSD squeeze detection |
| **LBMA vault** | Wholesale silver vaults in London (London bullion market association) | Global silver stock: monthly, level + trend |
| **Stablecoin (USDT/USDC)** | Crypto coins pegged 1:1 to the dollar: the "e-wallet balance" of the crypto world | Ready-to-buy crypto-native liquidity |
| **Basis point (bps)** | 1 bps = 0.01%. Funding +0.01%/8h = +1 bps per 8 hours | Storage unit for funding in DB (`funding_bps`) |
| **ΔWoW** | Week-over-week change | Signal form for stablecoin supply |
| **Gray source** | Unofficial source (backdoor/scraping): allowed to use but must have a failure plan (§0.3 spec) | Farside & CME backdoor fall into this category |
| **Tradfi** | "Traditional finance": conventional finance (banks, exchanges, bonds), opposite of crypto-native | Comparison term: tradfi net-liquidity (Block E) vs. stablecoins (Block H) |
| **EOD** | End-of-day: closing/end-of-day value (not real-time) | System's standard storage form: funding is averaged to EOD, CME settlements are also EOD |

---

## 3. Data Map: Per Series

Reading convention: **the direction that matters** is always stated from the perspective of your instruments (XAUUSD, BTC, etc.).

### 3.1 GLD Holdings: "Western" Gold Demand Gauge

| Aspect | Details |
|---|---|
| What it actually is | Tonnes of gold in the GLD ETF (SPDR) vault, per day. Rises/falls via creation/redemption |
| Who & when | Official GLD website, historical archive XLSX (`historical-archive?product=gld`): daily, follows US exchange calendar |
| Why chosen | Official primary source from the issuer itself; single-source permitted since official institution **provided** freshness-check is active (§0.1). Alternative FMP `/sentiments` (GLD.US proxy) **dropped** in v1.4 audit: LOW quality, crypto silently removed from response |
| How to read | Read **Δ**, not level: gold up + GLD up = Western demand confirmation; **gold +1.2% while GLD flat = rally NOT from Western demand** (could be CB/Asia, could be short-covering). Small daily Δ = noise: trends and spikes matter |

Sample brief line (Aug 2026 sample value): `Flows: GLD +2.1t (confirmation)`: meaning that day gold price and holdings moved in the same direction, Western buyers were present.

### 3.2 SLV Holdings: Silver Version, Coarser

| Aspect | Details |
|---|---|
| What it actually is | Number of SLV shares outstanding: since 1 share = a slice of silver, shares outstanding ≈ holdings (in shares, not tonnes) |
| Who & when | Primary: FMP `/stable/shares-float?symbol=SLV` → `outstandingShares` field (sourced from SEC 10-Q filings); secondary: official iShares HTML. Practical frequency **weekly** (W) |
| data feed trap | The `shares-outstanding` field **does not exist** in that response: must use `outstandingShares`. (Found live, changelog v1.2) |
| How to read | Same as GLD but coarser resolution (weekly): only large changes are meaningful. Used to confirm Western silver demand, not as a trigger |

### 3.3 BTC & ETH ETF Net Flows: Crypto Marginal Driver

| Aspect | Details |
|---|---|
| What it actually is | Net money (buys−sells) entering/leaving all spot BTC (and ETH) ETFs per day, in millions of dollars |
| Who & when | Farside.co `/btc/` and `/eth/`: server-rendered HTML tables; updated daily. Summed into one net flow number per day |
| Why chosen | Farside = industry standard for this figure. But its status is **gray (T3)**: site sits behind Cloudflare |
| How to read | Large positive net flow = new institutional buyers (price support); large negative = distribution. Single-day figure = noise; multi-week accumulation/trend matters. Sample spec output (Aug 2026 sample value): `BTC ETF +$240M` |

Technical requirement (important for data collector): Farside **must be fetched using pengambilan data resmi + Chrome user-agent**: PowerShell IWR and httpx-h2 both hit Cloudflare 403. Backup if down: BitMEX / CoinGlass mirror, or brief line becomes `flow: N/A` (degradation mode §11.4).

### 3.4 Perp Funding Rate: Crypto Leverage Temperature

| Aspect | Details |
|---|---|
| What it actually is | In perpetual futures, every 8 hours the "unpopular side" pays the crowded side (mechanism keeping perp price tethered to spot). Positive funding = Longs pay Shorts = longs are hungrier |
| Who & when | Bybit `/v5/market/tickers`: **`fundingRate` and `openInterest` come back in ONE call** (`/funding/info` data feed is DEAD 404: do not use). Full history since ~2020 listing via `/v5/market/funding/history` (`endTime` cursor). Native 8h frequency → averaged to daily (EOD) in the system |
| Why chosen | Bybit one call for two signals; free long history for z-score calibration |
| How to read | Small positive = healthy normal. High positive = **long crowded → fragile** (not bullish!). Deep negative = short crowded (upside squeeze fuel). Sample brief (Aug 2026 sample value): `funding +0.01%/8h → long crowded`: +0.01%/8h is indeed just 1 bps (typical perp exchange baseline, still "healthy"), and the "long crowded" label there is NOT a claim of statistical extremity, rather the DIRECTION of tilt: positive funding = longs are paying = long side is more crowded (how crowded is measured separately). "Extreme" triggering the §11.5 anomaly alert is a z-score vs. its own history: a calibration parameter, not an absolute number |

Analogy: funding is like engine room temperature. The engine (price) can run at any temperature, but running hot too long = components (leveraged positions) are starved of oxygen: one bad headline, the engine stalls and everyone panics for the exit at once (liquidation cascade).

### 3.5 Open Interest: Squeeze Fuel

| Aspect | Details |
|---|---|
| What it actually is | Total value of contracts still open (unclosed/unsettled). Rising = new money entering bets; falling = positions closed |
| Who & when | Bybit `/v5/market/open-interest?intervalTime=1d` (200 rows/page, cursor): daily |
| How to read | Combined with price: price↑ + OI↑ = new bets backing upside (healthy trend); price↑ + OI↓ = short-covering (rising because shorts flee: weaker); price↓ + OI↑ = new shorts pressing; price↓ + OI↓ = unwinding/panic. High OI alone has no direction: it is **potential move amplitude** |

For metals, the same role is played by CME futures OI: see daily CME VOI companion (`oiDiff` per product, Block G/§18.1) and COT top-4 trader concentration columns (`conc_gross_le_4_tdr_*` for HG/GC, §18.3): both are COMEX "squeeze tells."

### 3.6 Stablecoin Supply: Crypto-Native Liquidity

| Aspect | Details |
|---|---|
| What it actually is | Total USDT+USDC (and peers) in circulation: the "dollar e-wallet balance" of the entire crypto world, ready to buy BTC/ETH anytime without waiting for bank wires |
| Who & when | DefiLlama `stablecoins.llama.fi/stablecoincharts/all`: total, **full history 2017-11→present in one response**; per-coin: `?stablecoin=1` (USDT) / `?stablecoin=2` (USDC). Daily |
| data feed trap | `asset=`/`coin=` parameters do not work: only `stablecoin=` |
| How to read | Rising (minting) = fresh money staged to enter crypto = liquidity tailwind; falling (redemption) = liquidity withdrawn. Signal used as **ΔWoW**. Sample spec output (Aug 2026 sample value): `USDT+USDC +$1.2B/w`. Second function: **cross-check** with Block E net-liquidity: if tradfi liquidity shrinks while stablecoins expand (or vice versa), that is divergence information |

### 3.7 Central Bank Gold: Quarterly WGC + Monthly PBoC

Two series, two roles:

| | WGC GDT (World Aggregate CB) | PBoC/SAFE (China Only) |
|---|---|---|
| What | Total central bank gold purchases across all countries, quarterly | Official Chinese gold reserves, monthly |
| Who & when | World Gold Council, Gold Demand Trends report 4×/year; **manual entry** via command interface with review prompt | SAFE `safe.gov.cn` (Official Reserve Assets) monthly XLSX; gold in 万盎司 |
| Conversion | Already tonnes | **× 0.311034768 = tonnes** (constant corrected 2026-08-30: previously a digit transcription error; mandatory unit-test vs. WGC figures) |
| Role | "Decoupling regime" element | Faster detection than WGC (monthly vs. quarterly) |

Real sample numbers from spec (Aug 2026 sample value): PBoC 2026 Jan–Jul **2,286 → 2,366 tonnes** (from ~2,286 tonnes to ~2,366 tonnes = **+~80 tonnes in 7 months**): brief output: `PBoC bought 7 consecutive months`. WGC narrative threshold: `CB >100t/q sustained` = decoupling regime remains alive (structural buyer >100 tonnes per quarter).

How to read for trading: this is **not** a daily entry signal. It is *weather conditions*: as long as CBs keep buying, (a) the historical gold↔real-yield correlation is suspect, (b) dips tend to find support. Official data = what is *reported*; buying through unofficial channels is invisible: so treat this as a lower bound, not the full figure.

### 3.8 TIC Foreign Holdings: Foreign Capital Flows into US Bonds

| Aspect | Details |
|---|---|
| What it actually is | Treasury record: how much US securities are held by foreign investors (which country, which type) |
| Who & when | `ticdata.treasury.gov/Publish/mfh.txt`: monthly (in practice released several weeks after the reported month) |
| Used for | Foreign financing: whether the world still wants to fund US deficits; **tail for DXY** |
| How to read | Read the *trend*, not single-month jumps: sustained decline = foreigners pulling money out of dollars → risk side for DXY and Treasury rates (Block E fiscal theme) |

### 3.9 Physical Copper: COMEX Stocks + Curve (XCUUSD Squeeze)

| Aspect | Details |
|---|---|
| What it actually is | Copper stocks in COMEX warehouses + futures curve shape. Draining stocks + backwardated curve = tight physical market |
| Who & when | **CME backdoor** path for product HG (product id `438`): W/D (weekly/daily) |
| Why not EODHD spot | EODHD spot XCUUSD is **stale** (stopped late June, §10): for prices we use `HG=F` futures (Yahoo) or FMP `historical-price-eod?symbol=HGUSD` (explicit `from/to` REQUIRED) |
| How to read | Sample spec output: `stocks down 5 weeks + backwardation` → squeeze-watch active for XCUUSD. Normal: routine stock fluctuations + contango curve |

Companions from other blocks to confirm a copper squeeze: OI (`voi_daily` `oiDiff`), COT HG top-4 trader concentration (§18.3), and HGVL implied vol from CVOL (Block F; Aug 2026 sample value: HGVL 26.8: spec: copper vol does not exist in any free source other than this).

### 3.10 LBMA Silver Vault: Global Silver Stocks (XAGUSD Squeeze)

| Aspect | Details |
|---|---|
| What it actually is | Total silver in London vaults (global silver wholesale hub): level + trend |
| Who & when | Monthly XLSX on LBMA CDN (`cdn.lbma.org.uk`), predictable filename pattern; **121 months of history Jul 2016→present**. Unit koz → tonnes (×0.0311035) |
| Implementation trap | Main site lbma.org.uk blocks PowerShell: **target CDN directly** |
| How to read | Multi-month downtrend = physical market tightening = fuel for silver squeeze narratives. Monthly & ±1 month lag: this is a *confirmer* for swing bias, not entry timing. More responsive companions: SIVL silver vol (Aug 2026 sample: 45.9 vs. gold ±24 → "XAG sizing ½ XAU") and CVOL skew (Block F) |

---

## 4. Downstream-to-Upstream Logic: From Raw Numbers to Brief Line

Transform concepts used by this block (all simple, explained first):

- **Δ (change)**: `today's value − yesterday's value`. GLD holdings, COMEX stocks, PBoC reserves: all read as changes, not levels. Analogy: what matters isn't how many liters of water are in the tank, but whether it's being filled or drained.
- **ΔWoW (weekly change)**: same but 7-day window; used for stablecoin supply so raw daily noise doesn't mislead.
- **Time-weighted average**: 8-hourly funding (3 points per day) averaged into one EOD number, **weighted by interval length**. Illustrative example: 00:00 +0.010%, 08:00 +0.012%, 16:00 +0.008% → EOD +0.010%. (Just like a GPA: grade × credit hours, summed, divided by total credits.)
- **Run-length / streak**: "down 5 consecutive weeks," "bought 7 consecutive months." Sustained direction is more informative than a single point.
- **Audited unit conversion**: all exotic units (万盎司, koz) are converted through a centralized unit registry with **automated verification checks against published WGC figures**, not constants re-typed by hand per official data feed. (Reason: historical bug where the PBoC constant was off by one digit.)
- **Z-score / percentile**: for "extreme" funding, today's figure is compared to its own historical distribution (`(x−mean)/σ`, standard 5y window matching frequency: model specification §3 common rule). Detail: extreme threshold = recorded calibration parameter, not a magic number.

Pipeline per series (model specification §3 Block H):

```
GLD XLSX              → Δtonnes ──┐
XAUUSD price (§10)    → Δprice  ──┴→ compare direction → CONFIRMATION / DENIAL label
Bybit tickers         → fundingRate 8h×3 → weighted average → EOD funding (bps)
Bybit tickers / OI    → openInterest → OI + Δ
Farside HTML          → parse table → btc_etf_musd, eth_etf_musd ($/day)
DefiLlama JSON        → total & USDT/USDC → ΔWoW
SAFE XLSX (万盎司)     → ×0.311034768 → tonnes → monthly Δ + buy streak  ┐
WGC GDT (manual command interface)  → tonnes/q ───────────────────────────────────────┴→ "CB-buying active" flag
LBMA CDN (koz)        → ×0.0311035 → tonnes → level + monthly trend
CME backdoor HG 438   → stocks + curve → XCU squeeze-watch
ticdata mfh.txt       → monthly trend → DXY tail
```

Data lives in two tables (§12 spec + §2 model specification):

- `flows_daily`: `date, gld_tonnes, slv_shares, btc_etf_musd, eth_etf_musd, funding_bps, oi_btc, oi_eth, stablecoin_usd`
- `flows_periodic`: `(period, kind[wgc_cb|pboc_gold|lbma_silver|tic], value_raw, unit_raw, factor, value, meta_json)`: raw + converted result stored together (raw+derived principle §0.4: derived is always recomputable)

**Contribution to regime score: read carefully:** the regime score formula (§11.1) weights only pillars **A–F** (A.20, B.20, C.15, D.15, E.15, F.15). Block H **has no direct weight** in the score. It has four roles:

1. **Anomalies & alerts (§11.5)**: "extreme funding rate" and "copper stocks drain" enter the alert list.
2. **Block B decoupling flag condition**: the gold↔real-yield divergence flag only fires if the correlation flips **and CB-buying is active** (evidence from Block H: WGC/PBoC).
3. **Confirmation/denial phrasing in the brief** (Flows line + instrument implication notes).
4. **Cross-block cross-checks**: stablecoins vs. net-liquidity (E); squeeze watch H ↔ COT concentration & OI (G) ↔ CVOL vol/skew (F).

So Block H = *verification lens*, not *score lever*. It alters how you weigh signals A–F, rather than adding points.

Fetch schedule (§13, WIB): **06:30** crypto-native flows (Farside/Bybit/DefiLlama: during EDT this is 19:30 prior day, capturing the closed US session); **daily (gray)**: GLD/funding/OI/stablecoins; PBoC/LBMA/WGC/TIC follow their release schedules (monthly/quarterly) with freshness-stamps: past schedule without update = marked stale, never used silently (§0.2).

### 4.1 Two Fictional Days, One Reading Exercise

All numbers below are practice illustrations (built from spec example patterns, not real days):

**Day A: CONFIRMATION (healthy):**
```text
XAUUSD +1.2%  |  GLD +2.1t  |  PBoC 7th consecutive buy month  |  RY 20d down
→ Read: buyers present in both families (Western + structural), aligned with Block B driver.
  Conviction rises. If COT positioning isn't crowded yet → strongest "follow trend" signal.
```

**Day B: DENIAL (suspect):**
```text
XAUUSD +1.2%  |  GLD −1.4t  |  BTC funding +0.09%/8h (extreme percentile)  |  RY 20d UP
→ Read: price rose but (a) Western investors actually exited, (b) real yields pushed back.
  If CBs are still buying → likely structural bid/short-covering: trend may continue,
  but WITHOUT flow support: this is the "wait for pullback / don't chase" scenario in the brief.
→ BTC: extreme percentile funding = §11.5 anomaly alert → small position size,
  prepare for sharp two-way cascade scenarios.
```

Notice the reading pattern is always three layers: **price → flows → who showed up**. Blocks A–G say "what are the conditions"; Block H says "does the move have passengers."

### 4.2 Links to Other Blocks (Quick Map)

| Neighbor Block | Connection Point |
|---|---|
| B: Real yield | Gold↔RY decoupling flag only fires if CB-buying is active (evidence from H) |
| E: Liquidity | Stablecoin ΔWoW vs. tradfi net-liquidity: agree = confluence; differ = divergence noted |
| F: Vol & stress | SIVL/HGVL/POVL + skew = fast confirmers for XAG/XCU squeeze-watch (slow H data) |
| G: Positioning | Daily VOI OI + COT top-4 concentration (HG/GC) = the "fuel & steering control" side of H's squeeze story |
| D: Non-US growth | Copper demand side (Caixin, USDCNY) modifies how serious draining COMEX stocks are |

---

## 5. How to Read Block H Lines in the Brief + Misreading Traps

Typical line in the brief (from §14 spec example, Aug 2026 sample date):

```text
Flows: GLD +2.1t (confirmation) | BTC ETF +$240M | funding +0.01% (long crowded)
...
• XAUUSD : tailwind (RY↓, dollar weakening) BUT crowded → wait for pullback
```

Read it in layers: (1) what macro says (Blocks A–F) → (2) what price says → (3) **what flows say** → (4) in sync or diverging? In the example above: XAUUSD has a two-pillar tailwind, but positioning (G) is crowded and GLD confirmation arrived: the brief advises waiting for a pullback, not chasing. That is the role of flows: raising/lowering conviction, not flipping direction.

**Common misreading traps:**

1. **"Flows enter the regime score": NO.** Score is A–F only. Flows line = context & alerts.
2. **"Negative ETF flow = gold bearish": too fast.** GLD is *Western* demand only. In fact, `gold up + GLD flat/down + CBs actively buying` = the hallmark of the decoupling era (structural bid invisible in ETF data). Divergence = information, not always a contradiction where one side must "win."
3. **"High funding = bullish": OPPOSITE.** High positive funding = long crowded = upside positions are packed with passengers = fragile to a cascade. Small-positive healthy funding is what you want.
4. **"Rising OI is good": neutral.** OI = fuel, not direction. Price+OI rising together is what's informative.
5. **"Rising stablecoins guarantee BTC rises": liquidity ≠ buying.** That's money *ready* to buy, not a promise to buy. What matters is the trend + its agreement with tradfi net-liquidity.
6. **Reading level instead of Δ.** "GLD 1,100 tonnes" alone says nothing; "GLD +12t in a week while price +1.2%" is what matters.
7. **Intraday Farside figures can still change** until the US session fully closes: do not compare midday vs. evening figures on the same day.
8. **EODHD spot copper is stale** (late June): never use it for anything in XCUUSD; HG futures are the path.
9. **Don't trust raw units**: 万盎司 ≠ tonnes ≠ koz. All conversions go through the unit registry; PBoC figures read as "2,286→2,366" are **tonnes**.
10. **WGC ≠ PBoC.** WGC = aggregate of all CBs, quarterly, subject to revision; PBoC = China only, monthly, faster. "CBs actively buying" for the decoupling flag uses both, not just one.
11. **LBMA & TIC are lagged.** Monthly with a lag: used to reinforce swing bias, not timing.
12. **"Crowded" ≠ "reversal tomorrow."** Crowded = worsening risk asymmetry; the trigger still comes from price/events.

---

## 6. Specific Relevance per Instrument

| Instrument | Relevant Block H Series | How to Use |
|---|---|---|
| **XAUUSD** | GLD Δ, WGC/PBoC, TIC | GLD = day-to-day confirmation/denial; CB-buying = reason to tolerate divergence vs. real yields (Block B); TIC = dollar narrative |
| **XAUEUR / XAUGBP (crosses)** | same, via XAU leg | Gold flows are almost entirely XAU-side; EUR/GBP legs come from Blocks A/D. Non-USD CB-buying is actually most relevant for cross narratives (de-dollarization) |
| **XAGUSD** | SLV (W), LBMA vault (M), + squeeze-watch | Silver data resolution is coarser than gold: combine London stocks (trend) + SIVL vol (Aug 2026 sample: 45.9 → ½ XAU sizing) + skew |
| **XPTUSD** | (no dedicated H series) | Platinum in Block H is indeed thin: rely on Disagg COT `076651` (G) + POVL 38.9 (F, Aug 2026 sample). Don't invent a "platinum vault" |
| **XCUUSD** | COMEX stocks + HG `438` curve (W/D) | Squeeze detection: multi-week falling stocks + backwardation = alert; confirm with OI/concentration (G) and HGVL (F); China demand side from Block D (Caixin/USDCNY) |
| **BTC** | ETF flows, funding, OI, stablecoins (+E net-liquidity) | Favorite combination: liquidity ↑ + positive ETF flow + healthy funding = confluence; extreme funding = anomaly alert |
| **ETH** | ETH ETF flows, Bybit funding/OI | Same as BTC; additional positioning from COT `146021` (Block G) |
| **US100/500/30** | indirect only (TIC only) | Block H is not an index driver: don't force it; rely on Blocks D/F/G |
| **EURUSD/GBPUSD/majors** | TIC | Foreign withdrawal trend = DXY tail → headwind for majors; rate details from Block A |
| **DXY** | TIC, (stablecoin minting as dollar appetite) | TIC = the only H series that speaks directly to the dollar |

---

## 7. What Can Go Wrong: Degradation, Data Quality, Limitations

**Degradation modes (per source, §0.3 + §11.4):**

| Dead Source | What Happens |
|---|---|
| Farside (gray T3) | BTC/ETH flow from **BitMEX/CoinGlass mirror**, or `flow: N/A` line: never silently blank |
| CME backdoor (gray T3): copper stocks/curve | Squeeze-watch line omitted + flagged; **5-business-day retention** → data collector must not have gaps >3 trading days or data is permanently lost; requires Chrome-impersonating HTTP client **from local Windows** (cloud IP & raw PowerShell = 403) |
| Bybit | No external secondary in spec: funding/OI line flagged (no-silent-fallback principle: failure = ERROR in source freshness audit log + brief flag, never reusing stale numbers). Internal redundancy: `/funding/history` can historical coverage missing funding |
| GLD XLSX | Official single-source: permitted provided freshness-check runs; past schedule without new file = stale |
| SLV | FMP fails → iShares HTML (official secondary) |
| Manual WGC | Human-in-the-loop: manual command interface entry with review prompt: typos happen to humans, hence the prompt |
| SAFE/LBMA CDN | Official institutions (T0); access trap: lbma.org.uk blocks PS → always use CDN |

**Data quality & limitations:**

1. **Mixed frequencies.** GLD/funding daily; SLV weekly; PBoC/TIC/LBMA monthly; WGC quarterly. Don't demand fast squeeze signals from monthly data: pair slow data (LBMA) with fast data (vol/OI).
2. **Different aggregations.** WGC revises quarterly figures; PBoC reports *official* holdings (unofficial channel buying is invisible); TIC undergoes seasonal adjustment and reclassification: read trends, not single months.
3. **Cross-exchange funding.** We use Bybit; other exchanges (Binance etc.) can have slightly different funding levels at the same hour: this is a conscious choice (one call, two signals), not a single market truth.
4. **Total stablecoins ≠ USDT+USDC.** The `all` data feed covers all stablecoins; filter `?stablecoin=1/2` for the two giants. The brief line "USDT+USDC +$1.2B/w" is the two coins, not the total.
5. **ETF flow numbers are not volume.** Net flow = *difference* between buys and sells; a +$240M net day can happen on large or small volume: direction of money, not crowd activity.
6. **Gray = rented, not owned.** Farside & CME backdoor can break anytime without notice (already proven: `/funding/info` 404, CME delayed-quotes REFUTED). All snapshots store raw + computed results together so they can be reconstructed.
7. **Truth gates still apply.** All H series participate in the F0 mechanism (sanity-range, depth, cross-val, quarantine if primary vs. secondary diverge) and conversion automated verification checks against public WGC values (model specification §3, §5).

---

## 8. Questions to Challenge the Design (and Their Answers)

System users are encouraged: even expected: to challenge design decisions. List of the most natural "why not another way?" questions:

| Challenge | Answer from Spec/Plan |
|---|---|
| "Why GLD only? Why not aggregate all gold ETFs?" | GLD has an official daily XLSX archive from the issuer: free, official, in tonnes. FMP's aggregate `/sentiments` proxy was tested and **dropped** (LOW; crypto silently removed from response, §16). Adding an aggregate must pass gate F0 first |
| "Why pull funding from Bybit instead of Binance?" | One `tickers` call = `fundingRate`+`openInterest` together; full history ~2020 via `funding/history`. Conscious choice, not a claim that Bybit = the entire market: funding levels across exchanges can differ slightly |
| "Why average funding to daily? 8-hour peaks are sharper." | We swing trade (days–weeks), daily brief at 07:00 WIB: EOD 3-point weighted average is sufficient and more noise-resistant; raw 8-hour values remain in raw storage (raw+derived principle, recomputable) |
| "Why enter WGC manually? Why not scrape automatically?" | F2 decision (model specification §3-H): manual WGC via command interface with review prompt: quarterly data, 4×/year, parsing-error/revision risk costs more than typing 4× a year |
| "Why does the brief's stablecoin line show only USDT+USDC?" | Those are the two dominant coins; total of all stablecoins (`/all`) is still stored: the brief line picks what is most economically meaningful, not most exhaustive |
| "Why isn't Block H weighted in the regime score? Aren't flows important?" | Flows are important as *verification*, but their frequencies are mixed (daily vs. quarterly) and some are gray: putting them into the z-score average would make the score wobble whenever a slow/gray source goes stale or dies. v1 design: score from A–F, H as lens + alert. This decision is open to revisiting if calibration proves added value |
| "Can CB buying figures be trusted?" | Partially: they are *reported* figures. That's why they are used as a **regime flag** (buying active/inactive), not as a precision numerical input to the formula |

---

*End of Block H document. The full upstream→downstream chain can be explored via the command interface exploration tool (model specification §8).*
