---
title: "Protokol Anti Look-Ahead (Strict PIT)"
description: "Metodologi evaluasi point-in-time: vintage first-print ALFRED, jeda publikasi resmi, Newey-West HAC, block bootstrap, BH-FDR, dan uji D=0 vs D+1."
---

## Cakupan Evaluasi & Data PIT

| Dimensi | Nilai Terverifikasi |
|---|---|
| Mode Evaluasi | Point-in-Time Ketat (Tanpa Look-Ahead) |
| Rentang Histori Panjang | `1973-01-01` .. `2026-12-01` (**13,535** hari bursa) |
| Rentang Overlap Fase 1+2 | `2026-09-02` .. `2026-12-01` (**61** hari bursa) |
| Observasi First-Print ALFRED | **52,835** |
| Observasi Ber-Lag Publikasi | **201,422** |
| Resampling Bootstrap | `D=0`: **500×** · `D+1`: **200×** (seed `42`) |

## Gerbang Statistik Inti

```mermaid
flowchart LR
  RAW["Official Releases<br/>ALFRED First-Print + Lag Gate"] --> ASOF["As-Of Market Snapshot<br/>release_ts <= eval_ts"]
  ASOF --> EXEC["Execution Horizons<br/>D=0 Close & D+1 Lagged"]
  EXEC --> GATES["Statistical Gates<br/>Newey-West HAC + Block Bootstrap<br/>+ BH-FDR (q < 0.05)"]
  GATES --> CLASS["Verdict Classification<br/>CONFIRMED_EDGE | IMPROVED | NOISE"]
```

$$
\widehat{\operatorname{Var}}_{\text{HAC}} = \hat{\gamma}_0 + 2\sum_{\ell=1}^{L}\left(1 - \frac{\ell}{L+1}\right)\hat{\gamma}_\ell, \qquad q_{(i)} = \min_{k \ge i}\left(\frac{m}{k}\,p_{(k)}\right)
$$

### Strict As-Of Point-in-Time (PIT) Join

```text
official release timestamp ≤ t (52.835 first-print ALFRED) | ts + official publication lag schedule ≤ t (201.422 lag-modeled)
```

Pada tanggal evaluasi t, mesin hanya membaca angka yang benar-benar sudah dipublikasikan pada atau sebelum tanggal t. Data revisi masa depan tidak pernah terlihat, dan harga historis dideduplikasi deterministik (D-026) tanpa baris catatan anomali terkarantina.

**Referensi:** Federal Reserve Bank of St. Louis ALFRED Vintages · D-005 · D-026

### Newey-West HAC t-stat & p-value

```text
Var_HAC = γ_0 + 2 Σ_{l=1..L} (1 − l/(L+1)) · γ_l, bandwidth L = H (horizon 5d/20d/60d)
```

Mengoreksi autokorelasi dan heteroskedastisitas akibat return berjangka yang saling bertumpuk (overlapping returns) sehingga p-value tidak menipu.

**Referensi:** Newey & West (1987), Econometrica 55(3)

### Circular Block Bootstrap (500× D=0 · 200× D+1)

```text
Resample contiguous blocks of length b ≈ H over 500 draws to test Sharpe & mean return against fat tails
```

Mengacak blok tanggal berurutan (mempertahankan struktur klaster volatilitas dan ekor tebal) untuk menguji apakah Sharpe tidak terjadi secara kebetulan.

**Referensi:** Politis & Romano (1992; 1994), Journal of the American Statistical Association

### Non-Overlapping Subsample

```text
Subsample every H-th business day (step = 5, 20, or 60) → zero return overlap
```

Mengambil sampel terpisah tepat setiap H hari kerja sehingga nol tumpang tindih return sebagai verifikasi tambahan di samping HAC.

**Referensi:** Hodrick (1992), Review of Financial Studies

### Spearman Rank IC & Benjamini-Hochberg FDR

```text
IC = ρ_s(signal_t, R_{t,H}) | BH-FDR q_(i) = min_{k≥i} (m/k · p_(k))
```

Korelasi peringkat non-parametrik mengukur daya prediksi monotonik, lalu koreksi BH-FDR mengendalikan proporsi temuan palsu saat menguji puluhan indikator dan 14 aset bersamaan.

**Referensi:** Benjamini & Hochberg (1995), JRSS-B 57(1) · Grinold & Kahn (2000)

### Drop-One Ablation (ΔSharpe) & Sensitivitas D=0 vs D+1

```text
ΔSharpe_k = Sharpe_full − Sharpe_{without k} (on driver k presence mask) | R_{t,H} = (P_{t+lag+H} − P_{t+lag}) / P_{t+lag}
```

Mengukur kontribusi bersih tiap driver hanya pada hari ketika driver tersebut aktif hadir, serta menguji ulang seluruh sinyal masuk 1 hari kerja setelah penutupan (D+1) untuk membuang ilusi eksekusi penutupan.

**Referensi:** ΦARK WATCH I-074 & I-075 Calibration Protocol

## Jadwal Jeda Publikasi Resmi

