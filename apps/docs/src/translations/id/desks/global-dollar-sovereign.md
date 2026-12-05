---
title: "Meja Dolar Global, Basis Cross-Currency & Arus Modal Kedaulatan"
description: "Meja institusional khusus yang memantau basis XCCY CIP FX terkalibrasi pasangan memakai kurva BoE SONIA OIS majemuk kontinu dan JSDA Tokyo GC Repo, likuiditas berlebih ECB, arus mingguan MoF Jepang, arus Resmi vs Swasta US Treasury TIC, BIS GLI, serta cadangan emas IMF COFER/IRFCL."
sidebar:
  order: 2
---

**Meja Dolar Global & Arus Modal Kedaulatan** memantau kelangkaan pendanaan USD lepas pantai, repatriasi obligasi institusi lintas batas, dan realokasi cadangan devisa bank sentral lintas negara G10 serta pemegang cadangan utama pasar berkembang.

[Buka Meja Dolar Global di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)

## 1. Kurva Suku Bunga Pendek Eksak & Basis XCCY Terkalibrasi Pasangan

Mengukur deviasi Covered Interest Parity (CIP) secara akurat menuntut pencocokan forward points futures FX CME dengan kurva pasar uang bebas-risiko jangka pendek yang sesungguhnya, bukan yield obligasi kupon multi-tahun yang terdistorsi:

| Pasangan Mata Uang | Jangkar Suku Bunga Pendek Asing | Tag Kualitas Kurva | Ambang Kelangkaan |
|---|---|---|---|
| **EURUSD** | ECB `€STR` + kurva pendek AAA Eurosystem | `ois_exact` | `<= −25 bp` (`MILD <= −15 bp`) |
| **GBPUSD** | **Kurva Spot BoE SONIA OIS** (`GLOBAL:OIS_1M_UK`..`2Y_UK`) memakai forward majemuk kontinu eksak `(exp(z2·t2 − z1·t1) − 1) / τ` | `ois_exact` | `<= −25 bp` (`MILD <= −15 bp`) |
| **USDJPY** | **JSDA Tokyo GC Repo Rate (`GLOBAL:JSDA_TRR_ON_JP`..`1Y_JP`)** forward faktor diskonto eksak tersambung ke JGB MoF 1Y/2Y (`GLOBAL:YIELD_1Y_JP`) | `secured_repo_curve` | `<= −45 bp` (`MILD <= −30 bp`) |
| **AUDUSD** | Proksi yield pendek kedaulatan dengan deadband ±30 bp lebih lebar | `sovereign_proxy` | `<= −40 bp` (penjagaan proksi) |

## 2. Arus Modal Kedaulatan & Valuasi MTM Bulan-Sama IMF

| Blok Sinyal | Seri Kanonik | Wawasan Analitik |
|---|---|---|
| **Arus Mingguan MoF Jepang & BoJ** | `MOF_BOJ:JP_OUTWARD_BONDS`, `MOF_BOJ:JP_INWARD_TOTAL`, `MOF_BOJ:BOJ_MONETARY_BASE` | Arus keluar obligasi negatif multi-pekan menandai repatriasi modal perusahaan asuransi jiwa dan dana pensiun Jepang ke JPY |
| **Arus Modal US Treasury TIC** | `TIC:UST_HOLDINGS_OFFICIAL`, `TIC:UST_HOLDINGS_BELGIUM`, `TIC:UST_NET_OFFICIAL`, `TIC:UST_NET_PRIVATE` | Memisahkan pengelolaan cadangan bank sentral yang kurang sensitif harga dari arus modal carry swasta asing |
| **Eurosystem & Kredit Global BIS** | `ECB:EXCESS_LIQ`, `ECB:BTP_10Y`, `ECB:BUND_10Y`, `GLOBAL:BIS_GLI_USD` | Melacak fragmentasi obligasi Eropa (`BTP − Bund`) serta pertumbuhan kredit dolar lepas pantai global (jeda PIT `+90H`) |
| **IMF COFER & Emas Bank Sentral IRFCL** | `IMF:COFER_USD_SHARE`, `IMF:IRFCL_GOLD_TONNES_*`, `IMF:IRFCL_GOLD_USD_BN_*` | Membandingkan pelaporan emas terhadap **median MTM sesama negara pada bulan pelaporan yang sama** (bukan spot terkini), membedakan pelapor `MTM`, India (`RBI_90PCT`), dan Singapura (`HIST_COST`) |
| **Positioning CFTC COT FX** | `COT:EURUSD_Z3Y`, `COT:USDJPY_Z3Y`, `COT:GBPUSD_Z3Y`, `COT:AUDUSD_Z3Y`, `COT:DXY_Z3Y` | Mengonfirmasi kepadatan spekulasi FX terhadap arus modal kedaulatan struktural |

## 3. Referensi Terkait & Alat Live

- **Glosarium**: [`fx_xccy_cip_basis`](/id/glossary/fx_xccy_cip_basis/) · [`mof_jp_weekly_flows`](/id/glossary/mof_jp_weekly_flows/) · [`tic_capital_flows`](/id/glossary/tic_capital_flows/) · [`imf_cofer_irfcl`](/id/glossary/imf_cofer_irfcl/)
- **Workbench Quant**: [Diagnostik Struktural (BSADF & BIS-105)](/id/quant/diagnostics-2025/) · [Musiman, GLI v2 & Divergensi](/id/quant/seasonality-gli-divergence/)
- **Terminal Live**: [Buka Meja Dolar Global ↗](https://watch.srikresna.tech/?page=desk_global_fx)
