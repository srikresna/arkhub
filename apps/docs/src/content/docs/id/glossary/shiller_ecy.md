---
title: "Yale Shiller CAPE & Excess CAPE Yield (ECY)"
description: "Pengukur valuasi ekuitas AS jangka panjang dan premi risiko ekuitas relatif terhadap imbal hasil obligasi riil dari seri historis Robert Shiller (1871–sekarang): Cyclically Adjusted P/E (CAPE, harga riil dibagi rata-rata laba riil 10 tahun) serta Excess CAPE Yield (ECY = 1/CAPE − imbal hasil riil 10Y US Treasury)."
sidebar:
  label: "shiller_ecy"
---

- **Kode Istilah**: `shiller_ecy`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Pengukur valuasi ekuitas AS jangka panjang dan premi risiko ekuitas relatif terhadap imbal hasil obligasi riil dari seri historis Robert Shiller (1871–sekarang): Cyclically Adjusted P/E (CAPE, harga riil dibagi rata-rata laba riil 10 tahun) serta Excess CAPE Yield (ECY = 1/CAPE − imbal hasil riil 10Y US Treasury).

## Formula & Spesifikasi

$$
CAPE_t = P^{real}_t / ((1/10) \Sigma _{k=0}^{9} E^{real}_{t-k}) \quad \cdot \quad ECY_t = (1 / CAPE_t) - r^{real}_{10Y,t}
$$

## Landasan Analitik

Campbell & Shiller (1998) dan Shiller, Black & Jivraj (2020) menunjukkan bahwa meskipun CAPE absolut tidak efektif untuk timing jangka pendek, Excess CAPE Yield (ECY) yang membandingkan imbal hasil laba siklikal dengan imbal hasil obligasi riil 10 tahun secara konsisten menjelaskan perbedaan imbal hasil ekses saham terhadap obligasi dalam horizon multi-tahun.

## Dampak Pasar

ECY yang terkompresi di bawah 1,5% menandakan tipisnya bantalan valuasi ekuitas AS terhadap kenaikan yield riil TIPS, memperbesar sensitivitas indeks durasi panjang (NQ1/ES1) saat kejutan inflasi atau lonjakan DFII10 terjadi.

## Referensi

- Campbell & Shiller (1998), Valuation Ratios and the Long-Run Stock Market Outlook, Journal of Portfolio Management 24(2)
- Shiller, Black & Jivraj (2020), Making Sense of Sky-High Stock Prices (Excess CAPE Yield), Yale Economics / Barclays

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