Untuk seri makro tanpa vintage first-print ALFRED, evaluasi point-in-time menerapkan syarat ketat `tanggal_observasi + jeda_publikasi <= tanggal_evaluasi` agar rilis masa depan tidak pernah bocor ke uji historis.

| ID Seri | Jeda Publikasi |
|---|---:|
| `GLOBAL:BIS_CREDIT_GAP_US` | 240 hari |
| `GLOBAL:BIS_CREDIT_GAP_AU` | 180 hari |
| `GLOBAL:BIS_CREDIT_GAP_CA` | 180 hari |
| `GLOBAL:BIS_CREDIT_GAP_CH` | 180 hari |
| `GLOBAL:BIS_CREDIT_GAP_GB` | 180 hari |
| `NYFED:HLW_RSTAR` | 150 hari |
| `FRED:DRTSCILM` | 135 hari |
| `FRED:GDPNOW` | 120 hari |
| `BOC:BOS_INDICATOR` | 90 hari |
| `SNB:FX_INTERVENTION_QTR_CHF` | 90 hari |
| `FRED:CFNAIMA3` | 60 hari |
| `FRED:DALLAS_TRIM_12M` | 60 hari |
| `FRED:PCEPILFE` | 60 hari |
| `FRED:NEWORDER` | 56 hari |
| `ECB:BLS_CORP_TIGHTENING` | 45 hari |
| `FEDBOARD:EBP` | 45 hari |
| `FEDBOARD:EBP_RECPROB` | 45 hari |
| `FEDBOARD:GZ_SPREAD` | 45 hari |
| `FRED:CPIAUCSL` | 45 hari |
| `RBNZ:COMMODITY_TOT_IDX` | 45 hari |
| `FRED:SAHMREALTIME` | 37 hari |
| `CLEVE:EXPINF_1Y` | 35 hari |
| `FRED:JPNASSETS` | 35 hari |
| `NYFED:MCT` | 35 hari |
| `RBA:CPI_TRIMMED_MEAN_YOY` | 35 hari |
| `RBA:CPI_WEIGHTED_MEDIAN_YOY` | 35 hari |
| `RBA:CPI_YOY` | 35 hari |
| `RBA:WPI_YOY` | 35 hari |
| `RBNZ:CPI_NONTRADABLE_YOY` | 35 hari |
| `RBNZ:CPI_YOY` | 35 hari |
| `RBNZ:INFL_EXP_2Y` | 35 hari |
| `ECB:EUROSTAT_UNEMP` | 32 hari |
| `ECB:CES_INFL_1Y` | 30 hari |
| `ECB:CES_INFL_3Y` | 30 hari |
| `GLOBAL:BIS_REER_AU` | 30 hari |
| `GLOBAL:BIS_REER_CA` | 30 hari |
| `GLOBAL:BIS_REER_CH` | 30 hari |
| `GLOBAL:BIS_REER_NZ` | 30 hari |
| `RBNZ:BALANCE_SHEET_TOTAL` | 25 hari |
| `RBNZ:FX_RESERVES_NZD` | 25 hari |
| `SNB:BALANCE_SHEET_TOTAL` | 25 hari |
| `SNB:FX_RESERVES_CHF` | 25 hari |
| `BOC:BCPI_ENERGY` | 21 hari |
| `BOC:BCPI_EX_ENERGY` | 21 hari |
| `BOC:BCPI_TOTAL` | 21 hari |
| `BOC:CPI_COMMON` | 21 hari |
| `BOC:CPI_HEADLINE` | 21 hari |
| `BOC:CPI_MEDIAN` | 21 hari |
| `BOC:CPI_TRIM` | 21 hari |
| `EODHD:CMDI` | 21 hari |
| `ABS:AU_UNEMP_RATE` | 20 hari |
| `FEDBOARD:FCIG_1YR` | 20 hari |
| `FEDBOARD:FCIG_3YR` | 20 hari |
| `MOF_BOJ:BOJ_JGB_HOLDINGS` | 15 hari |
| `MOF_BOJ:TANKAN_LARGE_MFG_DI` | 15 hari |
| `MOF_BOJ:TANKAN_LARGE_NONMFG_DI` | 15 hari |
| `RBA:ICP_BASE_USD` | 15 hari |
| `RBA:ICP_BULK_USD` | 15 hari |
| `RBA:ICP_RURAL_USD` | 15 hari |
| `RBA:ICP_TOTAL_USD` | 15 hari |
| `FRED:CCSA` | 12 hari |
| `FRED:TOTBKCR` | 8 hari |
| `FRED:TOTLL` | 8 hari |
| `FRED:DEXJPUS` | 7 hari |
| `FRED:DEXUSEU` | 7 hari |
| `GEO:GPRD` | 7 hari |
| `FRED:ANFCI` | 5 hari |
| `FRED:ICSA` | 5 hari |
| `FRED:ECBASSETSW` | 4 hari |
| `BOC:BALANCE_SHEET_TOTAL` | 3 hari |
| `FRED:DEXCHUS` | 3 hari |
| `GLOBAL:BOE_APF_GILTS` | 3 hari |
| `RBA:BALANCE_SHEET_TOTAL` | 3 hari |
| `RBA:ES_BALANCES` | 3 hari |
| `SNB:SIGHT_DEPOSITS_DOMESTIC` | 3 hari |
| `SNB:SIGHT_DEPOSITS_TOTAL` | 3 hari |
| `BOC:GOC_10Y` | 1 hari |
| `BOC:GOC_2Y` | 1 hari |
| `BOC:GOC_3Y` | 1 hari |
| `BOC:GOC_5Y` | 1 hari |
| `BOC:GOC_7Y` | 1 hari |
| `BOC:GOC_LONG` | 1 hari |
| `EODHD:FS_EFFR_SOFR` | 1 hari |
| `EODHD:FS_EFFR_TARGET_MID` | 1 hari |
| `EODHD:FS_OBFR_EFFR` | 1 hari |
| `EODHD:FS_SOFR_TARGET_LOWER` | 1 hari |
| `EODHD:FS_TARGET_UPPER_SOFR` | 1 hari |
| `EODHD:FS_TGCR_BGCR` | 1 hari |
| `FISCAL:TGA_DAILY` | 1 hari |
| `FRED:BAMLH0A0HYM2` | 1 hari |
| `FRED:COMPOUT` | 1 hari |
| `FRED:DCPF3M` | 1 hari |
| `FRED:DEXCAUS` | 1 hari |
| `FRED:DEXSZUS` | 1 hari |
| `FRED:DEXUSAL` | 1 hari |
| `FRED:DEXUSNZ` | 1 hari |
| `FRED:DFF` | 1 hari |
| `FRED:DTWEXBGS` | 1 hari |
| `FRED:RRPONTSYD` | 1 hari |
| `FRED:SOFR` | 1 hari |
| `FRED:WALCL` | 1 hari |
| `FRED:WRESBAL` | 1 hari |
| `GLOBAL:POLICY_BOC` | 1 hari |
| `GLOBAL:POLICY_BOJ` | 1 hari |
| `GLOBAL:POLICY_RBA` | 1 hari |
| `GLOBAL:POLICY_RBNZ` | 1 hari |
| `GLOBAL:POLICY_SNB` | 1 hari |
| `GLOBAL:UK_BEI_5Y` | 1 hari |
| `GLOBAL:YIELD_2Y_DE` | 1 hari |
| `GLOBAL:YIELD_2Y_UK` | 1 hari |
| `NYFED:ACMTP10` | 1 hari |
| `OFR:FSI_TOTAL` | 1 hari |
| `RBA:ACGB_10Y` | 1 hari |
| `RBA:ACGB_2Y` | 1 hari |
| `RBA:ACGB_3Y` | 1 hari |
| `RBA:ACGB_5Y` | 1 hari |
| `RBA:INDEXED_10Y` | 1 hari |
| `RBA:TWI` | 1 hari |
| `RBNZ:BKBM_30D` | 1 hari |
| `RBNZ:BKBM_60D` | 1 hari |
| `RBNZ:BKBM_90D` | 1 hari |
| `RBNZ:NZGB_10Y` | 1 hari |
| `RBNZ:NZGB_1Y` | 1 hari |
| `RBNZ:NZGB_2Y` | 1 hari |
| `RBNZ:NZGB_5Y` | 1 hari |
| `RBNZ:OCR` | 1 hari |
| `RBNZ:ON_CASH_RATE` | 1 hari |
| `RBNZ:SWAP_10Y` | 1 hari |
| `RBNZ:SWAP_1Y` | 1 hari |
| `RBNZ:SWAP_2Y` | 1 hari |
| `RBNZ:SWAP_5Y` | 1 hari |
| `SNB:CONFED_10Y` | 1 hari |
| `SNB:CONFED_1Y` | 1 hari |
| `SNB:CONFED_20Y` | 1 hari |
| `SNB:CONFED_2Y` | 1 hari |
| `SNB:CONFED_30Y` | 1 hari |
| `SNB:CONFED_5Y` | 1 hari |
| `CBOE:SKEW` | 0 hari |
| `CBOE:VIX6M` | 0 hari |
| `CBOE:VIX9D` | 0 hari |
| `FRED:DFII10` | 0 hari |
| `FRED:DGS10` | 0 hari |
| `FRED:DGS2` | 0 hari |
| `FRED:DPCREDIT` | 0 hari |
| `FRED:ECBDFR` | 0 hari |
| `FRED:GVZCLS` | 0 hari |
| `FRED:IORB` | 0 hari |
| `FRED:OVXCLS` | 0 hari |
| `FRED:T10Y3M` | 0 hari |
| `FRED:VIXCLS` | 0 hari |
| `FRED:VXNCLS` | 0 hari |
| `FRED:VXVCLS` | 0 hari |
| `GLOBAL:POLICY_BOE` | 0 hari |
| `GLOBAL:YIELD_2Y_JP` | 0 hari |
| `NYFED:SRF_TOTAL` | 0 hari |
| `YAHOO:MOVE` | 0 hari |

[Pantau Audit Sinyal Walk-Forward Live di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)
