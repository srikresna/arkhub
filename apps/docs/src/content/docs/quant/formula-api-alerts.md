---
title: "Custom Formula Lab, ALFRED Revisions, Quant Export, Beginner Mode & Alerts"
description: "Compose custom causal macro indicators in the Formula Lab, inspect ALFRED macro data revisions, export structured JSON/CSV/Parquet datasets, navigate with Beginner Mode & Macro Domino Guide, and configure custom Telegram, Discord, and In-App Alerts."
sidebar:
  order: 6
---

Beyond pre-built models, institutional research teams need the freedom to test custom macro spreads, inspect how official agencies revised economic prints, export clean time series into external notebooks, onboard newer traders smoothly, and automate real-time notifications. This guide documents the five productivity and extensibility pillars inside ΦARK WATCH.

[Open Formula Lab, Revisions & Export in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_formula_api)

## 1. Custom Formula Lab & Free Series Picker

Lets analysts combine any of the **1,271 live active macro, plumbing, global sovereign, G8 central-bank, crypto-institutional, physical-commodity, and market series (1,200+)** into custom synthetic indicators, spreads, ratios, and rolling correlations using a safe, strictly causal expression engine backed by a searchable **Free Series Picker** (filterable by domain chip with instant token insertion and arbitrary target correlation selection).

### Supported Operators & Functions

| Category | Syntax | Description |
|---|---|---|
| **Arithmetic** | `+`, `-`, `*`, `/` | Element-wise operations with strict causal as-of date alignment (never peeks forward) |
| **Moving Average** | `ma(series, w)` | Rolling simple moving average over `w` observations (`2 ≤ w ≤ 504`) |
| **Level Difference** | `diff(series, w)` | `w`-period absolute difference `x_t − x_{t-w}` (ideal for yields and spreads) |
| **Rate of Change** | `roc(series, w)` | `w`-period percentage change `((x_t − x_{t-w}) / |x_{t-w}|) × 100` |
| **Rolling Z-Score** | `zscore(series, w)` | Standardized deviation `(x_t − μ_w) / σ_w` over trailing window `w` |
| **Percentile Rank** | `pctrank(series, w)` | Historical percentile (`0–100`) of the latest reading within trailing window `w` |
| **Rolling Correlation** | `corr(x, y, w)` | Trailing `w`-observation Pearson correlation between two causally aligned series |

### Example Institutional Formulas & Curated Spread Presets

- **US Net Liquidity Proxy**: `FRED:WALCL / 1000 - FISCAL:TGA_DAILY / 1000 - FRED:RRPONTSYD`
- **OFR Repo Stress Spread (`DVP − SOFR` bps)**: `(OFR:REPO_DVP_RATE - FRED:SOFR) * 100`
- **2Y US–Germany Sovereign Spread Impulse**: `diff(FRED:DGS2 - GLOBAL:YIELD_2Y_DE, 20)`
- **Crypto Fiat Dry Powder Momentum**: `roc(STABLE:FIAT_USD_B, 30)`
- **Gold vs 10Y Real Yield 60-Day Rolling Correlation**: `corr(PRICE:XAUUSD, FRED:DFII10, 60)`
- **High-Yield Credit Stress Percentile (3-Year)**: `pctrank(FRED:BAMLH0A0HYM2, 756)`

## 2. ALFRED Data Revision Inspector

Official US economic statistics (Payrolls `PAYEMS`, Unemployment `UNRATE`, Headline & Core CPI, Core PCE, Industrial Production, Retail Sales, Initial Claims, and M2) are frequently revised weeks or months after initial publication.

- **First-Print vs Latest Vintage**: Compare the exact first-print value observed by markets on release morning against subsequent benchmark revisions side-by-side.
- **Revision Bias Telemetry**: Quantifies mean revision magnitude, directional skew (whether an agency has been systematically revising prints higher or lower), and largest historical revision surprises.
- **PIT Integrity Link**: Directly verifies the first-print archive backing ΦARK WATCH's [Anti Look-Ahead Protocol](/backtest/protocol/).

## 3. Programmable Quant Data Export (`JSON` / `CSV` / `Apache Parquet`)

Authorized users can export clean, deduplicated macro observations, point-in-time snapshots, and historical series programmatically or with one click from the workbench:

- **Supported Formats**: Structured `JSON` (for analytical workflows), flat `CSV` (for spreadsheet modeling), and columnar **Apache Parquet** (for fast columnar research notebooks and analytical engines).
- **Scoped Access & Safeguards**: Programmatic tokens enforce explicit read permissions, bounded query limits, and request pacing so automated research workflows remain fast and reliable without impacting live terminal responsiveness.

