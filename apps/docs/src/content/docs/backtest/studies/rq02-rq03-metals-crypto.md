---
title: "Studi Riset Kuantitatif PIT — RQ-03 (Kontrol Drawdown Kripto) & RQ-02 (Rezim Struktural XAUUSD Pra- vs Pasca-2022)"
description: "Validasi PIT layer risiko kripto target-vol 40% + veto Pilar F/G3 (RQ-03) dan overlay defensif logam mulia (RQ-02)."
sidebar:
  order: 2
---

:::note[Sinkronisasi Sumber: docs/research/rq02_rq03_pit_study_2026-12-02.md]
Laporan studi PIT ini disinkronkan langsung dari arsip riset `ark-watch` dengan mode database read-only tanpa modifikasi angka.
:::

**Tanggal:** 2026-12-02  
**Database:** `/home/kresna/ark-watch/data/arkwatch.db` (produksi, strictly read-only `?mode=ro` + `PRAGMA query_only=ON`)  
**Mesin PIT:** `arkwatch/qa/calibration_backtest.py` (`AsOfMarketStore`, `evaluate_snapshot_as_of`, 52.835 observasi `first-print` ALFRED + 191.809 `lag-modeled`, 11.772 hari kerja `1980-01-01..2026-12-01`)  
**Status Kode Produksi:** `arkwatch/signals/pillars.py` dan `arkwatch/publishers/asset_impact.py` **TIDAK DIUBAH** (menunggu persetujuan desain owner berdasarkan bukti empiris di bawah).

---

## Ringkasan Eksekutif & Putusan Pass Gate

| Riset | Sub-Hipotesis | Putusan Pass Gate | Temuan Kunci |
|---|---|---|---|
| **RQ-03** (Kripto: `BTCUSD` & `ETHUSD`) | **A. Long/Short Simetris (`+1`/`-1`) + Vol-Scaling 20d + Gate Pilar F/G3** | **FAIL** | MaxDD masih 63,6%–77,3% (>55%), Sharpe 5d turun `−0,18` s.d. `−0,22` (gagal batas `<0,10`), dan pada `ETHUSD` kalah dari benchmark *constant-exposure*. |
| **RQ-03** (Kripto: `BTCUSD` & `ETHUSD`) | **B. Long-Only Risk Context (`lo_plus_v40_fg3_veto`) & Asimetris (`asym_L1_S025_v40_fg3`)** | **PASS (semua gate)** | Forensik membuktikan kaki SHORT (`HEADWIND <= -20`) ber-Sharpe negatif (`BTC −0,17/−0,38`, `ETH +0,24/−0,06`) dan memicu drawdown −77% s.d. −82% pada 2018–2019 & 2022–2024. Dengan `TAILWIND` sebagai Long berskala vol 20d (`tv=40%`, cap `1.0x`) + veto Long saat `Pillar F <= -0.5` atau `G3 < -$150B`, MaxDD anjlok **87,3% → 44,6% (5d) / 32,6% (20d)** di `BTCUSD` (kalahkan *constant exposure* hingga `−17,9 pp`) dan **85,0% → 34,3% (5d) / 29,1% (20d)** di `ETHUSD`, sambil **menaikkan** Sharpe (`BTC 5d +1,257→+1,912`, `20d +0,801→+1,340`; `ETH 5d +1,216→+1,759`, `20d +0,884→+1,419`), stabil pada `D+1`, dan konsisten pada split pra-2021 vs pasca-2021. |
| **RQ-02** (Emas: `XAUUSD` & `XAGUSD`) | **A. Modifikasi Long/Short Simetris pada `IMPACT XAUUSD` (`M9`–`M12`)** | **FAIL** | Sharpe 20d full-sample mentok `+0,248..+0,274` (`hac_p > 0,05`, gagal target `>+0,40`), dan 60d pasca-2022 tetap negatif (`−0,187` s.d. `−0,500`) karena kaki SHORT melawan tren beli bank sentral 2022–2026. |
| **RQ-02** (Emas: `XAUUSD` & `XAGUSD`) | **B. Model Rezim Struktural Long-Only (`DEFLATION ∨ EBP ≥ +0,50 ∨ G3 > 0/+$150B`: `M7`/`M8`)** | **CONDITIONAL PASS** | Lolos penuh gate `Sharpe > +0,40` & `hac_p < 0,05` di `20d` & `60d`, `D=0` & `D+1`, tanpa merusak `1980–2021`: `M7` (`G3 > +$150B`) mencetak `Full 20d +0,495 (p=0,0050, D+1 +0,488)`, `Pre-2022 +0,452`, `Post-2022 +1,267 (60d +1,116 p=0,0009)` dengan MaxDD `32,0%` vs Buy-and-Hold `70,5%`; `M8` (`G3 > 0`) mencetak `Full 20d +0,571 (p=0,0003)`, `Pre-2022 +0,540`, `Post-2022 +1,126 (60d +0,956 p=0,0076)`. Tervalidasi silang pada `XAGUSD` (`+0,503` s.d. `+0,579`). Catatan jujur: `EBP ≥ +0,50` belum pernah aktif di 2022–2026 (`n=0`) dan `DEFLATION` hanya `n=21` hari pasca-2022. |
| **RQ-02** (Emas: ETF Flow) | **C. Pemisahan Horizon `etf_flow` Emas (5d Momentum vs 20d Mean-Reversion)** | **INCONCLUSIVE (sampel belum matang)** | `flows_daily.gld_tonnes` baru memiliki **82 hari** (`2026-08-05..2026-11-30`, `5d n=71`, `20d n=41–56`). `gld_5d_chg_t` justru ber-IC negatif di 5d (`−0,2222, p=0,1709`, Mom Sh `−1,890`), belum mendukung perubahan aturan produksi. |

