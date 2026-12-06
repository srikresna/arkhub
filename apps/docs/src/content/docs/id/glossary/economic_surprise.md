---
title: "Economic Surprise Index (ESI) & Distribusi Sigma (σ)"
description: "Indeks kejutan data ekonomi AS yang menggabungkan selisih angka aktual vs konsensus ekonom lintas indikator makro yang dinormalisasi terhadap deviasi standar historis 5-tahun (σ) dengan peluruhan eksponensial 90 hari."
sidebar:
  label: "economic_surprise"
---

- **Kode Istilah**: `economic_surprise`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Indeks kejutan data ekonomi AS yang menggabungkan selisih angka aktual vs konsensus ekonom lintas indikator makro yang dinormalisasi terhadap deviasi standar historis 5-tahun (σ) dengan peluruhan eksponensial 90 hari.

## Formula & Spesifikasi

$$
z_i = (Actual_i - Consensus_i) / \sigma_{5y}(winsor 4\times MAD) \quad \cdot \quad ESI_t = \Sigma  z_i\cdot e^(-\Delta t/90d) / \Sigma  e^(-\Delta t/90d)
$$

## Landasan Analitik

Pasar finansial bersifat forward-looking sehingga konsensus sudah tercermin dalam harga sebelum rilis. Riset Chiara Scotti (2016, Journal of Monetary Economics) membuktikan bahwa kejutan terstandarisasi (surprise z-score) menggerakkan yield 2Y, Dolar AS, dan indeks saham jauh lebih kuat daripada level absolut indikator makro itu sendiri. Penyaringan outlier berbasis 4×MAD menjaga σ tidak rusak oleh anomali ekstrem seperti COVID-2020.

## Dampak Pasar

ESI positif kuat (> +0.40σ) mendorong repricing hawkish pada yield 2Y & penguatan USD/aset siklikal; ESI negatif (< −0.40σ) mendorong ekspektasi pemangkasan bunga & pelemahan USD.

## Referensi

- Scotti (2016, Journal of Monetary Economics: Surprise and Uncertainty Indexes)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
