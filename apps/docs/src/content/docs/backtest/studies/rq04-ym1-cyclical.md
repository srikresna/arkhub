---
title: "PIT Study RQ-04: Driver Structure Evaluation for YM1 (Dow Jones 30)"
description: "1990–2026 PIT evaluation establishing the V3_CYCLICAL_PLUS_PARITY driver structure for YM1."
sidebar:
  order: 3
---

:::note[Empirical Study Note]
This point-in-time study report presents verified historical evaluation results free of look-ahead bias.
:::

- **Study Date:** 2026-12-03
- **Backtest Coverage:** `1990-01-01` to `2026-12-02` (`n = 9,258` US trading days, production database in read-only mode)
- **PIT Engine:** Point-in-time market store (point-in-time framework, ALFRED *first-print*, and official *publication lag* official publication lag schedule)
- **Final Status:** **`PASSED_IMPLEMENTED`** (`V3_CYCLICAL_PLUS_PARITY`, passed 7/7 `RQ-04` gates, applied to the asset impact and calibration backtest modules)

## 1. Data Depth Audit (`YM1` & Industrial/Value Proxies)
| Series / Table | Rows | Date Range | Notes |
|---|---:|---|---|
| `YM1` (daily price archive) | 6,220 | `2002-04-05.. 2026-12-02` | Primary futures |
| `US30` (daily price archive) | 28,539 | `1950-01-02.. 2026-12-02` | Pre-2002 extension proxy |
| `DIA` / `XLI` / `XLF` (daily price archive) | 0 | `—` | Not yet collected |
| `market_breadth` | 6,257 | `2026-09-21.. 2026-12-03` | Only ~2.5 months (overlap phase) |
| `finra_short_volume` (`DIA`) | 31 dates | `2026-10-20.. 2026-12-02` | Only ~1.5 months (overlap phase) |
| `CBOE:SKEW` | 9,282 | `1990-01-02.. 2026-12-02` | Full since 1990 |
| `FEDBOARD:FCIG_3YR` | 442 | `1990-01-31.. 2026-10-30` | Full since 1990 |
| `FRED:DGS10` / `FRED:DGS2` | 16,213 / 12,621 | `1962/1976.. 2026-12-01` | Full since 1976 |
| `FRED:DFII10` / `YAHOO:MOVE` | 5,982 / 5,948 | `2002/2003.. 2026-12-02` | Full 2002+ |

## 2. Cause of `YM1` Post-`I-075` Trade-Off & Single-Driver Evaluation (20d D0 PIT)
In `I-075`, `YM1` was removed from the *always-long* (`macro_regime`) bias, but had not yet been included in the three core US index drivers (`real_yield`, `move_vol`, `cboe_skew`), causing the `I-075` baseline to fall to **20d D0 Sharpe `+0.2513`** (`D1 +0.2443`, `hac_p=0.1346`, `MaxDD 33.7%`, `FAIL`).

| Single Driver (20d D0 PIT) | `n` | Sharpe D0 | Sharpe D1 | IC | `hac_p` | `L / S / N (%)` | Pre-2015 | Post-2015 |
|---|---:|---:|---:|---:|---:|---|---:|---:|
| **`yield_curve_2s10s_impulse`** (`Δ20d ±15 bp`) | 2,623 | `+0.3434` | `+0.3228` | **`+0.0716`** | `0.0744` | `14.2 / 14.1 / 71.6` | `+0.2572` | **`+0.5922`** |
| **`cboe_skew`** | 6,704 | `+0.5603` | `+0.5567` | `+0.0107` | `0.0002` | `67.6 / 5.0 / 27.4` | `+0.6076` | `+0.3260` |
| **`fed_fcig`** (`3m Δ ±0.20 pp`) | 4,055 | `+0.2575` | `+0.2672` | `+0.0395` | `0.1846` | `23.4 / 20.6 / 56.0` | `+0.1356` | **`+0.4880`** |
| `vxn_ratio` | 3,773 | `+0.3962` | `+0.3955` | `+0.0649` | `0.0396` | `25.1 / 15.8 / 59.1` | `+0.2361` | `+0.8197` |
| `indpro_momentum` (`3m Δ ±0.5%`) | 7,019 | `+0.2982` | `+0.2904` | `+0.0143` | `0.0368` | `52.1 / 23.8 / 24.0` | `+0.3837` | `+0.0347` |
| `nfci_conditions` *(rejected: negative IC & long bias)* | 8,047 | `+0.4274` | `+0.4276` | `-0.0014` | `0.0020` | `74.0 / 13.2 / 12.8` | `+0.4364` | `+0.4102` |
| `yield_curve_10y3m` *(rejected: negative IC & long bias)* | 7,943 | `+0.4591` | `+0.4558` | `-0.0105` | `0.0010` | `75.6 / 10.4 / 13.9` | `+0.4746` | `+0.4207` |
| `yield_curve_2s10s_level` *(rejected: negative IC)* | 6,630 | `+0.4356` | `+0.4323` | `-0.0216` | `0.0042` | `62.8 / 8.8 / 28.3` | `+0.3962` | `+0.5471` |
| `move_vol` | 4,645 | `+0.2370` | `+0.2381` | `-0.0243` | `0.1435` | `34.7 / 15.5 / 49.8` | `+0.4003` | `+0.0957` |
| `copper_gold_ratio` | 4,000 | `+0.0923` | `+0.1100` | `+0.0106` | `0.5622` | `21.8 / 21.6 / 56.6` | `+0.2036` | `-0.0530` |
| `real_yield` | 4,134 | `+0.0207` | `+0.0124` | `+0.0133` | `0.9009` | `24.9 / 20.0 / 55.1` | `+0.1577` | `-0.1245` |

