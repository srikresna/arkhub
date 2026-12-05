---
title: "Stok Gudang COMEX Registered vs Eligible & Inventori Energi Mingguan EIA"
description: "Indikator ketatnya pasokan fisik komoditas yang memadukan laporan harian stok gudang logam COMEX CME Group (membedakan logam Registered yang memiliki waran siap serah untuk kontrak futures dari logam Eligible yang memenuhi spesifikasi bursa tanpa waran serah aktif pada Emas, Perak, dan Tembaga) dengan 6 seri neraca persediaan mingguan minyak bumi dan gas alam dari US Energy Information Administration (EIA API v2, dengan satuan MBBL = ribu barel untuk minyak bumi dan BCF untuk gas alam)."
sidebar:
  label: "comex_registered_eligible"
---

- **Kode Istilah**: `comex_registered_eligible`
- **Domain**: `futures_flow`
- **Tahap Lapis**: `raw`

## Definisi

Indikator ketatnya pasokan fisik komoditas yang memadukan laporan harian stok gudang logam COMEX CME Group (membedakan logam Registered yang memiliki waran siap serah untuk kontrak futures dari logam Eligible yang memenuhi spesifikasi bursa tanpa waran serah aktif pada Emas, Perak, dan Tembaga) dengan 6 seri neraca persediaan mingguan minyak bumi dan gas alam dari US Energy Information Administration (EIA API v2, dengan satuan MBBL = ribu barel untuk minyak bumi dan BCF untuk gas alam).

## Formula & Spesifikasi

$$
RegShare = Registered / (Registered + Eligible) \quad \cdot \quad Total = Registered + Eligible \quad \cdot \quad \Delta Inv_{WoW} = Inv_{t} - Inv_{t-1} (1 MBBL = 1000 bbl)
$$

## Landasan Analitik

Berdasarkan teori penyimpanan komoditas (Kaldor, 1939; Working, 1949; Gorton, Hayashi & Rouwenhorst, 2013), tingkat inventori fisik menentukan convenience yield dan kemiringan backwardation kurva berjangka. Penurunan porsi COMEX Registered menandai ketatnya pasokan serah fisik meski total stok Eligible tampak memadai, sedangkan perubahan mingguan (WoW) stok minyak mentah komersial, Cushing, bensin, distilat, Cadangan Minyak Strategis (SPR, WCSSTUS1), dan gas alam EIA langsung memengaruhi struktur tenor energi.

## Dampak Pasar

Penurunan persisten stok COMEX Registered memperketat basis logam dan memperkuat konveksitas naik pada XAUUSD, XAGUSD, serta HG1; penarikan stok minyak mentah komersial dan Cushing EIA (WoW negatif = bullish minyak) menopang backwardation WTI (CL1) dan Brent (BZ1).

## Referensi

- CME Group COMEX Daily Metal Depository Stocks Reports (Gold, Silver, Copper)
- US Energy Information Administration (EIA API v2), Weekly Petroleum Status Report & Natural Gas Storage Report
- Gorton, Hayashi & Rouwenhorst (2013), The Fundamentals of Commodity Futures Returns, Review of Finance 17(1)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja Komoditas Fisik & Energi](/id/desks/physical-commodities/)
- **Istilah Glosarium Terkait**: [`futures_flow`](/id/glossary/futures_flow/) · [`cvol_surface`](/id/glossary/cvol_surface/) · [`cme_options_walls`](/id/glossary/cme_options_walls/) · [`cme_rnsk_basis_momentum`](/id/glossary/cme_rnsk_basis_momentum/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_commodities)
