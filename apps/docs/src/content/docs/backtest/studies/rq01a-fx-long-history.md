---
title: "Studi PIT RQ-01a: Audit Long-History DXY & GBPUSD (Sub-studi Awal RQ-01)"
description: "Audit empiris PIT 1990–2026 untuk kalibrasi DXY (D7_ICE_CARRY_2S10S) dan GBPUSD (G6_DROP_RATE_ADD_CUAU)."
sidebar:
  order: 1
---

:::note[Sinkronisasi Sumber: docs/research/rq01a_fx_long_history_pit_study_2026-12-03.md]
Laporan studi PIT ini disinkronkan langsung dari arsip riset `ark-watch` dengan mode database read-only tanpa modifikasi angka.
:::

- **Tanggal Studi:** 2026-12-03  
- **Cakupan Backtest:** `DXY` `1990-01-01..2026-12-02` (`n = 9.258` hari bursa AS); `GBPUSD` `2002-05-06..2026-12-02` (`n = 6.161` hari bursa AS) — DB produksi read-only (`?mode=ro` & `PRAGMA query_only=ON`)  
- **Mesin PIT:** `arkwatch/qa/fx_pit_study.py` (`AsOfMarketStore`, ALFRED *first-print*, & `PUBLICATION_LAG_DAYS`)  
- **Status Akhir:** **`IMPROVED`** — **`D7_ICE_CARRY_2S10S`** diterapkan pada `DXY` dan **`G6_DROP_RATE_ADD_CUAU`** diterapkan pada `GBPUSD` di `asset_impact.py` & `calibration_backtest.py`; `RQ-01` tetap `QUEUED_DATA_ACCUMULATION` untuk audit overlap Fase 1+2 (6–12 bulan, ~2027).

## 1. Audit Kedalaman Data (`DXY`, `GBPUSD`, & Seri Suku Bunga Global)
| Seri / Tabel | Baris | Rentang Tanggal | Keterangan |
|---|---:|---|---|
| `DXY` (`instrument_prices`) | 24.827 | `1971-01-04 .. 2026-12-02` | Penuh pra-1990 |
| `GBPUSD` (`instrument_prices`) | 14.043 | `2002-05-06 .. 2026-12-02` | Window evaluasi `GBPUSD` |
| `FRED:DGS2` / `FRED:DGS10` | 12.621 / 16.213 | `1976 / 1962 .. 2026-12-01` | Penuh sejak 1976 |
| `GLOBAL:YIELD_2Y_DE` / `JP` / `UK` | 5.686 / 12.990 / 2.759 | `2004 / 1974 / 2016 .. 2026-12-02` | Mendukung basket ICE tertimbang |
| `GLOBAL:POLICY_BOE` / `BOJ` / `ECBDFR` | 8.066 / 24.934 / 10.195 | `1995 / 1946 / 1999 .. 2026-12-02` | Penuh multi-dekade |
| `FRED:DFII10` / `YAHOO:MOVE` | 5.982 / 5.948 | `2002 / 2003 .. 2026-12-02` | Real yield & bond vol |

## 2. Temuan Forensik `DXY` (`1990–2026`)
Baseline `I-075` `DXY` bernilai negatif (**20d D0 `-0,1905`**, `IC -0,0386`, `hac_p=0,2217`, `pre-2015 -0,364`, `MaxDD 28,5%`) karena:
1. `DXY` terlalu bertumpu pada **`real_yield` (`FRED:DFII10`)** (`20d -0,1813`, `pre-2015 -0,364`), padahal harga Dolar lebih dikendalikan oleh **selisih yield 2Y relatif vs keranjang mitra dagang** (*ICE DXY weights*: EUR/Bund `0,693`, JPY/JGB `0,164`, GBP/Gilt `0,143` tertimbang dinamis).
2. Driver krisis kredit/vol (`fed_fcig_usd -0,3952`, `fed_liquidity_usd -0,3050`, `move_vol_haven -0,2320`, `fed_ebp_haven -0,1378` pasca-2015 `-1,089`) justru berkinerja negatif ketika dipakai searah sebagai proxy *Dollar Smile* jangka 20 hari.

