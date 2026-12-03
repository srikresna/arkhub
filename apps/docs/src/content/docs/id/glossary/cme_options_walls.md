---
title: "CME Options OI Walls, Front PCR & Max Pain"
description: "Peta konsentrasi Open Interest kontrak opsi CME per harga strike (Call Wall, Put Wall), rasio Put/Call OI kontrak terdekat, dan titik Max Pain (harga penyelesaian dengan total nilai intrinsik pemegang opsi paling kecil)."
sidebar:
  label: "cme_options_walls"
---

- **Kunci Glosarium**: `cme_options_walls`
- **Domain**: `futures_flow`
- **Tahap Lapis**: `local`

## Definisi

Peta konsentrasi Open Interest kontrak opsi CME per harga strike (Call Wall, Put Wall), rasio Put/Call OI kontrak terdekat, dan titik Max Pain (harga penyelesaian dengan total nilai intrinsik pemegang opsi paling kecil).

## Formula & Spesifikasi

```text
PCR = Put_OI / Call_OI · MaxPain = argmin_K [Σ Call_OI·max(0, K−S) + Σ Put_OI·max(0, S−K)]
```

## Landasan Analitik

Dealer opsi yang menjual Call/Put dalam ukuran besar melakukan delta-hedging dinamis di pasar futures. Konsentrasi OI terbesar di satu strike menciptakan efek pin/magnet (dealer long gamma meredam gerak di dekat wall) atau percepatan breakout (short gamma saat wall ditembus).

## Dampak Pasar

Call Wall menjadi zona pasokan/resisten alami dan Put Wall menjadi zona bantalan support; lonjakan PCR ekstrem menandakan proteksi penurunan pasar yang sangat padat.

## Referensi

- CME Group Options Settlements & Clearing OI Framework
- Ni, Pearson & Poteshman (2005, JFE — Stock Price Clustering on Option Expiration Dates)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
