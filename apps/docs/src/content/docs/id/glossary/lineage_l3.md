---
title: "Level L3: Angka Observasi Mentah & Vintage"
description: "Nilai observasi mentah langsung dari bank sentral/lembaga resmi (FRED, NY Fed, Chicago Fed, Treasury, BLS) lengkap dengan waktu rilis dan vintage."
sidebar:
  label: "lineage_l3"
---

- **Kode Istilah**: `lineage_l3`
- **Domain**: `audit`
- **Tahap Lapis**: `raw`

## Definisi

Nilai observasi mentah langsung dari bank sentral/lembaga resmi (FRED, NY Fed, Chicago Fed, Treasury, BLS) lengkap dengan waktu rilis dan vintage.

## Formula & Spesifikasi

```text
As-Of Point-in-Time Filter: release_date ≤ as_of_date
```

## Landasan Analitik

Data ekonomi AS sering direvisi berbulan-bulan kemudian. Penyimpanan vintage first-print mencegah look-ahead bias pada backtest historis (audit I-051) sehingga pengujian strategi mencerminkan informasi yang benar-benar tersedia saat hari trading.

## Dampak Pasar

Memastikan perubahan skor disebabkan rilis data baru yang riil, bukan revisi retroaktif tersembunyi.

## Referensi

- Croushore & Stark (2001, Journal of Econometrics: Real-Time Data Set for Macroeconomists)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Protokol Anti Look-Ahead (Strict PIT)](/id/backtest/protocol/)
- **Istilah Glosarium Terkait**: [`lineage_l1`](/id/glossary/lineage_l1/) · [`lineage_l2`](/id/glossary/lineage_l2/) · [`lineage_l4`](/id/glossary/lineage_l4/) · [`djks_event_jump`](/id/glossary/djks_event_jump/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)
