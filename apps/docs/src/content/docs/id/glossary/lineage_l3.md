---
title: "Level L3 — Angka Observasi Mentah & Vintage"
description: "Nilai observasi mentah langsung dari bank sentral/lembaga resmi (FRED, NY Fed, Chicago Fed, Treasury, BLS) lengkap dengan timestamp rilis dan vintage."
sidebar:
  label: "lineage_l3"
---

- **Kunci Glosarium**: `lineage_l3`
- **Domain**: `audit`
- **Tahap Lapis**: `raw`

## Definisi

Nilai observasi mentah langsung dari bank sentral/lembaga resmi (FRED, NY Fed, Chicago Fed, Treasury, BLS) lengkap dengan timestamp rilis dan vintage.

## Formula & Spesifikasi

```text
As-Of Point-in-Time Filter: release_ts ≤ as_of_date
```

## Landasan Analitik

Data ekonomi AS sering direvisi berbulan-bulan kemudian. Penyimpanan vintage first-print mencegah look-ahead bias pada backtest historis (audit I-051) sehingga pengujian strategi mencerminkan informasi yang benar-benar tersedia saat hari trading.

## Dampak Pasar

Memastikan perubahan skor disebabkan rilis data baru yang riil, bukan revisi retroaktif tersembunyi.

## Referensi

- Croushore & Stark (2001, Journal of Econometrics — Real-Time Data Set for Macroeconomists)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