---

## Bagian 1 — Riset Quant RQ-03: Kontrol Drawdown Kripto (`BTCUSD` & `ETHUSD`)

### 1.1 Cakupan Data & Parameter PIT
- **`BTCUSD`:** `2010-07-13 .. 2026-12-01` (`n=4.106` hari kerja US; median 20d realized vol tahunan `56,6%`, p75 `84,3%`, p90 `127,7%`; hari stres `Pillar F <= -0,5`: `223`; hari `G3 < -$150B`: `1.120`).
- **`ETHUSD`:** `2015-08-07 .. 2026-12-01` (`n=2.833` hari kerja US; median 20d realized vol tahunan `75,0%`, p75 `102,8%`, p90 `145,0%`; hari stres `Pillar F <= -0,5`: `223`; hari `G3 < -$150B`: `980`).
- **Volatilitas Terealisasi 20d (strictly PIT):** $\sigma_{20d}(t) = \text{std}(r_{t-19..t}, \text{ddof}=1)\cdot\sqrt{365}$ dihitung murni dari bar harga $\le t$. Skala eksposur $s_t = \text{clip}(\text{TV} / \max(\sigma_{20d}(t), 0.10), 0, 1.0)$ (tanpa leverage $> 1.0\times$).
- **Kontrol Anti-Deleveraging Palsu (`cMDD`):** Setiap strategi dibandingkan dengan benchmark *constant exposure* yang memegang eksposur tetap sama persis dengan rata-rata eksposur aktif strategi (`avg_active_exp`).

### 1.2 Forensik Akar Masalah Drawdown 82%–87%
Episode drawdown terbesar pada baseline `IMPACT` Long/Short pasca-`I-075`:
- **`BTCUSD` (5d/20d baseline MaxDD 87,3% / 85,1%):**
  1. `2011-06-09 .. 2013-07-05`: **−87,3%** (fase volatilitas ekstrem awal, 54% hari Long / 18% Short).
  2. `2022-11-09 .. 2025-01-21`: **−77,3%** (belum pulih di 5d/20d — **74,3%–86,1% hari dalam posisi SHORT** melawan reli pemulihan BTC $16k → $100k!).
  3. `2018-12-14 .. 2019-12-17` (20d): **−71,7%** (**73,1% hari SHORT** melawan pantulan $3,2k → $13k).
