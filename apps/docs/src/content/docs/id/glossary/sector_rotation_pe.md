---
title: "Rotasi 11 Sektor GICS, Siklikal vs Defensif & Equity Risk Premium"
description: "Memantau kinerja 1D/5D/20D dan valuasi rasio P/E lintas 11 sektor GICS AS, spread kinerja 20 hari sektor siklikal melawan defensif (beserta z-score), selisih valuasi Tech vs Value, dan Equity Risk Premium S&P 500 terhadap yield riil 10Y TIPS."
sidebar:
  label: "sector_rotation_pe"
---

- **Kode Istilah**: `sector_rotation_pe`
- **Domain**: `finra`
- **Tahap Lapis**: `local`

## Definisi

Memantau kinerja 1D/5D/20D dan valuasi rasio P/E lintas 11 sektor GICS AS, spread kinerja 20 hari sektor siklikal melawan defensif (beserta z-score), selisih valuasi Tech vs Value, dan Equity Risk Premium S&P 500 terhadap yield riil 10Y TIPS.

## Formula & Spesifikasi

$$
Cyc\_Def\_20d = Mean(Cyclicals\_20d) - Mean(Defensives\_20d) \quad \cdot \quad SPX\_ERP = (100 / SPX\_PE) - DFII10
$$

## Landasan Analitik

Rotasi internal antar-sektor GICS sering berbalik sebelum indeks utama S&P 500 berubah tren karena alokasi modal institusional berpindah lebih awal dari sektor siklikal (Industrials, Financials, Consumer Discretionary, Energy, Materials) ke defensif (Utilities, Consumer Staples, Health Care). Membandingkan earnings yield S&P 500 terhadap yield riil 10Y TIPS (DFII10) mengukur kompensasi risiko riil memegang ekuitas di atas obligasi negara bebas risiko.

## Dampak Pasar

Z-score Siklikal vs Defensif positif kuat mengonfirmasi ekspansi risk-on pada ES1/YM1/HG1; ERP sempit disertai rotasi defensif memperingatkan kerapuhan valuasi indeks growth.

## Referensi

- S&P Dow Jones Indices Global Industry Classification Standard (GICS)
- Damodaran (2024, NYU Stern: Equity Risk Premiums Determinants and Estimation)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`finra_short`](/id/glossary/finra_short/) · [`ndx100_breadth`](/id/glossary/ndx100_breadth/) · [`constituent_dix`](/id/glossary/constituent_dix/) · [`buyback_blackout`](/id/glossary/buyback_blackout/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_equity)
