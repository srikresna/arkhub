---
title: "OFR Cleared Bilateral DVP Repo (Rate & Volume)"
description: "Suku bunga overnight (REPO-DVP_AR_OO-P) dan total volume harian (REPO-DVP_TV_TOT-P) transaksi repo bilateral Treasury AS yang dikliringkan melalui FICC Delivery-versus-Payment (DVP), diterbitkan resmi oleh Office of Financial Research (OFR) Departemen Keuangan AS."
sidebar:
  label: "ofr_dvp_repo"
---

- **Kunci Glosarium**: `ofr_dvp_repo`
- **Domain**: `macro`
- **Tahap Lapis**: `raw`

## Definisi

Suku bunga overnight (REPO-DVP_AR_OO-P) dan total volume harian (REPO-DVP_TV_TOT-P) transaksi repo bilateral Treasury AS yang dikliringkan melalui FICC Delivery-versus-Payment (DVP), diterbitkan resmi oleh Office of Financial Research (OFR) Departemen Keuangan AS.

## Formula & Spesifikasi

```text
OFR_DVP_Spread_bp = (OFR:REPO_DVP_RATE − FRED:IORB) × 100 · Volume = OFR:REPO_DVP_VOL / 10^9 ($B)
```

## Landasan Analitik

Segmen DVP bilateral adalah tempat hedge fund dan dealer membiayai posisi basis Treasury dan obligasi spesifik. Ketegangan kolateral atau kelangkaan neraca dealer sering muncul lebih dahulu pada suku bunga DVP bilateral dibanding tri-party repo maupun SOFR agregat, menjadikannya sensor dini kelangkaan likuiditas pasar uang AS.

## Dampak Pasar

Melebarnya OFR DVP − IORB ≥ +12 bp menandakan tekanan neraca dealer dan risiko deleveraging lintas aset berisiko.

## Referensi

- Office of Financial Research (OFR) Short-Term Funding Monitor (data.financialresearch.gov)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