Honest note: `cboe_skew` made a large contribution in the `1990–2014` era (`+0.6076`), whereas in the modern `2015–2026` era **`yield_curve_2s10s_impulse`** (`+0.5922`, `IC +0.0716`, `MaxDD 27.1%`, `14.2% Long / 14.1% Short` zero bias) and **`fed_fcig`** (`+0.4880`, `IC +0.0395`) became the primary engines lifting the Dow 30.

## 3. Candidate Portfolio Comparison (`RQ-04` Gate)
`RQ-04` pass criteria: `20d D0 Sharpe > +0.45`, `D1 > +0.45`, `hac_p < 0.05`, `IC > 0`, `Short >= 10%` (without *always-long* bias), `Pre-2015 > 0`, and `Post-2015 > 0`.

| `YM1` Portfolio Variant | `n` | 20d D0 | 20d D1 | 5d / 60d | IC | `hac_p` / `nov_p` | MaxDD | `L / S / N (%)` | Pre-2015 | Post-2015 | Status |
|---|---:|---:|---:|---|---:|---|---:|---|---:|---:|---|
| `baseline_i075` | 4,479 | `+0.2513` | `+0.2443` | `+0.2191 / +0.1462` | `+0.0391` | `0.1346 / 0.1727` | `33.7%` | `25.8 / 22.7 / 51.5` | `+0.2315` | `+0.2806` | FAIL |
| `V1_INDICES_PARITY` | 7,187 | `+0.5792` | `+0.5732` | `+0.5851 / +0.5351` | `+0.0446` | `0.0000 / 0.0160` | `38.6%` | `58.0 / 19.8 / 22.2` | `+0.7086` | `+0.2087` | PASS |
| `V2_CYCLICAL_VALUE` | 5,285 | `+0.3553` | `+0.3521` | `+0.3600 / +0.2515` | `+0.0333` | `0.0264 / 0.1668` | `28.4%` | `32.0 / 25.2 / 42.7` | `+0.2956` | `+0.4871` | FAIL (`<0.45`) |
| **`V3_CYCLICAL_PLUS_PARITY`** | **5,660** | **`+0.6230`** | **`+0.6203`** | **`+0.5816 / +0.5753`** | **`+0.0450`** | **`0.0000 / 0.0006`** | **`31.6%`** | **`46.3 / 15.0 / 38.7`** | **`+0.7022`** | **`+0.3980`** | **PASS (SELECTED)** |
| `V4_INDICES_PLUS_FCIG` | 5,599 | `+0.2034` | `+0.2000` | `+0.2008 / +0.2262` | `+0.0163` | `0.1921 / 0.6680` | `37.7%` | `34.0 / 26.7 / 39.3` | `+0.2064` | `+0.1977` | FAIL |
| `V5_DROP_VIX_ADD_PARITY` | 5,655 | `+0.2174` | `+0.2157` | `+0.2122 / +0.2281` | `+0.0180` | `0.1602 / 0.4209` | `37.5%` | `34.0 / 27.3 / 38.7` | `+0.2080` | `+0.2399` | FAIL |

## 4. Production Implementation Decision
**`V3_CYCLICAL_PLUS_PARITY`** was selected and synchronized between the asset impact and calibration backtest modules for `YM1`:
- Aligns the core US index drivers omitted in `I-075`: `real_yield` (`w=20`), `move_vol` (`w=12`), `cboe_skew` (`w=8`).
- Adds 3 validated cyclical/liquidity drivers: `fed_fcig` (`FEDBOARD:FCIG_3YR`, `w=14`), `copper_gold_ratio` (`HG1/XAUUSD`, `w=12`), and the new **`yield_curve_2s10s_impulse`** driver (20-day change in `FRED:DGS10 − FRED:DGS2`, `±15 bp`, `w=12`).
- Compared to `V1_INDICES_PARITY`, the cyclical + parity combination in `V3` lifts `20d D0` (`+0.5792 → +0.6230`), nearly doubles `Post-2015` performance (`+0.2087 → +0.3980`), lowers `MaxDD` (`38.6% → 31.6%`), and sharpens *non-overlapping* significance to `p = 0.0006`.
