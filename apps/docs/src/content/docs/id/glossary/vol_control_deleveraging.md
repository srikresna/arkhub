---
title: "Vol-Control Mechanical Leverage & Deleveraging Trigger"
description: "Model leverage mekanis dana target-volatilitas (seperti S&P Risk Control) yang menyesuaikan eksposur berdasarkan maksimum volatilitas terealisasi 10/20/60 hari, beserta ambang kejutan harian eksak |r*_{t+1}| yang memaksa penjualan otomatis."
sidebar:
  label: "vol_control_deleveraging"
---

- **Kode Istilah**: `vol_control_deleveraging`
- **Domain**: `derivatives`
- **Tahap Lapis**: `main`

## Definisi

Model leverage mekanis dana target-volatilitas (seperti S&P Risk Control) yang menyesuaikan eksposur berdasarkan maksimum volatilitas terealisasi 10/20/60 hari, beserta ambang kejutan harian eksak |r*_{t+1}| yang memaksa penjualan otomatis.

## Formula & Spesifikasi

$$
L_t = min(L\_max, \sigma_{target} / max(RV10, RV20, RV60)) \quad \cdot \quad |r*_{t+1}| = \sqrt{\max(0, (10/A)\sigma_{trig}^2 - \Sigma _{i=0..8} r_{t-i}^2)}
$$

## Landasan Analitik

Dana vol-control dan risk-parity institusional menggunakan jendela maksimum antara volatilitas cepat (10D/20D) dan lambat (60D) agar merespons lonjakan volatilitas seketika namun menaikkan leverage kembali secara lambat (Moreira & Muir, 2017). Solusi tertutup |r*_{t+1}| memetakan tepat seberapa besar guncangan 1 hari yang memicu suplai mekanis.

## Dampak Pasar

Ketika leverage mendekati L_max dan |r*_{t+1}| mengecil di bawah 1,5%, satu hari koreksi tajam cukup memicu aksi jual mekanis lanjutan lintas ekuitas dan aset berisiko.

## Referensi

- Moreira & Muir (2017), Volatility-Managed Portfolios, Journal of Finance 72(4)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)
- **Istilah Glosarium Terkait**: [`dealer_gex_zero_gamma`](/id/glossary/dealer_gex_zero_gamma/) · [`cta_trend_pivots`](/id/glossary/cta_trend_pivots/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cme)
