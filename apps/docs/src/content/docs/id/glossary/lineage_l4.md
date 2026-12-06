---
title: "Level L4: Jejak Audit Pembaruan Sumber Resmi"
description: "Catatan audit kapan terakhir data resmi diperbarui, jumlah observasi yang tercatat, serta status kesegaran terhadap jadwal rilis lembaga penerbit."
sidebar:
  label: "lineage_l4"
---

- **Kode Istilah**: `lineage_l4`
- **Domain**: `audit`
- **Tahap Lapis**: `raw`

## Definisi

Catatan audit kapan terakhir data resmi diperbarui, jumlah observasi yang tercatat, serta status kesegaran terhadap jadwal rilis lembaga penerbit.

## Formula & Spesifikasi

```text
Freshness Check: now_utc − last_verified_update ≤ release_cadence
```

## Landasan Analitik

Dalam riset makro kuantitatif, data basi (silent staleness) lebih berbahaya daripada data kosong karena menghasilkan skor yang tampak valid padahal ketinggalan zaman. L4 mengunci kesegaran sumber resmi sebelum angka dipakai mengambil keputusan risiko.

## Dampak Pasar

Jika L4 menunjukkan keterlambatan rilis, verifikasi ulang pilar terkait sebelum mengeksekusi posisi.

## Model & Istilah Terkait

- **Spesifikasi Model**: [Protokol Anti Look-Ahead (Strict PIT)](/id/backtest/protocol/)
- **Istilah Glosarium Terkait**: [`lineage_l1`](/id/glossary/lineage_l1/) · [`lineage_l2`](/id/glossary/lineage_l2/) · [`lineage_l3`](/id/glossary/lineage_l3/) · [`djks_event_jump`](/id/glossary/djks_event_jump/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)
