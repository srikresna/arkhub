---
title: "Selisih Yield Obligasi 2Y Global (US–DE · US–JP · US–UK)"
description: "Selisih imbal hasil obligasi pemerintah tenor 2 tahun antara Amerika Serikat (FRED:DGS2) melawan Euro Area AAA/Bund (ECB), Jepang JGB (MOF), dan Inggris Gilt (Bank of England): penggerak utama kurs FX G10."
sidebar:
  label: "global_2y_spreads"
---

- **Kode Istilah**: `global_2y_spreads`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Selisih imbal hasil obligasi pemerintah tenor 2 tahun antara Amerika Serikat (FRED:DGS2) melawan Euro Area AAA/Bund (ECB), Jepang JGB (MOF), dan Inggris Gilt (Bank of England): penggerak utama kurs FX G10.

## Formula & Spesifikasi

$$
Spread\_2Y (bp) = (US\_2Y - Foreign\_2Y) \times  100 \quad \cdot \quad \Delta 20d\_bp captures central-bank policy repricing
$$

## Landasan Analitik

Tenor 2 tahun merangkum ekspektasi jalur suku bunga bank sentral selama 8–16 rapat ke depan. Secara empiris di desk makro FX institusional, perubahan spread yield 2Y (US−DE untuk EURUSD, US−JP untuk USDJPY, US−UK untuk GBPUSD) memiliki korelasi paling tinggi terhadap tren kurs mata uang mayor dibanding suku bunga overnight statis.

## Dampak Pasar

Melebarnya US−DE 2Y menekan EURUSD; melebarnya US−JP 2Y mendorong USDJPY naik; penyempitan spread memicu pelemahan Dolar AS.

## Referensi

- Clarida & Waldman (2008) Exchange Rates & Policy Expectations
- ECB Yield Curve, Japan MOF JGB & Bank of England GLC Official Curves

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
