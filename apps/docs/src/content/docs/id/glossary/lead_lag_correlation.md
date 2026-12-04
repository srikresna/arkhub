---
title: "Lead–Lag Cross-Correlation (±20D · Bartlett & Bonferroni)"
description: "Pemindaian korelasi silang antar dua seri makro atau aset pada pergeseran waktu −20 hingga +20 hari bursa dengan penjagaan statistik Bartlett Standard Error dan ambang signifikansi Bonferroni untuk menyaring hubungan kebetulan."
sidebar:
  label: "lead_lag_correlation"
---

- **Kode Istilah**: `lead_lag_correlation`
- **Domain**: `quant`
- **Tahap Lapis**: `local`

## Definisi

Pemindaian korelasi silang antar dua seri makro atau aset pada pergeseran waktu −20 hingga +20 hari bursa dengan penjagaan statistik Bartlett Standard Error dan ambang signifikansi Bonferroni untuk menyaring hubungan kebetulan.

## Formula & Spesifikasi

$$
\rho (k) = Corr(\Delta X_t, \Delta Y_{t+k}) for k \in  [-20, +20] \quad \cdot \quad SE\_Bartlett \approx  1/\sqrt{N} \quad \cdot \quad Threshold\_Bonf = z_{1 - \alpha /(2\cdot 41)} / \sqrt{N}
$$

## Landasan Analitik

Memindai 41 lag tanpa koreksi pengujian berganda hampir selalu memunculkan satu puncak korelasi acak. Penerapan kesalahan baku Bartlett dan batas Bonferroni memastikan hanya hubungan pendahulu yang benar-benar signifikan secara statistik pada grid hari bursa yang seragam yang dinyatakan valid.

## Dampak Pasar

Membantu menguji secara objektif apakah pergerakan yield, likuiditas, atau dolar benar-benar mendahului harga aset target sebelum menjadikannya acuan timing swing.

## Referensi

- Bartlett (1946), On the Theoretical Specification and Sampling Properties of Autocorrelated Time-Series
- Box, Jenkins, Reinsel & Ljung (2015), Time Series Analysis: Forecasting and Control

## Model & Istilah Terkait

- **Spesifikasi Model**: [Korelasi Lintas Aset & Risiko Sistemik](/id/quant/cross-asset-systemic/)
- **Istilah Glosarium Terkait**: [`global_liquidity_cycle`](/id/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/id/glossary/inst_retail_divergence/) · [`market_seasonality`](/id/glossary/market_seasonality/) · [`bsadf_explosiveness`](/id/glossary/bsadf_explosiveness/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)
