---
title: "Meja Komoditas Fisik, Stok COMEX, Skew CME & Energi EIA"
description: "Meja institusional khusus yang melacak stok gudang logam fisik COMEX Registered vs Eligible, Risk-Neutral Skewness (RNSK) opsi komoditas CME dan Basis-Momentum Futures 20H/60H, inventori minyak bumi dan gas alam mingguan EIA dengan pita musiman 5 tahun, serta CFTC COT Logam & Energi."
sidebar:
  order: 4
---

**Meja Komoditas Fisik & Energi** menghubungkan ketatnya serah fisik gudang logam, momentum carry kurva futures, skewness ekor tersirat opsi, dan neraca energi mingguan AS dalam satu ruang kerja analitik untuk logam (`XAUUSD`, `XAGUSD`, `HG1`) serta energi (`CL1`, `BZ1`, `NG1`).

[Buka Meja Komoditas Fisik di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_commodities)

## 1. Telemetri Inti & Seri Kanonik

| Blok Sinyal | Seri Kanonik | Peran Analitik |
|---|---|---|
| **Gudang Fisik COMEX** | `COMEX:GC_REG_PCT`, `COMEX:SI_REG_PCT`, `COMEX:HG_REG_PCT`, `COMEX:GC_REG`, `COMEX:GC_ELIG` | Memisahkan logam berwaran siap serah futures (`Registered`) dari stok gudang tanpa waran serah aktif (`Eligible`) |
| **Basis-Momentum Futures CME** | `CME:BM20_GC`, `CME:BM20_SI`, `CME:BM20_HG`, `CME:BM60_GC`, `CME:BASIS_GC` | Menangkap momentum kemiringan kurva kontrak likuid depan vs berikutnya (`OI >= 500`, Boons & Prado 2019) tanpa distorsi kontrak jatuh tempo |
| **RNSK & Skew Opsi CME** | `CME:RNSK_OG`, `CME:RNSK_SO`, `CME:RNSK_HXE`, `CME:SKEW25_OG`, `CME:IVATM_OG` | Risk-Neutral Skewness bebas-model berjangkar forward ATM Put-Call Parity (Bakshi, Kapadia & Madan 2003) |
| **Inventori Energi Mingguan EIA** | `EIA:CRUDE_COMMERCIAL`, `EIA:CRUDE_CUSHING`, `EIA:CRUDE_SPR`, `EIA:GASOLINE`, `EIA:DISTILLATES`, `EIA:NATGAS_STORAGE` | Stok minyak bumi mingguan AS (distandarkan ke `M bbl`, termasuk SPR `WCSSTUS1`) dan gas alam (`BCF`) beserta pita musiman 5 tahun `P25–P75` |
| **CFTC COT Logam & Energi** | `COT:XAUUSD_Z3Y`, `COT:XAGUSD_Z3Y`, `COT:XCUUSD_Z3Y`, `COT:CL1_Z3Y`, `COT:NG1_Z3Y` | Memantau kepadatan Managed Money Disaggregated melawan lindung nilai Producer/Merchant |

## 2. Disiplin Musiman 5 Tahun & Tanggal Rilis PIT EIA

Setiap pembacaan minyak bumi dan gas alam EIA menerapkan dua standar integritas ketat:

1. **Presisi Satuan & Label**: Stok minyak bumi (`Minyak Mentah Komersial`, `Cushing`, `Cadangan Minyak Strategis SPR WCSSTUS1`, `Bensin`, `Distilat`) dinormalisasi dari ribu barel mentah (`MBBL / 1000`) ke juta barel (`M bbl`), sementara gas alam tetap dalam miliar kaki kubik (`BCF`).
2. **Pita Musiman 5 Tahun & Penyelarasan Rilis Hari Rabu**: Karena permintaan energi sangat musiman, level inventori diplot di atas pita musiman 5 tahun pada pekan yang sama (`P25`, `Median`, `P75`, `z_seasonal_5y`, `pctile_5y`), dan tanggal survei hari Jumat diselaraskan ketat ke tanggal rilis resmi hari Rabu (`+5` hari) pada [Studi Peristiwa v2 (`EIA_WEEKLY`)](/id/quant/events-audit-stress/).

## 3. Referensi Terkait & Alat Live

- **Glosarium**: [`comex_registered_eligible`](/id/glossary/comex_registered_eligible/) · [`cme_rnsk_basis_momentum`](/id/glossary/cme_rnsk_basis_momentum/) · [`copper_gold_ratio`](/id/glossary/copper_gold_ratio/)
- **Workbench Quant**: [Event-Study CAR v2 & Stress Lab](/id/quant/events-audit-stress/) · [Matriks 39 Aset IMPACT](/id/models/impact-matrix/)
- **Terminal Live**: [Buka Meja Komoditas Fisik ↗](https://watch.srikresna.tech/?page=desk_commodities)
