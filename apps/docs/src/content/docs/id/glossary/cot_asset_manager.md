---
title: "COT: Asset Manager / Institutional (TFF)"
description: "Dana pensiun, reksa dana, dan manajer aset jangka panjang pada kontrak futures finansial (FX, indeks, kripto) dari laporan mingguan CFTC Traders in Financial Futures (TFF)."
sidebar:
  label: "cot_asset_manager"
---

- **Kode Istilah**: `cot_asset_manager`
- **Domain**: `cot`
- **Tahap Lapis**: `raw`

## Definisi

Dana pensiun, reksa dana, dan manajer aset jangka panjang pada kontrak futures finansial (FX, indeks, kripto) dari laporan mingguan CFTC Traders in Financial Futures (TFF).

## Formula & Spesifikasi

$$
Net \% OI = (Long - Short) / OpenInterest \quad \cdot \quad z\_3y = zscore(Net \% OI, 156w)
$$

## Landasan Analitik

CFTC memisahkan pelaku finansial berdasarkan mandat ekonomi. Asset Manager beroperasi dengan mandat alokasi jangka panjang dan rebalancing rendah, sehingga normalisasi terhadap Open Interest (jendela 3 tahun / 156 minggu) menangkap pergeseran tren struktural yang bersih dari pertumbuhan volume pasar.

## Dampak Pasar

Perubahan konsisten pada Asset Manager menjadi konfirmasi tren swing jangka menengah yang lebih stabil dibanding noise harian.

## Referensi

- CFTC Traders in Financial Futures (TFF) Explanatory Notes

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`cot_leveraged_funds`](/id/glossary/cot_leveraged_funds/) · [`cot_managed_money`](/id/glossary/cot_managed_money/) · [`cot_producer_commercial`](/id/glossary/cot_producer_commercial/) · [`cot_swap_dealer`](/id/glossary/cot_swap_dealer/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cot)