- **`ETHUSD` (5d/20d baseline MaxDD 85,0% / 82,3%):**
  1. `2018-12-14 .. 2019-12-17` (20d): **−82,4%** (**73,1% hari SHORT**).
  2. `2022-06-22 .. 2024-06-05` (20d): **−82,1%** (**89,2% hari SHORT**).
  3. `2015-08-10 .. 2017-01-04` (5d): **−85,0%**.

**Dekomposisi Kaki Long vs Short (Baseline Pasca-`I-075`):**
- `BTCUSD`: Long-only `5d Sh=+1,887 (20d +1,168, MDD 69,4%)` vs **Short-only `5d Sh=−0,170 (p=0,64), 20d Sh=−0,384 (p=0,28, MDD 90,7%)`**.
- `ETHUSD`: Long-only `5d Sh=+1,864 (20d +1,492, MDD 57,3%)` vs **Short-only `5d Sh=+0,243 (p=0,54), 20d Sh=−0,062 (p=0,86, MDD 86,1%)`**.

### 1.3 Hasil Eksperimen RQ-03 — `BTCUSD` (`2010–2026`)

| Varian | 5d Sh (`D=0`) | 5d Sh (`D+1`) | 5d MDD | `cMDD5` | `5d hac_p` | Avg Exp | 20d Sh (`D=0`) | 20d Sh (`D+1`) | 20d MDD | `cMDD20` | `20d hac_p` | nSig |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `buy_and_hold` | +1,248 | +1,246 | 93,2% | — | 0,0000 | 1,00 | +0,899 | +0,899 | 93,2% | — | 0,0000 | 4.086 |
| `baseline_ls` (I-075) | +1,257 | +1,260 | 87,3% | 87,3% | 0,0000 | 1,00 | +0,801 | +0,796 | 85,1% | 85,1% | 0,0010 | 3.013 |
| `ls + vol_tv40 + fg3_or` (FAIL) | +1,085 | +1,131 | 71,3% | 73,4% | 0,0000 | 0,68 | +0,838 | +0,823 | 73,0% | 71,1% | 0,0005 | 2.897 |
| `baseline_long_only` | +1,887 | +1,879 | 69,4% | 69,4% | 0,0000 | 1,00 | +1,168 | +1,169 | 69,5% | 69,5% | 0,0002 | 1.803 |
| `lo_plus_v50_fg3_veto` | +1,935 | +1,994 | **47,0%** | 56,2% | 0,0000 | 0,72 | +1,318 | +1,296 | **37,1%** | 55,9% | 0,0000 | 1.687 |
| **`lo_plus_v40_fg3_veto` (PASS)** | **+1,912** | **+1,986** | **44,6%** | 51,0% | 0,0000 | 0,63 | **+1,340** | **+1,309** | **32,6%** | 50,5% | 0,0000 | 1.687 |
| `lo_plus_v35_fg3_veto` (PASS) | +1,901 | +1,986 | **42,4%** | 47,6% | 0,0000 | 0,57 | +1,349 | +1,311 | **29,8%** | 47,0% | 0,0000 | 1.687 |
| `asym_L1_S025_v40_fg3` (PASS) | +1,389 | +1,446 | **51,7%** | 56,5% | 0,0000 | 0,44 | +0,966 | +0,945 | **40,8%** | 54,7% | 0,0001 | 2.897 |

### 1.4 Hasil Eksperimen RQ-03 — `ETHUSD` (`2015–2026`)

