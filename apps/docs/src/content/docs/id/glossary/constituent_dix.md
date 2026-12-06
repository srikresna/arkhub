---
title: "DIY Indeks Dark Pool Konstituen (DIX · Reg SHO FINRA)"
description: "Indeks akumulasi dark-pool berbobot nilai dolar konstituen S&P 500 dan Nasdaq-100 yang dihitung dari volume short harian FINRA Reg SHO dikalikan harga penutupan saham konstituen: Σ(short_vol · close) / Σ(total_vol · close), dilengkapi Z-score bergulir 20 hari dan 60 hari."
sidebar:
  label: "constituent_dix"
---

- **Kode Istilah**: `constituent_dix`
- **Domain**: `finra`
- **Tahap Lapis**: `local`

## Definisi

Indeks akumulasi dark-pool berbobot nilai dolar konstituen S&P 500 dan Nasdaq-100 yang dihitung dari volume short harian FINRA Reg SHO dikalikan harga penutupan saham konstituen: Σ(short_vol · close) / Σ(total_vol · close), dilengkapi Z-score bergulir 20 hari dan 60 hari.

## Formula & Spesifikasi

$$
DIX_t = \Sigma _{i \in  Index} (ShortVol_{i,t} \quad \cdot \quad Close_{i,t}) / \Sigma _{i \in  Index} (TotalVol_{i,t} \quad \cdot \quad Close_{i,t}) \quad \cdot \quad z_{60d} = (DIX_t - \mu _{60}) / \sigma _{60}
$$

## Landasan Analitik

Dalam mikrostruktur ekuitas AS (metodologi SqueezeMetrics pada laporan FINRA Reg SHO), market maker off-exchange sering mencatat transaksi jual-pendek secara teknis ketika memenuhi order beli institusional berukuran besar pada dark pool. Oleh karena itu, rasio DIX konstituen yang tinggi (≥ 45% atau z_60d ≥ +1,0) mencerminkan bias akumulasi institusional, berlawanan polaritas dengan rasio short ETF tunggal yang kerap mencerminkan lindung nilai.

## Dampak Pasar

Lonjakan DIX konstituen S&P 500/NDX100 di atas 45% saat indeks mengalami koreksi jangka pendek menandakan penyerapan pasokan oleh dana institusional; DIX lemah di bawah 40% saat reli memperingatkan tipisnya dukungan beli riil.

## Referensi

- FINRA Reg SHO Daily Short Sale Volume Files (TRF / ADF / ORF)
- SqueezeMetrics White Paper, Dark Pools, Short Volume, and the Dark Index (DIX)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`finra_short`](/id/glossary/finra_short/) · [`sector_rotation_pe`](/id/glossary/sector_rotation_pe/) · [`ndx100_breadth`](/id/glossary/ndx100_breadth/) · [`buyback_blackout`](/id/glossary/buyback_blackout/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_equity)
