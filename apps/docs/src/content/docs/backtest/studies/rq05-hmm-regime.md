---
title: "Studi Riset Kuantitatif PIT — RQ-05: Uji Out-of-Sample 3-State Gaussian HMM vs Kompas Utama v2"
description: "Uji out-of-sample PIT 2010–2026 terhadap 3-state GaussianHMM yang menjadi bukti penolakan untuk produksi."
sidebar:
  order: 4
---

:::note[Sinkronisasi Sumber: docs/research/rq05_hmm_pit_study_2026-12-02.md]
Laporan studi PIT ini disinkronkan langsung dari arsip riset `ark-watch` dengan mode database read-only tanpa modifikasi angka.
:::

**Tanggal:** 2026-12-02  
**Database:** `/home/kresna/ark-watch/data/arkwatch.db` (produksi, strictly read-only `?mode=ro` + `PRAGMA query_only=ON`)  
**Mesin PIT:** `arkwatch/qa/hmm_pit_study.py` + `arkwatch/qa/calibration_backtest.py` (`AsOfMarketStore`, strictly filtered forward probability $P(S_t \mid x_{1:t})$, refit bulanan expanding PIT, tanpa *smoothed look-ahead*)  
**Status Kode Produksi:** **TIDAK DIAKTIFKAN (REJECTED FOR PRODUCTION)** — `arkwatch/signals/pillars.py` tetap utuh.

---

## Ringkasan Eksekutif & Putusan Pass Gate

| Aspek | Hasil | Putusan |
|---|---|---|
| **Audit Kedalaman Data (`PHILLY:ADS`)** | Hanya `16` baris realtime (`2026-08-22 .. 2026-11-21`) di `arkwatch.db` — **gagal depth-gate F0 (`2005+`)**. | **BLOCKED (5-fitur literal); diuji 3 varian 2005–2026** |
| **Pass Gate RQ-05** (`ΔSharpe OOS ≥ +0,10` atau pengurangan `MaxDD ≥ 10%` di atas Kompas Utama v2 lintas `≥ 3/5` aset utama pada `D=0` & `D+1`) | **0 dari 12 kombinasi** (3 set fitur × 4 mode strategi) lolos gerbang `≥ 3/5` aset (maksimal `2/5`). | **FAIL / REJECTED** |
| **Kinerja Ekuitas AS (`ES1`, `NQ1`)** | HMM standalone mencetak Sharpe negatif (`ES1 −0,284` s.d. `−0,732` `p=0,030`; `NQ1 −0,258` s.d. `−0,674`, MaxDD `58–70%`), dan seluruh overlay HMM menurunkan Sharpe Kompas Utama v2 (`ES1 +0,212 → −0,128..+0,056`, `NQ1 +0,381 → −0,007..+0,163`). | **DEGRADASI NYATA** |
| **Gerbang Diagnostik E2 (`hmm-regime-detection.md §8`)** | Agreement vs Kompas hanya `44,3%–61,2%` (target `≥ 70%`); stabilitas refit `corr > 0,80` hanya `71,7%–77,0%` bulan (mean `0,744–0,826`); `40–43` episode penurunan 3-bulan berturut pada OOS log-likelihood. | **FAIL E2** |

---

## 1. Desain Uji & Audit Anti-Look-Ahead

1. **Data-Depth Audit (`arkwatch.db`):**
   - `PHILLY:ADS` hanya memiliki `16` baris (`2026-08-22..2026-11-21`). Karena itu riset menjalankan tiga varian penuh `2005-01-07..2026-12-01` dengan *burn-in* 5 tahun (`2005–2009`, memuat krisis GFC 2008–2009 dalam pelatihan awal) dan evaluasi out-of-sample **`2010-01-04 .. 2026-12-01`** (`n = 4.238` hari kerja AS, `204` refit bulanan):
     - **`spec_4f_no_ads`:** 4 fitur eksak dari spesifikasi RQ-05 yang tersedia sejak 2005 (`FRED:CFNAI`, `FRED:T10Y3M`, `FRED:VIXCLS`, `EODHD:CMDI`).
     - **`surrogate_5f_icsa`:** 5 fitur dengan `FRED:ICSA` (klaim pengangguran mingguan, salah satu komponen inti indeks ADS) menggantikan `PHILLY:ADS`.
     - **`tier2_6f_usd`:** 5 fitur + momentum dolar `FRED:DTWEXBGS` (`Δ20d`, Tier-2 `hmm-regime-detection.md §5.2`).
