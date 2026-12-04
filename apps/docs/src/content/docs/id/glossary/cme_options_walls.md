---
title: "CME Options OI Walls, Front PCR & Max Pain"
description: "Peta konsentrasi Open Interest kontrak opsi CME per harga strike (Call Wall, Put Wall), rasio Put/Call OI kontrak terdekat, dan titik Max Pain (harga penyelesaian dengan total nilai intrinsik pemegang opsi paling kecil)."
sidebar:
  label: "cme_options_walls"
---

- **Kode Istilah**: `cme_options_walls`
- **Domain**: `futures_flow`
- **Tahap Lapis**: `local`

## Definisi

Peta konsentrasi Open Interest kontrak opsi CME per harga strike (Call Wall, Put Wall), rasio Put/Call OI kontrak terdekat, dan titik Max Pain (harga penyelesaian dengan total nilai intrinsik pemegang opsi paling kecil).

## Formula & Spesifikasi

$$
PCR = Put\_OI / Call\_OI \quad \cdot \quad MaxPain = argmin\_K [\Sigma  Call\_OI\cdot max(0, K-S) + \Sigma  Put\_OI\cdot max(0, S-K)]
$$

## Landasan Analitik

Dealer opsi yang menjual Call/Put dalam ukuran besar melakukan delta-hedging dinamis di pasar futures. Konsentrasi OI terbesar di satu strike menciptakan efek pin/magnet (dealer long gamma meredam gerak di dekat wall) atau percepatan breakout (short gamma saat wall ditembus).

## Dampak Pasar

Call Wall menjadi zona pasokan/resisten alami dan Put Wall menjadi zona bantalan support; lonjakan PCR ekstrem menandakan proteksi penurunan pasar yang sangat padat.

## Referensi

- CME Group Options Settlements & Clearing OI Framework
- Ni, Pearson & Poteshman (2005, JFE: Stock Price Clustering on Option Expiration Dates)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`futures_flow`](/id/glossary/futures_flow/) · [`cvol_surface`](/id/glossary/cvol_surface/) · [`cme_rnsk_basis_momentum`](/id/glossary/cme_rnsk_basis_momentum/) · [`comex_registered_eligible`](/id/glossary/comex_registered_eligible/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cme)
