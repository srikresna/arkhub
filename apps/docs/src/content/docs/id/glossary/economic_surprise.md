---
title: "Economic Surprise Index (ESI) & Distribusi Sigma (σ)"
description: "Indeks kejutan data ekonomi AS yang menggabungkan selisih angka aktual vs konsensus ekonom lintas indikator makro yang dinormalisasi terhadap deviasi standar historis 5-tahun (σ) dengan peluruhan eksponensial 90 hari."
sidebar:
  label: "economic_surprise"
---

- **Kunci Glosarium**: `economic_surprise`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Indeks kejutan data ekonomi AS yang menggabungkan selisih angka aktual vs konsensus ekonom lintas indikator makro yang dinormalisasi terhadap deviasi standar historis 5-tahun (σ) dengan peluruhan eksponensial 90 hari.

## Formula & Spesifikasi

```text
z_i = (Actual_i − Consensus_i) / σ_5y(winsor 4×MAD) · ESI_t = Σ z_i·e^(−Δt/90d) / Σ e^(−Δt/90d)
```

## Landasan Analitik

Pasar finansial bersifat forward-looking sehingga konsensus sudah tercermin dalam harga sebelum rilis. Riset Chiara Scotti (2016, Journal of Monetary Economics) membuktikan bahwa kejutan terstandarisasi (surprise z-score) menggerakkan yield 2Y, Dolar AS, dan indeks saham jauh lebih kuat daripada level absolut indikator makro itu sendiri. Penyaringan outlier berbasis 4×MAD menjaga σ tidak rusak oleh anomali ekstrem seperti COVID-2020.

## Dampak Pasar

ESI positif kuat (> +0.40σ) mendorong repricing hawkish pada yield 2Y & penguatan USD/aset siklikal; ESI negatif (< −0.40σ) mendorong ekspektasi pemangkasan bunga & pelemahan USD.

## Referensi

- Scotti (2016, Journal of Monetary Economics — Surprise and Uncertainty Indexes)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