| Varian `DXY` (PIT `1990–2026`) | `n` | 5d D0 | 20d D0 | 20d D1 | 60d D0 | IC | `hac_p` / `boot_p` | MaxDD | `L / S / N (%)` | Pre-2015 | Post-2015 |
|---|---:|---:|---:|---:|---:|---:|---|---:|---|---:|---:|
| `baseline_i075` | 4.157 | `-0,116` | `-0,1905` | `-0,2023` | `-0,140` | `-0,0386` | `0,2217 / 0,2159` | `28,5%` | `20,6 / 24,5 / 55,0` | `-0,364` | `+0,070` |
| `ABL:baseline_no_real_yield` | 159 | `-0,307` | `-0,2865` | `-0,3279` | `-0,769` | `-0,0083` | `0,7362 / 0,7542` | `5,3%` | `1,8 / 0,1 / 98,1` | `+0,000` | `-0,286` |
| `STD:dxy_yield_diff_2y_basket` | 4.757 | `+0,575` | `+0,3450` | `+0,3175` | `+0,090` | `+0,0733` | `0,0163 / 0,0399` | `21,6%` | `25,2 / 26,3 / 48,5` | `+0,366` | `+0,265` |
| `STD:yc_2s10s_flatten_usd` | 2.623 | `+0,180` | `+0,2598` | `+0,2631` | `+0,378` | `+0,0450` | `0,2354 / 0,2425` | `15,9%` | `14,1 / 14,2 / 71,6` | `+0,300` | `+0,126` |
| `D1..D4` *(retensi `real_yield`/haven)* | — | `+0,26..+0,30` | `+0,12..+0,16` | `+0,10..+0,13` | `-0,03..-0,11` | `+0,02..+0,05` | `0,22..0,32` | `32..39%` | — | `+0,10..+0,16` | `+0,12..+0,26` |
| `D5_PURE_DOLLAR_SMILE` | 5.320 | `+0,404` | `+0,2965` | `+0,2725` | `+0,031` | `+0,0608` | `0,0339 / 0,0332` | `22,3%` | `28,0 / 29,5 / 42,4` | `+0,394` | `-0,139` |
| `D6_ICE_CARRY_ONLY` | 4.809 | `+0,555` | `+0,3316` | `+0,3032` | `+0,079` | `+0,0703` | `0,0203 / 0,0233` | `21,6%` | `26,2 / 25,8 / 47,9` | `+0,366` | `+0,203` |
| **`D7_ICE_CARRY_2S10S` (DIPILIH)** | **5.881** | **`+0,578`** | **`+0,3636`** | **`+0,3337`** | `+0,139` | **`+0,0826`** | **`0,0053 / 0,0066`** | **`21,3%`** | **`32,4 / 31,3 / 36,4`** | **`+0,430`** | **`+0,127`** |
| `D8_ICE_CARRY_2S10S_CUAU` | 6.919 | `+0,370` | `+0,2801` | `+0,2597` | `+0,138` | `+0,0842` | `0,0165 / 0,0266` | `28,6%` | `37,5 / 37,4 / 25,1` | `+0,307` | `+0,205` |

## 3. Temuan Forensik `GBPUSD` (`2002–2026`)
Baseline `I-075` `GBPUSD` tertahan di **`+0,2642`** (`hac_p=0,0777`, belum signifikan `<0,05`) karena **`rate_diff_gbp`** (level selisih kebijakan `BoE − Fed`) ternyata bernilai negatif kuat sepanjang 24 tahun (**`-0,1544`**, `60d -0,171`, `MaxDD 44,8%`, `post-2015 -0,343`). Sebaliknya, `copper_gold_risk` (`+0,3213`, `D1 +0,3331`, `60d +0,319`, `MaxDD 13,2%`) menangkap sensitivitas siklikal FTSE/komoditas Poundsterling lintas rezim.

