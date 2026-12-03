---
title: "Studi PIT RQ-04: Evaluasi Struktur Driver Khusus YM1 (Dow Jones 30)"
description: "Evaluasi PIT 1990–2026 yang melahirkan struktur V3_CYCLICAL_PLUS_PARITY untuk YM1."
sidebar:
  order: 3
---

:::note[Sinkronisasi Sumber: docs/research/rq04_ym1_pit_study_2026-12-03.md]
Laporan studi PIT ini disinkronkan langsung dari arsip riset `ark-watch` dengan mode database read-only tanpa modifikasi angka.
:::

- **Tanggal Studi:** 2026-12-03  
- **Cakupan Backtest:** `1990-01-01` s.d. `2026-12-02` (`n = 9.258` hari bursa AS, DB produksi read-only via `?mode=ro` & `PRAGMA query_only=ON`)  
- **Mesin PIT:** `arkwatch/qa/ym1_pit_study.py` (memakai `AsOfMarketStore`, ALFRED *first-print*, serta *publication lag* resmi `PUBLICATION_LAG_DAYS`)  
- **Status Akhir:** **`PASSED_IMPLEMENTED`** (`V3_CYCLICAL_PLUS_PARITY`, lulus 7/7 gerbang `RQ-04`, diterapkan ke `asset_impact.py` & `calibration_backtest.py`)

## 1. Audit Kedalaman Data (`YM1` & Proxy Industri/Value)
| Seri / Tabel | Baris | Rentang Tanggal | Keterangan |
|---|---:|---|---|
| `YM1` (`instrument_prices`) | 6.220 | `2002-04-05 .. 2026-12-02` | Futures utama |
| `US30` (`instrument_prices`) | 28.539 | `1950-01-02 .. 2026-12-02` | Proxy ekstensi pra-2002 |
| `DIA` / `XLI` / `XLF` (`instrument_prices`) | 0 | `—` | Belum dikumpulkan |
| `market_breadth` | 6.257 | `2026-09-21 .. 2026-12-03` | Baru ~2,5 bulan (fase overlap) |
| `finra_short_volume` (`DIA`) | 31 tanggal | `2026-10-20 .. 2026-12-02` | Baru ~1,5 bulan (fase overlap) |
| `CBOE:SKEW` | 9.282 | `1990-01-02 .. 2026-12-02` | Penuh sejak 1990 |
| `FEDBOARD:FCIG_3YR` | 442 | `1990-01-31 .. 2026-10-30` | Penuh sejak 1990 |
| `FRED:DGS10` / `FRED:DGS2` | 16.213 / 12.621 | `1962/1976 .. 2026-12-01` | Penuh sejak 1976 |
| `FRED:DFII10` / `YAHOO:MOVE` | 5.982 / 5.948 | `2002/2003 .. 2026-12-02` | Penuh 2002+ |

## 2. Penyebab Trade-Off `YM1` Pasca-`I-075` & Evaluasi Driver Tunggal (20d D0 PIT)
Pada `I-075`, `YM1` dicabut dari bias *always-long* (`macro_regime`), tetapi belum diikutsertakan pada tiga driver inti indeks AS (`real_yield`, `move_vol`, `cboe_skew`), sehingga baseline `I-075` jatuh ke **20d D0 Sharpe `+0,2513`** (`D1 +0,2443`, `hac_p=0,1346`, `MaxDD 33,7%`, `FAIL`).

| Driver Tunggal (20d D0 PIT) | `n` | Sharpe D0 | Sharpe D1 | IC | `hac_p` | `L / S / N (%)` | Pre-2015 | Post-2015 |
|---|---:|---:|---:|---:|---:|---|---:|---:|
| **`yield_curve_2s10s_impulse`** (`Δ20d ±15 bp`) | 2.623 | `+0,3434` | `+0,3228` | **`+0,0716`** | `0,0744` | `14,2 / 14,1 / 71,6` | `+0,2572` | **`+0,5922`** |
| **`cboe_skew`** | 6.704 | `+0,5603` | `+0,5567` | `+0,0107` | `0,0002` | `67,6 / 5,0 / 27,4` | `+0,6076` | `+0,3260` |
| **`fed_fcig`** (`3m Δ ±0,20 pp`) | 4.055 | `+0,2575` | `+0,2672` | `+0,0395` | `0,1846` | `23,4 / 20,6 / 56,0` | `+0,1356` | **`+0,4880`** |
| `vxn_ratio` | 3.773 | `+0,3962` | `+0,3955` | `+0,0649` | `0,0396` | `25,1 / 15,8 / 59,1` | `+0,2361` | `+0,8197` |
| `indpro_momentum` (`3m Δ ±0,5%`) | 7.019 | `+0,2982` | `+0,2904` | `+0,0143` | `0,0368` | `52,1 / 23,8 / 24,0` | `+0,3837` | `+0,0347` |
| `nfci_conditions` *(ditolak: IC negatif & long bias)* | 8.047 | `+0,4274` | `+0,4276` | `-0,0014` | `0,0020` | `74,0 / 13,2 / 12,8` | `+0,4364` | `+0,4102` |
| `yield_curve_10y3m` *(ditolak: IC negatif & long bias)* | 7.943 | `+0,4591` | `+0,4558` | `-0,0105` | `0,0010` | `75,6 / 10,4 / 13,9` | `+0,4746` | `+0,4207` |
| `yield_curve_2s10s_level` *(ditolak: IC negatif)* | 6.630 | `+0,4356` | `+0,4323` | `-0,0216` | `0,0042` | `62,8 / 8,8 / 28,3` | `+0,3962` | `+0,5471` |
| `move_vol` | 4.645 | `+0,2370` | `+0,2381` | `-0,0243` | `0,1435` | `34,7 / 15,5 / 49,8` | `+0,4003` | `+0,0957` |
| `copper_gold_ratio` | 4.000 | `+0,0923` | `+0,1100` | `+0,0106` | `0,5622` | `21,8 / 21,6 / 56,6` | `+0,2036` | `-0,0530` |
| `real_yield` | 4.134 | `+0,0207` | `+0,0124` | `+0,0133` | `0,9009` | `24,9 / 20,0 / 55,1` | `+0,1577` | `-0,1245` |

