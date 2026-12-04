---
title: "Stok Gudang COMEX Registered vs Eligible & Inventori Energi Mingguan EIA"
description: "Indikator ketatnya pasokan fisik komoditas yang memadukan laporan harian stok gudang logam COMEX CME Group (membedakan logam Registered yang memiliki waran siap serah untuk kontrak futures dari logam Eligible yang memenuhi spesifikasi bursa tanpa waran serah aktif pada Emas, Perak, dan Tembaga) dengan neraca persediaan mingguan minyak bumi dan gas alam dari US Energy Information Administration (EIA)."
sidebar:
  label: "comex_registered_eligible"
---

- **Kode Istilah**: `comex_registered_eligible`
- **Domain**: `etf_flows`
- **Tahap Lapis**: `raw`

## Definisi

Indikator ketatnya pasokan fisik komoditas yang memadukan laporan harian stok gudang logam COMEX CME Group (membedakan logam Registered yang memiliki waran siap serah untuk kontrak futures dari logam Eligible yang memenuhi spesifikasi bursa tanpa waran serah aktif pada Emas, Perak, dan Tembaga) dengan neraca persediaan mingguan minyak bumi dan gas alam dari US Energy Information Administration (EIA).

## Formula & Spesifikasi

$$
RegShare = Registered / (Registered + Eligible) \quad \cdot \quad Coverage = OI_{Front} / (Registered / ContractSize) \quad \cdot \quad \Delta Inv_{5Y} = Inv_{t} - Median_{5Y}(w)
$$

## Landasan Analitik

Berdasarkan teori penyimpanan komoditas (Kaldor, 1939; Working, 1949; Gorton, Hayashi & Rouwenhorst, 2013), tingkat inventori fisik menentukan convenience yield dan kemiringan backwardation kurva berjangka. Penurunan porsi COMEX Registered atau lonjakan rasio cakupan Open Interest terhadap Registered menandai ketatnya pasokan serah fisik meski total stok Eligible tampak memadai, sedangkan penarikan inventori mingguan EIA dibanding median musiman 5 tahun langsung memengaruhi struktur tenor minyak mentah dan produk olahan.

## Dampak Pasar

Penurunan persisten stok COMEX Registered bersamaan dengan naiknya pemberitahuan pengiriman bulan depan memperketat basis logam dan memperkuat konveksitas naik pada XAUUSD, XAGUSD, serta HG1; penarikan stok minyak mentah dan Cushing EIA melampaui norma musiman 5 tahun menopang backwardation WTI (CL1) dan Brent (BZ1).

## Referensi

- CME Group COMEX Daily Metal Depository Stocks Reports (Gold, Silver, Copper)
- US Energy Information Administration (EIA), Weekly Petroleum Status Report & Natural Gas Storage Report
- Gorton, Hayashi & Rouwenhorst (2013), The Fundamentals of Commodity Futures Returns, Review of Finance 17(1)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & Kalibrasi](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`etf_flows`](/id/glossary/etf_flows/) · [`etf_issuers_legend`](/id/glossary/etf_issuers_legend/) · [`sovereign_physical_flows`](/id/glossary/sovereign_physical_flows/) · [`ofac_shadow_fleet`](/id/glossary/ofac_shadow_fleet/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_etf)