| Varian `GBPUSD` (PIT `2002–2026`) | `n` | 5d D0 | 20d D0 | 20d D1 | 60d D0 | IC | `hac_p` / `boot_p` | MaxDD | `L / S / N (%)` | Pre-2015 | Post-2015 |
|---|---:|---:|---:|---:|---:|---:|---|---:|---|---:|---:|
| `baseline_i075` | 5.202 | `+0,262` | `+0,2642` | `+0,2421` | `+0,126` | `+0,0701` | `0,0777 / 0,0831` | `16,4%` | `55,0 / 29,8 / 15,1` | `+0,320` | `+0,172` |
| `ABL:rate_diff_gbp_standalone` | 4.213 | `-0,143` | `-0,1544` | `-0,1512` | `-0,171` | `-0,0310` | `0,4352 / 0,4385` | `44,8%` | `51,6 / 17,0 / 31,5` | `-0,076` | `-0,343` |
| `ABL:baseline_no_rate_diff_gbp` | 3.590 | `+0,335` | `+0,3267` | `+0,3007` | `+0,160` | `+0,0571` | `0,0604 / 0,0764` | `11,8%` | `29,9 / 28,6 / 41,5` | `+0,473` | `+0,196` |
| `G1..G5` *(MOVE/FCIG/liq/level drag)* | — | `-0,01..+0,18` | `+0,01..+0,16` | `+0,00..+0,16` | `-0,12..+0,03` | `-0,01..+0,03` | `0,36..0,96` | `18..24%` | — | `-0,04..+0,22` | `+0,07..+0,18` |
| **`G6_DROP_RATE_ADD_CUAU` (DIPILIH)** | **4.022** | **`+0,383`** | **`+0,3969`** | **`+0,3932`** | **`+0,277`** | **`+0,0547`** | **`0,0135 / 0,0233`** | **`10,8%`** | **`34,5 / 31,1 / 34,4`** | **`+0,496`** | **`+0,280`** |
| `G7_DROP_RATE_ADD_CUAU_EBP` | 4.096 | `+0,361` | `+0,3670` | `+0,3614` | `+0,273` | `+0,0520` | `0,0215 / 0,0133` | `12,9%` | `31,8 / 35,1 / 33,2` | `+0,425` | `+0,295` |

## 4. Keputusan Produksi & Status Jujur
- **`DXY` (`D7_ICE_CARRY_2S10S`):** Cabut `real_yield`; tambah **`dxy_yield_diff_2y_basket`** (`w=24`, keranjang 2Y tertimbang ICE `US_DE_2Y 0,693 / US_JP_2Y 0,164 / US_UK_2Y 0,143`, `±12 bp`) dan **`yield_curve_2s10s_impulse`** (`w=14`, *flattening* `≤ −15 bp` mendukung USD). `20d D0` naik `−0,191 → +0,364` (`5d +0,578`, `hac_p=0,0053`, `MaxDD 21,3%`), hampir lolos gerbang ketat (`D1 +0,334` tipis di bawah `+0,35`), sehingga berstatus **`IMPROVED`**.
- **`GBPUSD` (`G6_DROP_RATE_ADD_CUAU`):** Cabut `rate_diff_gbp`; tambah **`copper_gold_ratio`** (`w=14`). `20d D0` naik `+0,264 → +0,397` (`D1 +0,393`, `5d +0,383`, `hac_p=0,0135`, `MaxDD 10,8%`), sangat dekat ambang `+0,40` dan konsisten `Pre/Post-2015`, sehingga berstatus **`IMPROVED`**.
- **Antrean `RQ-01`:** tetap berstatus `QUEUED_DATA_ACCUMULATION` untuk mengevaluasi ulang driver Fase 1+2 (`cvol_skew` & overlap 2026–2027) begitu sampel mencapai `≥ 6–12` bulan.
