---
title: "Yield Curve Slope (10Y−3M & 2s10s)"
description: "Kemiringan kurva imbal hasil obligasi pemerintah AS yang membandingkan tenor panjang (10Y) terhadap tenor pendek (3M untuk intermediasi perbankan dan 2Y untuk siklus kebijakan FOMC)."
sidebar:
  label: "curve_slope"
---

- **Kode Istilah**: `curve_slope`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Kemiringan kurva imbal hasil obligasi pemerintah AS yang membandingkan tenor panjang (10Y) terhadap tenor pendek (3M untuk intermediasi perbankan dan 2Y untuk siklus kebijakan FOMC).

## Formula & Spesifikasi

$$
Slope\_10Y3M = FRED:T10Y3M \quad \cdot \quad Slope\_2s10s = DGS10 - DGS2 \quad \cdot \quad Inverted if < 0.00\%
$$

## Landasan Analitik

Estrella & Mishkin (1998) membuktikan spread 10Y−3M merupakan prediktor resesi 4-kuartal paling akurat secara historis karena ketika suku bunga pendanaan jangka pendek (3M) melebihi imbal hasil kredit jangka panjang (10Y), margin intermediasi bank menyempit dan kredit melambat. Spread 2s10s melengkapinya dengan membaca ekspektasi pasar apakah suku bunga 2 tahun ke depan terlalu restriktif terhadap pertumbuhan jangka panjang. Keduanya ditampilkan berdampingan bersama seluruh tenor 1.5M–30Y agar transisi un-inversion tidak disalahartikan sebagai sinyal Risk-On prematur.

## Dampak Pasar

Inversi dalam (< 0%) menandakan pengetatan moneter yang menekan kredit; un-inversion cepat yang dipicu jatuhnya yield 2Y/3M biasanya terjadi menjelang pelonggaran darurat dan lonjakan volatilitas ekuitas.

## Referensi

- Estrella & Mishkin (1998, Review of Economics and Statistics 80(1))
- Engstrom & Sharpe (2019, Financial Analysts Journal 75(4))

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_curve)
