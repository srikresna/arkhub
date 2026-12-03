---
title: "COT — Asset Manager / Institutional (TFF)"
description: "Dana pensiun, reksa dana, dan manajer aset jangka panjang pada kontrak futures finansial (FX, indeks, kripto) dari laporan mingguan CFTC Traders in Financial Futures (TFF)."
sidebar:
  label: "cot_asset_manager"
---

- **Kunci Glosarium**: `cot_asset_manager`
- **Domain**: `cot`
- **Tahap Lapis**: `raw`

## Definisi

Dana pensiun, reksa dana, dan manajer aset jangka panjang pada kontrak futures finansial (FX, indeks, kripto) dari laporan mingguan CFTC Traders in Financial Futures (TFF).

## Formula & Spesifikasi

```text
Net % OI = (Long − Short) / OpenInterest · z_3y = zscore(Net % OI, 156w)
```

## Landasan Analitik

CFTC memisahkan pelaku finansial berdasarkan mandat ekonomi. Asset Manager beroperasi dengan mandat alokasi jangka panjang dan rebalancing rendah, sehingga normalisasi terhadap Open Interest (jendela 3 tahun / 156 minggu) menangkap pergeseran tren struktural yang bersih dari pertumbuhan volume pasar.

## Dampak Pasar

Perubahan konsisten pada Asset Manager menjadi konfirmasi tren swing jangka menengah yang lebih stabil dibanding noise harian.

## Referensi

- CFTC Traders in Financial Futures (TFF) Explanatory Notes

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
