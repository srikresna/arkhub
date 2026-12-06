---
title: "Siklus Makro Korporasi (Altman-Z, Revisi EPS, Buyback, AI CapEx & NLP Transkrip)"
description: "Agregat bottom-up kesehatan neraca dan siklus laba korporasi S&P 500: persentase emiten non-keuangan di zona stres Altman Z-Score, difusi revisi EPS analis, arus buyback TTM, belanja modal AI hyperscaler, eksposur pendapatan Tiongkok, dan sentimen NLP transkrip earnings."
sidebar:
  label: "corporate_macro_cycle"
---

- **Kode Istilah**: `corporate_macro_cycle`
- **Domain**: `insider`
- **Tahap Lapis**: `local`

## Definisi

Agregat bottom-up kesehatan neraca dan siklus laba korporasi S&P 500: persentase emiten non-keuangan di zona stres Altman Z-Score, difusi revisi EPS analis, arus buyback TTM, belanja modal AI hyperscaler, eksposur pendapatan Tiongkok, dan sentimen NLP transkrip earnings.

## Formula & Spesifikasi

$$
EPS\_Diffusion = (Up - Down) / Total \times  100\% \quad \cdot \quad Distress_\% = Count(AltmanZ < 1.81) / NonFin\_Sample \times  100\%
$$

## Landasan Analitik

Data makro top-down pemerintah terbit dengan jeda 1–3 bulan, sementara laporan keuangan korporasi dan revisi EPS merekam kondisi margin, permintaan kredit, dan belanja modal secara langsung dari neraca emiten. Altman Z-Score (Altman, 1968) mengukur kerapuhan solvabilitas non-keuangan, difusi revisi EPS menangkap infleksi siklus laba lebih cepat dari laba aktual, dan analisis tema transkrip (tarif, margin, AI CapEx, resesi) mengekstrak tekanan biaya di tingkat manajemen.

## Dampak Pasar

Difusi revisi EPS positif dengan buyback dan AI CapEx kuat menopang tren bullish ES1/NQ1; kenaikan distress Altman-Z atau lonjakan sebutan resesi/tarif menekan saham siklikal dan kredit korporasi.

## Referensi

- Altman (1968, Journal of Finance: Financial Ratios, Discriminant Analysis and the Prediction of Corporate Bankruptcy)
- Loughran & McDonald (2011, Journal of Finance: Textual Analysis in Financial Disclosures)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`sec_insider`](/id/glossary/sec_insider/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_equity)