Catatan jujur: `cboe_skew` memberi kontribusi besar di era `1990–2014` (`+0,6076`), sedangkan di era modern `2015–2026` justru **`yield_curve_2s10s_impulse`** (`+0,5922`, `IC +0,0716`, `MaxDD 27,1%`, `14,2% Long / 14,1% Short` nol bias) dan **`fed_fcig`** (`+0,4880`, `IC +0,0395`) menjadi motor utama penguat Dow 30.

## 3. Perbandingan Portofolio Kandidat (Gerbang `RQ-04`)
Syarat lulus `RQ-04`: `20d D0 Sharpe > +0,45`, `D1 > +0,45`, `hac_p < 0,05`, `IC > 0`, `Short >= 10%` (tanpa bias *always-long*), `Pre-2015 > 0`, dan `Post-2015 > 0`.

| Varian Portofolio `YM1` | `n` | 20d D0 | 20d D1 | 5d / 60d | IC | `hac_p` / `nov_p` | MaxDD | `L / S / N (%)` | Pre-2015 | Post-2015 | Status |
|---|---:|---:|---:|---|---:|---|---:|---|---:|---:|---|
| `baseline_i075` | 4.479 | `+0,2513` | `+0,2443` | `+0,2191 / +0,1462` | `+0,0391` | `0,1346 / 0,1727` | `33,7%` | `25,8 / 22,7 / 51,5` | `+0,2315` | `+0,2806` | FAIL |
| `V1_INDICES_PARITY` | 7.187 | `+0,5792` | `+0,5732` | `+0,5851 / +0,5351` | `+0,0446` | `0,0000 / 0,0160` | `38,6%` | `58,0 / 19,8 / 22,2` | `+0,7086` | `+0,2087` | PASS |
| `V2_CYCLICAL_VALUE` | 5.285 | `+0,3553` | `+0,3521` | `+0,3600 / +0,2515` | `+0,0333` | `0,0264 / 0,1668` | `28,4%` | `32,0 / 25,2 / 42,7` | `+0,2956` | `+0,4871` | FAIL (`<0,45`) |
| **`V3_CYCLICAL_PLUS_PARITY`** | **5.660** | **`+0,6230`** | **`+0,6203`** | **`+0,5816 / +0,5753`** | **`+0,0450`** | **`0,0000 / 0,0006`** | **`31,6%`** | **`46,3 / 15,0 / 38,7`** | **`+0,7022`** | **`+0,3980`** | **PASS (DIPILIH)** |
| `V4_INDICES_PLUS_FCIG` | 5.599 | `+0,2034` | `+0,2000` | `+0,2008 / +0,2262` | `+0,0163` | `0,1921 / 0,6680` | `37,7%` | `34,0 / 26,7 / 39,3` | `+0,2064` | `+0,1977` | FAIL |
| `V5_DROP_VIX_ADD_PARITY` | 5.655 | `+0,2174` | `+0,2157` | `+0,2122 / +0,2281` | `+0,0180` | `0,1602 / 0,4209` | `37,5%` | `34,0 / 27,3 / 38,7` | `+0,2080` | `+0,2399` | FAIL |

## 4. Keputusan Implementasi Produksi
**`V3_CYCLICAL_PLUS_PARITY`** dipilih dan disinkronkan antara `arkwatch/publishers/asset_impact.py` dan `arkwatch/qa/calibration_backtest.py` untuk `YM1`:
- Menyamakan driver inti indeks AS yang terlewat di `I-075`: `real_yield` (`w=20`), `move_vol` (`w=12`), `cboe_skew` (`w=8`).
- Menambahkan 3 driver siklikal/likuiditas tervalidasi: `fed_fcig` (`FEDBOARD:FCIG_3YR`, `w=14`), `copper_gold_ratio` (`HG1/XAUUSD`, `w=12`), dan driver baru **`yield_curve_2s10s_impulse`** (perubahan 20 hari `FRED:DGS10 − FRED:DGS2`, `±15 bp`, `w=12`).
- Dibanding `V1_INDICES_PARITY`, kombinasi siklikal + paritas pada `V3` menaikkan `20d D0` (`+0,5792 → +0,6230`), melipatgandakan performa `Post-2015` (`+0,2087 → +0,3980`), menurunkan `MaxDD` (`38,6% → 31,6%`), serta memangkas signifikansi *non-overlapping* ke `p = 0,0006`.
