---
title: "Pipeline Inflasi & Dekomposisi Sticky vs Flexible CPI"
description: "Memisahkan komponen inflasi yang lambat berubah/membandel (Atlanta Sticky CPI & Cleveland Median CPI) dari komponen cepat berfluktuasi (Flexible CPI), serta melacak tekanan hulu di tingkat produsen (PPI Final Demand) dan komoditas pangan global (Jagung & Gandum)."
sidebar:
  label: "inflation_pipeline"
---

- **Kode Istilah**: `inflation_pipeline`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Memisahkan komponen inflasi yang lambat berubah/membandel (Atlanta Sticky CPI & Cleveland Median CPI) dari komponen cepat berfluktuasi (Flexible CPI), serta melacak tekanan hulu di tingkat produsen (PPI Final Demand) dan komoditas pangan global (Jagung & Gandum).

## Formula & Spesifikasi

$$
Sticky - Flexible Spread \quad \cdot \quad Upstream Lead: Global Grains \& PPI \to Core Goods/Services CPI (1-3 months)
$$

## Landasan Analitik

Riset Bryan & Meyer (2010, Atlanta Fed) menunjukkan bahwa harga Sticky (sewa, jasa medis, pendidikan) memuat ekspektasi inflasi jangka panjang pelaku usaha sehingga lebih akurat memprediksi inflasi 12–24 bulan ke depan dibanding Flexible CPI yang didominasi energi/mobil. Sementara PPI dan harga pangan mendahului tekanan margin korporasi.

## Dampak Pasar

Sticky CPI & Median CPI yang bertahan jauh di atas 2–3% mencegah The Fed memangkas bunga dengan cepat meski Flexible/energi turun sementara.

## Referensi

- Bryan & Meyer (2010, Federal Reserve Bank of Atlanta: Are Some Prices in the CPI More Forward Looking than Others?)
- Cleveland Fed Median CPI Methodology

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
