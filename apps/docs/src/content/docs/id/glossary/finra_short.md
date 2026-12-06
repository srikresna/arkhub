---
title: "FINRA Off-Exchange Short Volume"
description: "Rasio volume transaksi short harian di luar bursa utama (ATS / dark pool) yang diagregasi lintas seluruh venue FINRA (CNMS, FNSQ, FNYX, FORF), distandardisasi via z-score 20 hari."
sidebar:
  label: "finra_short"
---

- **Kode Istilah**: `finra_short`
- **Domain**: `finra`
- **Tahap Lapis**: `local`

## Definisi

Rasio volume transaksi short harian di luar bursa utama (ATS / dark pool) yang diagregasi lintas seluruh venue FINRA (CNMS, FNSQ, FNYX, FORF), distandardisasi via z-score 20 hari.

## Formula & Spesifikasi

$$
ShortRatio = \Sigma (ShortVol) / \Sigma (TotalVol) \quad \cdot \quad z\_20d = zscore(ShortRatio, 20d)
$$

## Landasan Analitik

Transaksi market-maker off-exchange secara natural menghasilkan baseline short ratio ~35–45% karena mekanisme pemenuhan likuiditas. Karena itu level absolut tidak bermakna tanpa z-score 20 hari terhadap kebiasaan ticker itu sendiri (SPY/QQQ/DIA).

## Dampak Pasar

Z-score tinggi beruntun menandakan distribusi atau hedging institusi yang agresif; z-score rendah saat harga naik menandakan akumulasi bersih.

## Referensi

- FINRA Reg SHO Daily Short Sale Volume Files Specification

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`sector_rotation_pe`](/id/glossary/sector_rotation_pe/) · [`ndx100_breadth`](/id/glossary/ndx100_breadth/) · [`constituent_dix`](/id/glossary/constituent_dix/) · [`buyback_blackout`](/id/glossary/buyback_blackout/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_equity)
