---
title: "Faktor Kurva Fixed-Income (2s5s10s Curvature, Front-End 1Y−3M & Kink)"
description: "Empat sinyal institusional dari kurva par US Treasury penuh (1M–30Y): Curvature Belly Butterfly 2s5s10s, Jalur Kebijakan Front-End (1Y−3M & 6M−3M), T-Bill Kink (3M−1M), dan Dislokasi Likuiditas 20Y."
sidebar:
  label: "curve_factors"
---

- **Kode Istilah**: `curve_factors`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Empat sinyal institusional dari kurva par US Treasury penuh (1M–30Y): Curvature Belly Butterfly 2s5s10s, Jalur Kebijakan Front-End (1Y−3M & 6M−3M), T-Bill Kink (3M−1M), dan Dislokasi Likuiditas 20Y.

## Formula & Spesifikasi

$$
2s5s10s = 2\times 5Y - (2Y + 10Y) \quad \cdot \quad FrontEnd = 1Y - 3M \& 6M - 3M \quad \cdot \quad BillKink = 3M - 1M \quad \cdot \quad Kink20Y = 20Y - 0.5\times (10Y + 30Y)
$$

## Landasan Analitik

Litterman & Scheinkman (1991, Journal of Fixed Income) membuktikan >98% variasi kurva obligasi dijelaskan 3 faktor PCA: Level, Slope, dan Curvature (2s5s10s Butterfly). Belly 5Y yang murah (+bp tinggi) secara historis menandai puncak hawkish FOMC menjelang pivot kebijakan. Sementara spread 1Y−3M & 6M−3M mengikuti Engstrom & Sharpe (2019, FAJ) sebagai ukuran langsung harga pasar atas pemangkasan/kenaikan bunga FOMC 2–4 rapat ke depan, dan 20Y Kink memantau stres likuiditas pasar obligasi jangka panjang.

## Dampak Pasar

1Y−3M negatif dalam (≤ −25bp) menandakan pasar sudah memprice-in pemangkasan bunga The Fed (tailwind emas & obligasi); 2s5s10s melonjak positif menandakan puncak tekanan hawkish; 20Y Kink ≥ +20bp menandakan stres suplai/likuiditas obligasi jangka panjang.

## Referensi

- Litterman & Scheinkman (1991, Journal of Fixed Income: Common Factors Affecting Bond Returns)
- Engstrom & Sharpe (2019, FAJ 75(4): Near-Term Forward Yield Spread)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_curve)