2. **Protokol PIT & Anti-Leakage:**
   - Seluruh fitur ditarik via `AsOfMarketStore` (menghormati vintage `first-print` ALFRED dan `PUBLICATION_LAG_DAYS`: `CFNAI +60d`, `CMDI +21d`, `ICSA +5d`, `T10Y3M/VIXCLS 0d`).
   - Standardisasi rolling 5 tahun (`window=1260`, `min_periods=252`, `ddof=0`, clip `±5σ`) strictly causal.
   - Setiap bulan (`204/204` konvergen), `DiagGaussianHMM` (`K=3`, kovarians diagonal, ordering-by-variance `0=CALM`, `1=MID`, `2=STRESS`) di-fit ulang hanya pada $X[t \le t_m]$ (multi-seed `(1, 7, 42)` pada awal dan tiap 12 bulan, warm-start bulanan).
   - Probabilitas harian $P(S_t \mid x_{1:t})$ dihitung menggunakan *exact forward filter* dengan parameter beku dari $t_m \le t$ (terverifikasi unit test `tests/unit/test_hmm_pit_study.py`: mutasi data masa depan memberi perubahan `0.0` bit-exact).

---

## 2. Diagnostik Stabilitas & Deteksi Krisis (`2010-01-04 .. 2026-12-01`)

| Varian | Refit Konvergen | Median / Mean Corr Refit (`% > 0,80`) | OOS LL Mean (`3-step drops`) | Agreement Kompas | COVID-19 Peak `P(STRESS)` (First `≥ 0,50`) | 2022 Peak `P(STRESS)` | Durasi Ekspektasi Akhir `[CALM, MID, STRESS]` | Distribusi Stasioner Akhir |
|---|---:|---:|---:|---:|---|---:|---|---|
| `spec_4f_no_ads` | `204/204` | `0,9865` / `0,8259` (`77,0%`) | `−4,8418` (`43`) | `61,2%` | `1,000` (`2020-03-18`) | `1,000` | `[117,8h, 110,0h, 59,4h]` | `[27,9%, 46,2%, 25,9%]` |
| `surrogate_5f_icsa` | `204/204` | `0,9896` / `0,7679` (`73,2%`) | `−5,9564` (`40`) | `51,9%` | `1,000` (`2020-03-19`) | `1,000` | `[105,3h, 151,5h, 76,1h]` | `[35,9%, 42,9%, 21,2%]` |
| `tier2_6f_usd` | `204/204` | `0,9777` / `0,7435` (`71,7%`) | `−7,3285` (`43`) | `44,3%` | `1,000` (`2020-02-27`) | `1,000` | `[144,9h, 198,1h, 92,2h]` | `[35,4%, 44,0%, 20,6%]` |

**Akar Kegagalan Struktural:** Pada krisis COVID-19, `spec_4f_no_ads` dan `surrogate_5f_icsa` baru menembus `P(STRESS) ≥ 0,50` pada **18–19 Maret 2020** (3 hari bursa sebelum dasar S&P 500 23 Maret 2020!) lalu bertahan lengket (`59–92` hari kerja) sehingga mem-veto atau men-short seluruh fase pemulihan V-shaped. Selain itu, korelasi antar-refit jatuh di bawah `0,80` pada `23%–28%` bulan akibat pergeseran batas kluster varians.

---

## 3. Hasil Perbandingan Out-of-Sample vs Kompas Utama v2 (`20d`, `D=0`, `2010–2026`)

### 3.1 Varian `spec_4f_no_ads` (`CFNAI, T10Y3M, VIXCLS, CMDI`)

| Aset | Kompas v2 Baseline (Sh / `hac_p` / MDD) | HMM Standalone (Sh / `hac_p` / MDD) | Kompas + Stress Veto `P≥0,60` (Sh / MDD) | Kompas + HMM Agree (Sh / `hac_p` / MDD) | Kompas × `(1−P_stress)` (Sh / MDD vs `cMDD`) |
|---|---|---|---|---|---|
| **`ES1`** | `+0,212` (`0,490` / `34,4%`) | `−0,284` (`0,285` / `58,3%`) | `−0,018` (`34,5%`) | `−0,112` (`0,745` / `37,6%`) | `+0,023` (`33,6%` vs `28,8%`) |
| **`NQ1`** | `+0,381` (`0,215` / `46,1%`) | `−0,258` (`0,325` / `65,8%`) | `+0,163` (`46,1%`) | `+0,075` (`0,826` / `45,6%`) | `+0,158` (`45,9%` vs `39,2%`) |
| **`XAUUSD`** | `−0,051` (`0,868` / `44,0%`) | `+0,228` (`0,398` / `38,6%`) | `−0,083` (`44,8%`) | `−0,106` (`0,756` / `45,5%`) | `+0,152` (`30,2%` vs `38,0%`) |
| **`BTCUSD`** | `+0,618` (`0,064` / `92,5%`) | `+0,552` (`0,079` / `98,3%`) | `+0,539` (`92,5%`) | `+0,556` (`0,133` / `92,5%`) | `+0,529` (`92,5%` vs `87,0%`) |
| **`DXY`** | `+0,134` (`0,655` / `15,7%`) | `+0,253` (`0,358` / `27,0%`) | `+0,200` (`15,7%`) | `+0,561` (`0,088` / `7,4%`) | `+0,044` (`14,0%` vs `13,0%`) |

