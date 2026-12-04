---
title: "Neutral Real Rate (r* · NY Fed LW & HLW)"
description: "Estimasi suku bunga riil jangka pendek natural (r*) yang menjaga ekonomi AS pada kapasitas penuh dengan inflasi stabil di 2%: tanpa mendorong maupun mengerem pertumbuhan."
sidebar:
  label: "r_star"
---

- **Kode Istilah**: `r_star`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Estimasi suku bunga riil jangka pendek natural (r*) yang menjaga ekonomi AS pada kapasitas penuh dengan inflasi stabil di 2%: tanpa mendorong maupun mengerem pertumbuhan.

## Formula & Spesifikasi

$$
Real Policy Gap = (DFF - CLEVE:EXPINF\_1Y) - NYFED:HLW\_RSTAR
$$

## Landasan Analitik

Model Laubach–Williams (LW) dan Holston–Laubach–Williams (HLW, adaptasi pasca-COVID 2023) dari NY Fed menggunakan Kalman Filter atas GDP, inflasi inti, dan suku bunga riil. Suku bunga nominal DFF 4% bisa terasa longgar saat inflasi 5%, tetapi sangat restriktif saat inflasi 2%. Membandingkan suku bunga riil (DFF − EXPINF_1Y) terhadap HLW r* memberi ukuran objektivitas ketatnya rem moneter The Fed (bobot 45% pada Pilar A).

## Dampak Pasar

Gap (r − r*) > +0.5% menandakan kebijakan restriktif yang perlahan mendinginkan pertumbuhan/inflasi dan menopang USD; gap < −0.5% menandakan kebijakan akomodatif yang mendukung aset risiko.

## Referensi

- Holston, Laubach & Williams (2017, JIE; 2023, NY Fed Staff Report No. 1063)
- Laubach & Williams (2003, Review of Economics and Statistics)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