| Varian | 5d Sh (`D=0`) | 5d Sh (`D+1`) | 5d MDD | `cMDD5` | `5d hac_p` | Avg Exp | 20d Sh (`D=0`) | 20d Sh (`D+1`) | 20d MDD | `cMDD20` | `20d hac_p` | nSig |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `buy_and_hold` | +1,046 | +1,052 | 93,5% | — | 0,0000 | 1,00 | +0,914 | +0,916 | 93,5% | — | 0,0004 | 2.813 |
| `baseline_ls` (I-075) | +1,216 | +1,224 | 85,0% | 85,0% | 0,0000 | 1,00 | +0,884 | +0,854 | 82,3% | 82,4% | 0,0008 | 2.124 |
| `ls + vol_tv40 + fg3_or` (FAIL) | +0,921 | +0,928 | 73,1% | 59,0% | 0,0008 | 0,56 | +0,664 | +0,632 | 67,8% | 59,5% | 0,0101 | 2.018 |
| `baseline_long_only` | +1,864 | +1,921 | 57,3% | 57,3% | 0,0000 | 1,00 | +1,492 | +1,490 | 57,3% | 57,3% | 0,0001 | 1.147 |
| `lo_plus_v50_fg3_veto` | +1,779 | +1,855 | **37,1%** | 36,8% | 0,0000 | 0,59 | +1,445 | +1,447 | **33,4%** | 36,8% | 0,0002 | 1.041 |
| **`lo_plus_v40_fg3_veto` (PASS)** | **+1,759** | **+1,831** | **34,3%** | 30,7% | 0,0000 | 0,49 | **+1,419** | **+1,414** | **29,1%** | 30,7% | 0,0002 | 1.041 |
| `lo_plus_v35_fg3_veto` (PASS) | +1,749 | +1,819 | **32,0%** | 27,3% | 0,0000 | 0,43 | +1,400 | +1,390 | **26,6%** | 27,3% | 0,0003 | 1.041 |
| `asym_L1_S025_v40_fg3` (PASS) | +1,221 | +1,260 | **33,7%** | 38,3% | 0,0000 | 0,33 | +0,938 | +0,927 | **34,0%** | 40,1% | 0,0007 | 2.018 |

### 1.5 Stabilitas Split-Sample RQ-03 (`Pre-2021` vs `Post-2021`)

| Aset & Rezim | Varian | 5d Sharpe | 5d MDD | 20d Sharpe | 20d MDD |
|---|---|---:|---:|---:|---:|
| `BTCUSD` Pre-2021 | `baseline_ls` | +1,626 | 87,3% | +1,003 | 85,1% |
| `BTCUSD` Pre-2021 | `lo_plus_v40_fg3_veto` | **+2,224** | **44,6%** | **+1,537** | **32,6%** |
| `BTCUSD` Post-2021 | `buy_and_hold` | +0,432 | 76,6% | +0,476 | 76,6% |
| `BTCUSD` Post-2021 | `baseline_ls` | +0,249 | 77,3% | +0,194 | 77,2% |
| `BTCUSD` Post-2021 | `lo_plus_v40_fg3_veto` | **+0,793** | **34,1%** | **+0,690** | **28,6%** |
| `ETHUSD` Pre-2021 | `baseline_ls` | +1,473 | 85,0% | +1,090 | 82,3% |
| `ETHUSD` Pre-2021 | `lo_plus_v40_fg3_veto` | **+1,954** | **34,3%** | **+1,645** | **29,1%** |
| `ETHUSD` Post-2021 | `buy_and_hold` | +0,456 | 78,4% | +0,468 | 78,4% |
| `ETHUSD` Post-2021 | `baseline_ls` | +0,904 | 74,6% | +0,678 | 82,1% |
| `ETHUSD` Post-2021 | `lo_plus_v40_fg3_veto` | **+1,459** | **28,6%** | **+1,192** | **24,0%** |

**Kesimpulan Operasional RQ-03:** Gerbang defensif `Pillar F <= -0,5` atau `G3 < -$150B` + *20d vol-targeting* (`TV = 40%`, cap `1.0x`) bekerja **hanya jika** `HEADWIND` kripto diperlakukan sebagai konteks defensif (flat/kas atau short terbatas $\le 0.25\times$), bukan short 1:1 simetris. Penambahan veto `F/G3` secara spesifik menaikkan Sharpe 20d pasca-2021 dari `+0,403 → +0,690` di BTC (MDD `32,2% → 28,6%`) dan `+1,057 → +1,192` di ETH (MDD `27,3% → 24,0%`).

---

## Bagian 2 — Riset Quant RQ-02: Studi Split-Sample Rezim Struktural `XAUUSD` (`1980–2021` vs `2022–2026`)