## 4. Beginner Mode & Macro Domino Guide

ΦARK WATCH serves both experienced macro traders and developing swing traders without dumbing down the underlying analytics:

- **Beginner Mode Toggle**: Streamlines navigation to the essential core workspaces (Today's Overview, Regime Compass, Macro Foundations, Key Asset Deep-Dive) and replaces dense institutional shorthand with plain-language explanations and direct links to the [Macro Foundations Curriculum](/start-here/explained/00-overview/).
- **Interactive Macro Domino Guide**: Walks visually through the real-world transmission chain — from Federal Reserve policy decisions → 2Y/10Y Treasury yields & real yields → US Dollar & global liquidity → gold, equities, FX, and crypto — so every trader understands *why* a driver moves an asset before sizing a position.

## 5. Custom Alert Rules, Generic Series Thresholds & 7 Institutional Stress Triggers

While the legacy one-way Telegram Daily Brief was retired under [Decision D-023](/governance/decisions/), ΦARK WATCH runs an active, user-configurable **Alert Engine** supporting up to **50 active rules per user** with edge-crossing deduplication:

- **Multi-Channel Delivery**: Configure rules for **In-App Notifications** (available for every signed-in user with isolated per-user read state) plus **Telegram** and **Discord** webhook alerts for authorized workspace administrators.
- **Supported Trigger Types**:
  - **Macro Regime & Risk Gates**: Master Compass crossing `≥ +0.30` RISK-ON or `≤ −0.30` RISK-OFF, plus EBP, SOFR scarcity, Treasury Cash-Drain, and RQ-03 crypto veto flips.
  - **Asset IMPACT Score Crossings**: Threshold alerts on any of the **39 IMPACT assets** (14 core + 25 G8 FX pairs; `≥ +20` TAILWIND or `≤ −20` HEADWIND).
  - **Generic `SERIES_THRESHOLD` Rules (Any of 1,271 Series)**: Edge-triggered crossings over any catalog series using raw level operators (`>`, `<`), strictly causal rolling Z-score thresholds (`Z>`, `Z<` with configurable baseline window, default `252` observations), or lookback percentage-change thresholds (`Δ%>`), with optional cooldown windows.
  - **7 Structured `INSTITUTIONAL_TRIGGER` Presets**:
    1. **Treasury Basis-Trade Squeeze** (`basis_trade_squeeze`): Crowded leveraged UST futures shorts combined with repo funding stress.
    2. **FX XCCY USD Funding Shortage** (`xccy_shortage`): Pair-calibrated CIP basis alerts (`EURUSD`/`GBPUSD <= −25bp`, `USDJPY <= −45bp`, wider proxy deadband for `AUDUSD`).
    3. **US Repo Funding Stress** (`repo_sofr_stress`): Elevated `DVP − SOFR` or `GCF − Tri-Party` spreads with automatic calendar flagging on quarter-end window-dressing and US tax-settlement dates.
    4. **Stablecoin Peg Stress** (`stablecoin_depeg`): Strictly splits fiat dry-powder stablecoins (`USDT`, `USDC`, `DAI`) from synthetic yield-bearing `USDe`.
    5. **Deribit Options Vol Shock** (`deribit_vol_shock`): Acute BTC/ETH `DVOL` spikes or front-end term inversion with put-skew panic.
    6. **COMEX Registered Stock Drain** (`comex_reg_drain`): Low Registered share or sharp single-day physical gold/silver/copper vault withdrawals.
    7. **EIA Cushing Inventory Shock** (`eia_cushing_shock`): Operational tank-bottom scarcity or extreme 5-year seasonal Cushing crude surprises.
  - **Automated Event Countdown Alerts**: Timely pre-release reminders in WIB ahead of high-impact CPI, NFP, PCE, FOMC, and Treasury Auction catalysts.

## 6. Related References & Terminal Links

- **Governance & Data**: [Active Decisions (D-023)](/governance/decisions/) · [Tier 0–2 Data Catalog (1,200+ Series)](/governance/data-catalog/)
- **Institutional Desks**: [Treasury Plumbing](/desks/treasury-plumbing/) · [Global Dollar](/desks/global-dollar-sovereign/) · [G8 FX & Central Banks](/desks/g8-fx-central-banks/) · [Crypto Institutional](/desks/crypto-institutional/) · [Physical Commodities](/desks/physical-commodities/)
- **Foundations**: [Start Learning From Zero](/start-here/explained/00-overview/) · [Anti Look-Ahead Protocol](/backtest/protocol/)
- **Live Tool**: [Launch Formula Lab, Revisions & Export ↗](https://watch.srikresna.tech/?page=quant_formula_api)
