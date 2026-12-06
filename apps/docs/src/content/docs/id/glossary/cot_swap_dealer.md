---
title: "COT: Swap Dealer / Bank Intermediary"
description: "Bank investasi & dealer OTC yang menjadi lawan transaksi klien/ETF lalu menyeimbangkan risikonya di bursa futures."
sidebar:
  label: "cot_swap_dealer"
---

- **Kode Istilah**: `cot_swap_dealer`
- **Domain**: `cot`
- **Tahap Lapis**: `raw`

## Definisi

Bank investasi & dealer OTC yang menjadi lawan transaksi klien/ETF lalu menyeimbangkan risikonya di bursa futures.

## Formula & Spesifikasi

$$
Swap Dealer Net \% OI = (Swap\_Long - Swap\_Short) / OI
$$

## Landasan Analitik

Swap Dealer bertindak sebagai perantara buku bank terhadap aliran dana pasif indeks komoditas, struktur derivatif OTC, dan penciptaan unit ETF; perubahan tajam posisi mereka mencerminkan arus institusi di luar buku CTA biasa.

## Dampak Pasar

Pergeseran tajam Swap Dealer saat Managed Money masih netral sering mendahului pergerakan tren besar.

## Referensi

- CFTC Disaggregated COT Methodology

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`cot_asset_manager`](/id/glossary/cot_asset_manager/) · [`cot_leveraged_funds`](/id/glossary/cot_leveraged_funds/) · [`cot_managed_money`](/id/glossary/cot_managed_money/) · [`cot_producer_commercial`](/id/glossary/cot_producer_commercial/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cot)