### 2.1 Diagnostik Patahan Struktural (Spearman Rank IC & HAC p)

| Indikator (PIT) | Pre-2022 (`2003–2021`, `n=4.766`) 20d IC | Pre-2022 60d IC | Post-2022 (`2022–2026`, `n=1.209`) 20d IC | Post-2022 60d IC |
|---|---:|---:|---:|---:|
| `FRED:DFII10` (level) | `+0,1815` (`p=0,0003`) | `+0,3059` (`p=0,0002`) | `+0,0689` (`p=0,5124`) | `+0,2557` (`p=0,0844`) |
| `−Δ20d(DFII10)` (`real_yield` dir) | `−0,0216` (`p=0,6266`) | `−0,0262` (`p=0,5758`) | `+0,0953` (`p=0,2827`) | `+0,1007` (`p=0,3890`) |
| `G3 USD Liquidity (Δ13w)` | `−0,0014` (`p=0,9766`) | `−0,0889` (`p=0,2900`) | `−0,0050` (`p=0,9519`) | `−0,0571` (`p=0,6468`) |
| `FEDBOARD:EBP` (+45d lag) | `+0,0162` (`p=0,6361`, `1980+`) | `+0,0019` (`p=0,9726`) | `+0,0371` (`p=0,6948`) | `+0,0206` (`p=0,8978`) |

**Temuan Kuadran Dalio v2 pada `XAUUSD`:**
- `DEFLATION` adalah kuadran terbaik historis pra-2022 (`n=1.683`: `20d Sh=+0,513 p=0,0845`, `60d Sh=+0,619 p=0,0298`) dan full-sample (`n=1.704`: `60d Sh=+0,659 p=0,0189`), namun pasca-2022 hanya muncul `n=21` hari (sampel terlalu sempit untuk dijadikan satu-satunya pemicu).
- Pasca-2022 (`2022–2026`), `Buy-and-Hold XAUUSD` mencetak **20d Sh=`+0,937 (p=0,0114, MDD 36,0%)`** dan **60d Sh=`+0,973 (p=0,0098)`**, jauh di atas rata-rata `1980–2021` (`20d Sh=+0,222`, `60d Sh=+0,238`, `MDD 70,5%`). Karena itu, seluruh model Long/Short simetris yang men-short emas saat pengetatan QT (`G3 < -$150B`: `M3_g3_liquidity_ls` Post-2022 60d = **`−0,710 p=0,0334`**) mengalami kejatuhan tajam.

### 2.2 Perbandingan Model Rezim `XAUUSD` (`1980–2026`, Split Pra-2022 vs Pasca-2022)

