---
title: "Diebold–Yilmaz 8-Hub GFEVD Spillover (TCI)"
description: "Jaringan transmisi guncangan terarah berbasis Generalized Forecast Error Variance Decomposition (GFEVD) pada 8 simpul makro utama (ES1, DFII10, DXY, XAUUSD, CL1, HY_OAS, BTCUSD, VIX) untuk mengukur Total Connectedness Index (TCI) serta membedakan pengirim guncangan bersih (Net Transmitter) dari penerima (Net Receiver)."
sidebar:
  label: "diebold_yilmaz_gfevd"
---

- **Kode Istilah**: `diebold_yilmaz_gfevd`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Jaringan transmisi guncangan terarah berbasis Generalized Forecast Error Variance Decomposition (GFEVD) pada 8 simpul makro utama (ES1, DFII10, DXY, XAUUSD, CL1, HY_OAS, BTCUSD, VIX) untuk mengukur Total Connectedness Index (TCI) serta membedakan pengirim guncangan bersih (Net Transmitter) dari penerima (Net Receiver).

## Formula & Spesifikasi

$$
\theta _{ij}^g(H) = [\sigma _{jj}^{-1} \Sigma _{h=0}^{H-1} (e_i^T A\_h \Sigma  e\_j)^2] / [\Sigma _{h=0}^{H-1} (e_i^T A\_h \Sigma  A\_h^T e_i)] \quad \cdot \quad TCI = (1/N) \Sigma _{i\neq j} \theta ̃_{ij}^g(H)
$$

## Landasan Analitik

Berbeda dari korelasi biasa yang simetris tanpa arah, kerangka Diebold & Yilmaz (2012) berbasis vektor autoregresif (VAR) dan dekomposisi Koop–Pesaran–Potter tahan terhadap urutan variabel (order-invariant) sehingga dapat melacak sumber asal guncangan makro secara presisi.

## Dampak Pasar

Mengidentifikasi simpul dominan hari ini (misalnya apakah yield riil DFII10 atau spread kredit HY_OAS yang menjadi pengirim guncangan utama ke ekuitas, emas, dan kripto) serta memberi peringatan dini saat TCI menembus rezim keterhubungan tinggi.

## Referensi

- Diebold & Yilmaz (2012), Better to Give than to Receive: Predictive Directional Measurement of Volatility Spillovers, International Journal of Forecasting 28(1)
- Pesaran & Shin (1998), Generalized Impulse Response Analysis in Linear Multivariate Models, Economics Letters

## Model & Istilah Terkait

- **Spesifikasi Model**: [Korelasi Lintas Aset & Risiko Sistemik](/id/quant/cross-asset-systemic/)
- **Istilah Glosarium Terkait**: [`global_liquidity_cycle`](/id/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/id/glossary/inst_retail_divergence/) · [`market_seasonality`](/id/glossary/market_seasonality/) · [`bsadf_explosiveness`](/id/glossary/bsadf_explosiveness/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)
