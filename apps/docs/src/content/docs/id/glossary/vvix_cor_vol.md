---
title: "CBOE VVIX Vol-of-Vol & Korelasi Tersirat (COR1M / COR3M)"
description: "Diagnostik permukaan volatilitas ekuitas institusional yang menggabungkan indeks CBOE VVIX (volatilitas tersirat 30 hari pada opsi VIX untuk mengukur permintaan konveksitas proteksi risiko ekor) dengan indeks Korelasi Tersirat CBOE 1 bulan dan 3 bulan (COR1M, COR3M) yang mengekstrak korelasi berpasangan rata-rata antar konstituen S&P 500 bersama RVX dan VIX1D."
sidebar:
  label: "vvix_cor_vol"
---

- **Kode Istilah**: `vvix_cor_vol`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Diagnostik permukaan volatilitas ekuitas institusional yang menggabungkan indeks CBOE VVIX (volatilitas tersirat 30 hari pada opsi VIX untuk mengukur permintaan konveksitas proteksi risiko ekor) dengan indeks Korelasi Tersirat CBOE 1 bulan dan 3 bulan (COR1M, COR3M) yang mengekstrak korelasi berpasangan rata-rata antar konstituen S&P 500 bersama RVX dan VIX1D.

## Formula & Spesifikasi

$$
VVIX / VIX \quad \cdot \quad COR_{1M} = (\sigma _{SPX}^2 - \Sigma  w_{i}^2 \sigma _{i}^2) / (\Sigma _{i\neq j} w_{i} w_{j} \sigma _{i} \sigma _{j}) \quad \cdot \quad \Delta COR = COR_{1M} - COR_{3M}
$$

## Landasan Analitik

Harga opsi VIX (VVIX) menangkap premi risiko atas perubahan volatilitas itu sendiri (Park, 2015), sehingga lonjakan VVIX sebelum spot VIX mencerminkan akumulasi lindung nilai ekor oleh institusi. Sementara itu, perbandingan volatilitas indeks S&P 500 terhadap rata-rata tertimbang volatilitas saham konstituennya (Driessen, Maenhout & Vilkov, 2009) memisahkan rezim dispersi selektif dari rezim risiko makro sistemik ketika COR1M menembus di atas COR3M.

## Dampak Pasar

VVIX di atas 110 bersamaan dengan kenaikan COR1M dan inversi COR1M > COR3M menandakan de-risking makro sistemik lintas ekuitas dan kredit ketika manfaat diversifikasi saham menyusut; sebaliknya, COR1M rendah dengan VVIX terkendali menopang rotasi siklikal selektif.

## Referensi

- CBOE Global Markets (2023), VVIX & S&P 500 Implied Correlation Index Methodologies
- Driessen, Maenhout & Vilkov (2009), The Price of Correlation Risk: Evidence from Equity Options, Journal of Finance 64(3)
- Park (2015), Volatility-of-Volatility Risk, Review of Financial Studies 28(11)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Korelasi Lintas Aset & Risiko Sistemik](/id/quant/cross-asset-systemic/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=risk_vol)