| Model | Full 20d Sh (`p` / `D+1`) | Full 20d MDD | Pre-2022 20d Sh (`p`) | Post-2022 20d Sh (`p`) | Full 60d Sh (`p` / `D+1`) | Pre-2022 60d Sh | Post-2022 60d Sh (`p`) | nSig (Full / Post) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `Buy-and-Hold XAUUSD` | `+0,298` (`0,0109`) | 70,5% | `+0,222` (`0,0717`) | `+0,937` (`0,0114`) | `+0,320` (`0,0062`) | `+0,238` | `+0,973` (`0,0098`) | 11.751 / 1.209 |
| `M0_baseline_impact_ls` | `+0,254` (`0,0750` / `+0,262`) | 37,5% | `+0,281` (`0,0631`) | `+0,053` (`0,9007`) | `+0,187` (`0,1593` / `+0,191`) | `+0,256` | `−0,254` (`0,4393`) | 6.137 / 678 |
| `M0b_baseline_impact_lo` | `+0,380` (`0,0140` / `+0,383`) | 37,5% | `+0,342` (`0,0299`) | `+0,907` (`0,2009`) | `+0,337` (`0,0255` / `+0,341`) | `+0,322` | `+0,541` (`0,3816`) | 5.451 / 316 |
| `M4_defl_or_ebp_lo` | `+0,549` (`0,0156` / `+0,550`) | 32,0% | `+0,527` (`0,0206`) | `+8,237`* (`n=21`) | `+0,572` (`0,0082` / `+0,573`) | `+0,546` | `+18,863`* (`n=21`) | 2.868 / 21 |
| `M5_defl_ebp_g3_score_lo` | `+0,474` (`0,0074` / `+0,467`) | 32,0% | `+0,444` (`0,0151`) | `+1,045` (`0,1226`) | `+0,430` (`0,0102` / `+0,429`) | `+0,407` | `+0,923` (`0,0010`) | 4.690 / 240 |
| **`M7_defl_or_ebp_or_g3pos_lo`** | **`+0,495`** (`0,0050` / `+0,488`) | **32,0%** | **`+0,452`** (`0,0133`) | **`+1,267`** (`0,0504`) | **`+0,444`** (`0,0075` / `+0,444`) | **`+0,404`** | **`+1,116`** (`0,0009`) | 4.718 / 260 |
| **`M8_defl_or_ebp_or_g3any_lo`** | **`+0,571`** (`0,0003` / `+0,570`) | **32,0%** | **`+0,540`** (`0,0009`) | **`+1,126`** (`0,0806`) | **`+0,551`** (`0,0002` / `+0,551`) | **`+0,526`** | **`+0,956`** (`0,0076`) | 5.918 / 330 |
| `M12_impact_plus_defl_cond_ry_ls` | `+0,274` (`0,0511` / `+0,285`) | 39,3% | `+0,286` (`0,0537`) | `+0,180` (`0,6834`) | `+0,231` (`0,0783` / `+0,236`) | `+0,289` | `−0,187` (`0,5777`) | 6.860 / 695 |

*\*Catatan: `M4` hanya memiliki `n=21` hari aktif pasca-2022 karena `EBP >= +0,50` belum terjadi (`n=0`) dan `DEFLATION` hanya 21 hari di 2022–2026.*  
**Validasi Silang `XAGUSD` (`1982–2026`, B&H Full 20d `+0,297`, Post-2022 `+0,569`):**
- `M7_defl_or_ebp_or_g3pos_lo`: Full 20d **`+0,503 (p=0,0067, D+1 +0,503)`**, Pre-2022 **`+0,455 (p=0,0175)`**, Post-2022 **`+1,174`**.
- `M8_defl_or_ebp_or_g3any_lo`: Full 20d **`+0,579 (p=0,0004, D+1 +0,583)`**, Pre-2022 **`+0,556 (p=0,0010)`**, Post-2022 **`+0,922`**.

### 2.3 Pemisahan Horizon Arus ETF Emas (`flows_daily.gld_tonnes`)
- Cakupan DB saat ini: **82 baris** (`2026-08-05 .. 2026-11-30`), masih satu rezim pendek (~3,5 bulan).
- `gld_5d_chg_t`:
  - `5d` (`n=71`): `IC = −0,2222 (p=0,1709)`, Momentum Sh `−1,890 (p=0,1486)` vs Mean-Reversion Sh `+1,890`.
  - `20d` (`n=56`): `IC = +0,1571 (p=0,4681)`, Momentum Sh `−0,408 (p=0,5575)`.
- `gld_20d_chg_t`:
  - `5d` (`n=56`): `IC = +0,1615 (p=0,4685)`.
  - `20d` (`n=41`): `IC = +0,5393 (p=0,0111)`, namun sign-based Momentum Sh `−1,165 (p=0,2535)` akibat skew sampel sangat kecil.
- **Kesimpulan ETF Emas:** Belum cukup bukti statistik (`n < 100`, < 4 bulan); tetap tahan perubahan `etf_flow` sampai minimal 6–12 bulan observasi terkumpul bersama `pboc_gold` (`n=184` hari evaluasi).

---

## Bagian 3 — Audit Sensitivitas & Verifikasi Independen (PIT Read-Only)

Re-verifikasi independen langsung pada `/home/kresna/ark-watch/data/arkwatch.db` (`?mode=ro` + `PRAGMA query_only=ON`) menambahkan tiga uji ketat yang belum tercakup pada lintasan awal:

