---
title: "Level L4 — Jejak Audit Pengambilan Data (Fetch Log)"
description: "Bukti operasional kapan terakhir server mengambil data dari provider resmi, jumlah baris yang masuk, latensi (ms), dan status HTTP."
sidebar:
  label: "lineage_l4"
---

- **Kunci Glosarium**: `lineage_l4`
- **Domain**: `audit`
- **Tahap Lapis**: `raw`

## Definisi

Bukti operasional kapan terakhir server mengambil data dari provider resmi, jumlah baris yang masuk, latensi (ms), dan status HTTP.

## Formula & Spesifikasi

```text
Freshness Check: now_utc − last_ok_fetch_ts ≤ cadence_sla
```

## Landasan Analitik

Di sistem quant produksi, data basi (silent staleness) lebih berbahaya daripada data kosong karena menghasilkan skor yang tampak valid padahal ketinggalan zaman. L4 mengunci validitas operasional pipeline sebelum angka dipakai mengambil risiko.

## Dampak Pasar

Jika L4 menunjukkan error atau keterlambatan, verifikasi ulang pilar terkait sebelum mengeksekusi posisi.

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
