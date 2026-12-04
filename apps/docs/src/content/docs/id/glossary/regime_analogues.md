---
title: "Historical Regime Analogues (Mahalanobis, Cosine & RBP)"
description: "Mesin pencari analog rezim makro sepanjang arsip Point-in-Time 1973–2026 yang mengukur kemiripan kondisi 6-Pilar saat ini terhadap sejarah memakai Mahalanobis Distance, Cosine Similarity, dan Relevance-Based Prediction (RBP) beserta kipas return ke depan."
sidebar:
  label: "regime_analogues"
---

- **Kode Istilah**: `regime_analogues`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Mesin pencari analog rezim makro sepanjang arsip Point-in-Time 1973–2026 yang mengukur kemiripan kondisi 6-Pilar saat ini terhadap sejarah memakai Mahalanobis Distance, Cosine Similarity, dan Relevance-Based Prediction (RBP) beserta kipas return ke depan.

## Formula & Spesifikasi

$$
d\_M(x, y) = \sqrt{(x-y}^T \Sigma ^{-1} (x-y)) \quad \cdot \quad cos(x,y) = (x\cdot y)/(\|x\|\|y\|) \quad \cdot \quad r\_ij = sim(x_i, x\_j) + info(x_i)
$$

## Landasan Analitik

Jarak Mahalanobis memperhitungkan korelasi antar pilar sehingga dua pilar yang bergerak bersama tidak dihitung ganda; Cosine Similarity menangkap keselarasan arah vektor makro; sedangkan Relevance-Based Prediction (Czasonis, Kritzman & Turkington, 2022) memadukan kemiripan dan ketidakterdugaan (informativeness) untuk menghasilkan bobot peramalan probabilistik non-parametrik.

## Dampak Pasar

Menyajikan distribusi empiris P10–P90 return 20D/60D lintas aset dari episode sejarah terdekat (misalnya 1994, 2000, 2018, 2022) untuk mengkalibrasi ekspektasi risiko dan peluang secara realistis.

## Referensi

- Czasonis, Kritzman & Turkington (2022), Relevance-Based Prediction: A Transparent and Adaptive Alternative to Machine Learning, Journal of Financial Data Science
- Mahalanobis (1936), On the Generalized Distance in Statistics

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsip Rezim Historis & Analog](/id/quant/analogues-pit/)
- **Istilah Glosarium Terkait**: [`global_liquidity_cycle`](/id/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/id/glossary/inst_retail_divergence/) · [`market_seasonality`](/id/glossary/market_seasonality/) · [`bsadf_explosiveness`](/id/glossary/bsadf_explosiveness/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_analogues)