### 3.1 RQ-03: Konsistensi Annualisasi `sqrt(252)` vs `sqrt(365)`, Biaya Transaksi, & Kontrol `cMDD` `ETHUSD`
- **Ketidakkonsistenan annualisasi pada lintasan awal:** Return harian kripto di grid backtest dihitung pada **hari kerja AS (`~252` bar/tahun)**, sehingga mengalikan $\text{std}(r_{20d})$ dengan $\sqrt{365}$ melebih-lebihkan volatilitas tahunan sebesar $+20{,}3\%$ dan mengecilkan eksposur aktif secara artifisial.
- **Hasil uji `sqrt(252)` + *transaction-cost stress test* (`0 / 10 / 25 bps` per unit turnover portofolio harian *tranche*):**
  - `BTCUSD` (`lo_v40_fg3`, `sqrt(252)`, `avgExp=0,61`): 5d Sh `+1,999`, MDD **`36,2%`** (kalahkan `cMDD 50,1%` sebesar **`−13,9 pp`**), turnover `5,8×/thn`, daily Sharpe **`+1,43 → +1,41 (10 bps) → +1,39 (25 bps)`**; 20d Sh `+1,340`, MDD **`30,1%`** (kalahkan `cMDD 49,6%` sebesar **`−19,5 pp`**), turnover `2,8×/thn`, daily Sharpe **`+1,62 → +1,61 → +1,60`**.
  - `BTCUSD` (`asym_L1_S025_v40_fg3`, `sqrt(252)`, `avgExp=0,43`): 5d Sh `+1,451`, MDD **`45,2%`** (kalahkan `cMDD 55,7%`), turnover `7,3×/thn`, daily Sharpe `+1,39 → +1,37 → +1,33`; 20d Sh `+0,966`, MDD **`38,9%`** (kalahkan `cMDD 53,8%`), daily Sharpe `+1,57 → +1,56 → +1,54`.
  - `ETHUSD` (`lo_v40_fg3`, `sqrt(252)`, `avgExp=0,47`): 5d Sh `+1,795`, MDD **`30,6%`** vs **`cMDD 29,5%` (`+1,1 pp` lebih buruk)**; 20d Sh `+1,363`, MDD **`29,7%`** vs **`cMDD 29,5%` (`+0,2 pp`)**, turnover `4,0×/2,0×/thn`, daily Sharpe `+1,24 → +1,22 → +1,20` (5d) & `+1,35 → +1,34 → +1,33` (20d).
  - `ETHUSD` (`asym_L1_S025_v40_fg3`, `sqrt(252)`, `avgExp=0,31`): 5d Sh `+1,269`, MDD **`29,6%`** (kalahkan `cMDD 37,0%` sebesar **`−7,4 pp`**); 20d Sh `+0,922`, MDD **`35,2%`** (kalahkan `cMDD 38,7%` sebesar **`−3,5 pp`**), daily Sharpe `+1,21 → +1,19 → +1,17` (5d) & `+1,34 → +1,34 → +1,32` (20d).
- **Koreksi Kesimpulan RQ-03:** Strategi tahan biaya transaksi hingga `25 bps` dan tetap lolos gate `<55%` pada annualisasi `sqrt(252)` yang benar. Namun secara jujur, pada `ETHUSD` versi Long-Only (`lo_v40_fg3`) **tidak mengalahkan `cMDD`** — pemangkasan drawdown ETH pada mode Long-Only berasal dari penghapusan kaki short + rata-rata eksposur yang lebih rendah, bukan *dynamic vol-timing* murni; hanya `asym_L1_S025_v40_fg3` yang mengalahkan `cMDD` di **kedua** aset (`BTCUSD` & `ETHUSD`).

### 3.2 RQ-02: Audit 3 Sub-Era `XAUUSD` (`1980–2002` Pra-G3 vs `2003–2021` Dengan G3 vs `2022–2026`)
Karena `FRED:WALCL` baru dimulai `2002-12-18`, membelah `1980–2021` menjadi pra-G3 (`1980–2002`) dan era-G3 (`2003–2021`) mengungkap sumber alpha sebenarnya pada `M7` dan `M8`:

