---
title: "Kurva Yield Treasury AS (Spektrum Penuh O/N s.d. 30Y)"
description: "Struktur imbal hasil obligasi pemerintah AS dari tenor sangat pendek (EFFR, 1.5M, 3M) hingga jangka panjang (2Y, 7Y, 10Y, 20Y, 30Y), beserta dekomposisinya menjadi Real Yield (TIPS), Breakeven Inflasi, dan ACM Term Premium."
sidebar:
  label: "yield_curve"
---

- **Kode Istilah**: `yield_curve`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Struktur imbal hasil obligasi pemerintah AS dari tenor sangat pendek (EFFR, 1.5M, 3M) hingga jangka panjang (2Y, 7Y, 10Y, 20Y, 30Y), beserta dekomposisinya menjadi Real Yield (TIPS), Breakeven Inflasi, dan ACM Term Premium.

## Formula & Spesifikasi

$$
Nominal(t) \approx  Real\_TIPS(t) + Breakeven(t) = Expected\_Rate\_Path(t) + ACM\_Term\_Premium(t)
$$

## Landasan Analitik

Setiap segmen kurva membaca mekanisme berbeda: ujung depan (EFFR, 1.5M–3M, 2Y) merefleksikan kebijakan FOMC 0–24 bulan ke depan (Engstrom & Sharpe, 2019), perut kurva (5Y–10Y) menjadi tingkat diskonto utama korporasi, KPR, saham, dan emas, sementara ujung panjang (20Y–30Y) menangkap risiko fiskal, pasokan lelang, dan inflasi jangka panjang (Adrian–Crump–Moench, 2013). Mesin quant menggunakan 2Y & 10Y−3M di Pilar A dan 10Y TIPS & ACM 10Y di Pilar B karena ketiganya memiliki korelasi empiris lintas-siklus terkuat, sementara seluruh tenor ditampilkan penuh agar distorsi di segmen mana pun langsung terlihat.

## Dampak Pasar

Bear steepening (tenor 10Y–30Y naik lebih cepat dari 2Y) menekan durasi, emas, dan saham growth; bull steepening cepat pasca-inversi sering menandai transisi resesi dan repricing dovish agresif.

## Referensi

- Fisher (1930) Nominal-Real Decomposition
- Engstrom & Sharpe (2019, Financial Analysts Journal 75(4))
- Adrian, Crump & Moench (2013, JFE: NY Fed ACM Term Premia)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_curve)
