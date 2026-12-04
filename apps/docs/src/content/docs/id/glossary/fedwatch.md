---
title: "CME FedWatch: Probabilitas Suku Bunga FOMC"
description: "Probabilitas tersirat pasar (dalam %) apakah FOMC akan memangkas (Ease), menahan (Hold), atau menaikkan (Hike) suku bunga acuan pada rapat mendatang."
sidebar:
  label: "fedwatch"
---

- **Kode Istilah**: `fedwatch`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Probabilitas tersirat pasar (dalam %) apakah FOMC akan memangkas (Ease), menahan (Hold), atau menaikkan (Hike) suku bunga acuan pada rapat mendatang.

## Formula & Spesifikasi

$$
Implied EFFR = 100 - Price(30-Day Fed Funds Futures) \quad \cdot \quad Binomial meeting tree
$$

## Landasan Analitik

Dihitung langsung dari harga kontrak CME 30-Day Fed Funds Futures yang diperdagangkan institusi dengan modal riil, sehingga jauh lebih responsif dan objektif dibanding survei opini ekonom.

## Dampak Pasar

Repricing cepat ke arah Ease (pemangkasan) cenderung mendorong emas, kripto, dan indeks growth; repricing ke Hold/Hike menguatkan USD dan menekan durasi.

## Referensi

- CME Group FedWatch Tool Methodology

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_rates)