| Sub-Era | Model | Active % (`n`) | 20d Sharpe (`hac_p`) | 60d Sharpe (`hac_p`) | Catatan vs Buy-and-Hold |
|---|---|---:|---:|---:|---|
| `1980–2002` (tanpa G3) | `Buy-and-Hold` | 100,0% (`5.745`) | `−0,079` (`0,6364`) | `−0,080` (`0,6214`) | Pasar bear sekuler emas 22 tahun |
| `1980–2002` (tanpa G3) | `M7` / `M8` (`DEFL ∨ EBP`) | 20,4% (`1.170`) | **`+0,566`** (`0,1046`) | **`+0,556`** (`0,0853`) | **Sumber utama alpha berlebih vs B&H** |
| `2003–2021` (dengan G3) | `Buy-and-Hold` | 100,0% (`4.760`) | **`+0,591`** (`0,0011`) | **`+0,652`** (`0,0003`) | Pasar bull sekuler |
| `2003–2021` (dengan G3) | `M7` (`G3 > +$150B`) | 49,7% (`2.365`) | `+0,405` (`0,1035`) | `+0,358` (`0,1312`) | **Tertinggal `−0,19` s.d. `−0,29` di bawah B&H** |
| `2003–2021` (dengan G3) | `M8` (`G3 > 0`) | 76,6% (`3.646`) | `+0,601` (`0,0027`) | `+0,630` (`0,0012`) | Aktif 76,6% — nyaris proksi B&H |
| `2022–2026` (pasca-2022) | `Buy-and-Hold` | 100,0% (`1.205`) | **`+0,929`** (`0,0122`) | **`+0,973`** (`0,0099`) | Tren beli bank sentral |
| `2022–2026` (pasca-2022) | `M7` (`G3 > +$150B`) | 19,8% (`239`) | `+1,032` (`0,1301`) | `+0,906` (`0,0022`) | 20d `p>0,05`, 60d < B&H, absen 80% hari |
| `2022–2026` (pasca-2022) | `M8` (`G3 > 0`) | 25,6% (`308`) | `+0,928` (`0,1625`) | `+0,764` (`0,0245`) | Di bawah B&H di 20d & 60d, absen 74% hari |

- **Koreksi Kesimpulan RQ-02:** Keunggulan full-sample `M7`/`M8` di atas Buy-and-Hold (`+0,496`/`+0,607` vs `+0,295`) berasal hampir seluruhnya dari filter **`DEFLATION ∨ EBP ≥ +0,50` pada era `1980–2002`** (menghindari pasar bear emas 22 tahun). Pada era `2003–2021` maupun `2022–2026`, penambahan cabang `G3` tidak mengalahkan Buy-and-Hold. Oleh karena itu, `RQ-02` tetap **CONDITIONAL PASS (hanya sebagai overlay konteks defensif/rezim Long-biased, BUKAN timer aktif pengganti `IMPACT XAUUSD`)** hingga seri `pboc_gold` dan `etf_flow` mencapai kematangan $\ge 12$ bulan.

---

## Rekomendasi Tindak Lanjut (Menunggu Persetujuan Owner)
1. **RQ-03 (Siap Implementasi Sebagai Risk Context Layer):** Tambahkan metrik kontekstual PIT `crypto_risk_context` (20d realized vol dengan annualisasi `sqrt(252)` yang konsisten dengan grid hari kerja + `vol_scale` target 40% + flag defensif `Pillar F <= -0,5` / `G3 < -$150B` + label asimetris bahwa `HEADWIND` kripto = rezim defensif/kas atau short terbatas $\le 0,25\times$, bukan auto-short 1:1) tanpa mengubah rumus skor `pillars.py`.
2. **RQ-02 (Pertahankan Sebagai Overlay Konteks Rezim Long-Biased — Jangan Jadikan Timer G3 Aktif):** Tampilkan indikator rezim defensif logam (`DEFLATION ∨ EBP ≥ +0,50`) sebagai konteks tambahan di `IMPACT XAUUSD/XAGUSD`, sambil mempertahankan `etf_flow` & `pboc_gold` di antrean akumulasi data hingga minimal 12 bulan.
