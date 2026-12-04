---
title: "Federal Reserve FCI-G (Financial Conditions Impulse on Growth)"
description: "Indeks resmi Federal Reserve Board yang mengukur secara langsung berapa poin persentase (pp) kondisi pasar keuangan saat ini mendorong atau mengerem pertumbuhan PDB riil AS selama 1 tahun ke depan (jendela 3-tahun & 1-tahun)."
sidebar:
  label: "fed_fcig"
---

- **Kode Istilah**: `fed_fcig`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Indeks resmi Federal Reserve Board yang mengukur secara langsung berapa poin persentase (pp) kondisi pasar keuangan saat ini mendorong atau mengerem pertumbuhan PDB riil AS selama 1 tahun ke depan (jendela 3-tahun & 1-tahun).

## Formula & Spesifikasi

$$
FCI-G > 0 = Financial Conditions Drag GDP (Headwind, pp) \quad \cdot \quad FCI-G < 0 = Boost GDP (Tailwind, pp)
$$

## Landasan Analitik

Dikembangkan Andrea Ajello dkk. (2023, Federal Reserve FEDS Notes) menggunakan bobot multiplier dinamis langsung dari model makro FRB/US (mencakup Fed Funds, 10Y Treasury, KPR 30Y, Obligasi BBB, Saham, Harga Rumah, dan Broad USD). Tidak seperti indeks FCI statistik murni, setiap angka FCI-G memiliki satuan ekonomi eksplisit terhadap pertumbuhan PDB.

## Dampak Pasar

FCI-G sangat positif (+1.0 pp atau lebih) menandakan rem berat bagi ekonomi dan laba emiten; FCI-G negatif menandakan pasar keuangan sedang menyuntikkan stimulus pertumbuhan.

## Referensi

- Ajello, Cavallo, Favara, Peterman, Schindler & Sinha (2023, Federal Reserve FEDS Notes: A New Index to Measure U.S. Financial Conditions)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