### 3.2 Varian `surrogate_5f_icsa` (`ICSA, CFNAI, T10Y3M, VIXCLS, CMDI`)

| Aset | Kompas v2 Baseline | HMM Standalone | Kompas + Stress Veto | Kompas + HMM Agree | Kompas × `(1−P_stress)` (vs `cMDD`) |
|---|---|---|---|---|---|
| **`ES1`** | `+0,212` (`34,4%`) | **`−0,732` (`p=0,030` / `61,2%`)** | `−0,012` (`34,1%`) | `−0,088` (`36,3%`) | `−0,009` (`33,9%` vs `30,9%`) |
| **`NQ1`** | `+0,381` (`46,1%`) | **`−0,674` (`p=0,046` / `70,0%`)** | `+0,162` (`46,1%`) | `+0,138` (`41,4%`) | `+0,120` (`48,6%` vs `41,8%`) |
| **`XAUUSD`** | `−0,051` (`44,0%`) | `+0,219` (`27,5%`) | `−0,078` (`44,5%`) | `−0,119` (`45,9%`) | `+0,033` (`37,8%` vs `41,9%`) |
| **`BTCUSD`** | `+0,618` (`92,5%`) | `+0,130` (`99,6%`) | `+0,525` (`92,5%`) | `+0,537` (`92,5%`) | `+0,515` (`92,5%` vs `89,3%`) |
| **`DXY`** | `+0,134` (`15,7%`) | `+0,590` (`p=0,094` / `12,4%`) | `+0,204` (`15,7%`) | `+0,593` (`p=0,068` / `7,1%`) | `+0,056` (`15,1%` vs `14,0%`) |

### 3.3 Ringkasan Putusan Gerbang RQ-05 (Lintas Seluruh 3 Varian, `D=0` & `D+1`)

| Varian | Mode Terbaik | Aset Lolos (`ΔSh ≥ +0,10` ∨ `MDD ≥ 10%`) `D=0` / `D+1` | Gerbang `≥ 3/5` |
|---|---|---:|---|
| `spec_4f_no_ads` | `hmm_standalone` (`XAUUSD`, `DXY`) | `2/5` / `2/5` | **FAIL** |
| `surrogate_5f_icsa` | `hmm_standalone` (`XAUUSD`, `DXY`) | `2/5` / `2/5` | **FAIL** |
| `tier2_6f_usd` | `kompas_hmm_agree` / `stress_scale` (`BTCUSD`, `DXY`/`XAUUSD`) | `2/5` / `2/5` | **FAIL** |

---

## 4. Kesimpulan Operasional

1. **Tetap Tolak HMM di Produksi (`REJECTED_OOS_FAIL`):** Gaussian HMM 3-state tidak lolos gerbang RQ-05 maupun gerbang E2 (`hmm-regime-detection.md §8`). Model ini terlambat masuk saat guncangan cepat, terlalu persisten saat pemulihan, menurunkan Sharpe indeks saham AS secara tajam, dan kalah jauh dibandingkan gerbang transparan berbasis aturan (`Kompas Utama v2`, `Kuadran Dalio v2`, `FEDBOARD:EBP ≥ +0,50`, dan `RQ-03` `Pillar F + G3 + Vol-Scaling 40%`).
2. **Satu-satunya Catatan Positif Minor:** `kompas_hmm_agree` memperbaiki `DXY` (`+0,134 → +0,403..+0,593`, MDD `15,7% → 6,8%–7,4%`), namun `hac_p > 0,068` dan hanya terjadi di 1/5 aset sehingga tidak membenarkan kompleksitas 44 parameter non-transparan.
3. **Prasyarat Jika Dibuka Ulang di Masa Depan:** Memerlukan backfill historis `PHILLY:ADS` (1960–2026) dan rancangan ulang model rezim (mis. 2-state Markov-switching khusus ekspansi/resesi), bukan 3-state GaussianHMM atas z-score volatilitas harian.
