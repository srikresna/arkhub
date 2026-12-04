---
title: "Kritzman Absorption Ratio & Turbulence Index"
description: "Pengukur kerentanan sistemik pasar lintas 14 aset: Absorption Ratio mengukur porsi varians total yang diserap oleh beberapa faktor utama teratas (tight coupling), sedangkan Turbulence Index mengukur jarak Mahalanobis lintas aset dari norma kovarians historis."
sidebar:
  label: "absorption_ratio"
---

- **Kode Istilah**: `absorption_ratio`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Pengukur kerentanan sistemik pasar lintas 14 aset: Absorption Ratio mengukur porsi varians total yang diserap oleh beberapa faktor utama teratas (tight coupling), sedangkan Turbulence Index mengukur jarak Mahalanobis lintas aset dari norma kovarians historis.

## Formula & Spesifikasi

$$
AR = (\Sigma _{i=1..n} \sigma ^2_{E_i}) / (\Sigma _{j=1..N} \sigma ^2_{A\_j}) \quad \cdot \quad Turb_t = (r_t - \mu )^T \Sigma ^{-1} (r_t - \mu )
$$

## Landasan Analitik

Kritzman, Li, Page & Rigobon (2011) membuktikan bahwa krisis pasar besar umumnya didahului oleh lonjakan Absorption Ratio (pasar menjadi terlalu terhubung sehingga guncangan di satu sektor segera menjalar ke seluruh kelas aset). Sementara itu, Turbulence Index menangkap hari-hari ketika korelasi antar aset pecah sekaligus volatilitas melonjak.

## Dampak Pasar

Lonjakan perubahan terstandar AR (AR Shift > +1σ) atau lonjakan persentil Turbulence > 90% menandakan manfaat diversifikasi sedang menyusut dan menuntut pengurangan leverage lintas portofolio.

## Referensi

- Kritzman, Li, Page & Rigobon (2011), Principal Components as a Measure of Systemic Risk, Journal of Portfolio Management 37(4)
- Kritzman & Li (2010), Skulls, Financial Turbulence, and Risk Management, Financial Analysts Journal 66(5)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Korelasi Lintas Aset & Risiko Sistemik](/id/quant/cross-asset-systemic/)
- **Istilah Glosarium Terkait**: [`global_liquidity_cycle`](/id/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/id/glossary/inst_retail_divergence/) · [`market_seasonality`](/id/glossary/market_seasonality/) · [`bsadf_explosiveness`](/id/glossary/bsadf_explosiveness/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)
