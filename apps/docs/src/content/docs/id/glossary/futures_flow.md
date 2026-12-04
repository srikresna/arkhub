---
title: "CME Futures Flow (ΔHarga × ΔOpen Interest)"
description: "Matriks 4 kuadran arus modal harian dari CME Final Volume & Open Interest (VOI) yang menyilangkan perubahan harga settlement dengan perubahan Open Interest."
sidebar:
  label: "futures_flow"
---

- **Kode Istilah**: `futures_flow`
- **Domain**: `futures_flow`
- **Tahap Lapis**: `local`

## Definisi

Matriks 4 kuadran arus modal harian dari CME Final Volume & Open Interest (VOI) yang menyilangkan perubahan harga settlement dengan perubahan Open Interest.

## Formula & Spesifikasi

$$
\Delta P>0 \& \Delta OI>0 = New Longs \quad \cdot \quad \Delta P>0 \& \Delta OI<0 = Short Covering \quad \cdot \quad \Delta P<0 \& \Delta OI>0 = New Shorts \quad \cdot \quad \Delta P<0 \& \Delta OI<0 = Long Liq
$$

## Landasan Analitik

Data Final VOI (bukan Preliminary) dipakai setelah kliring CME mencocokkan posisi bersih lintas kontrak aktif kronologis. Penambahan OI membuktikan masuknya kontrak/modal baru (convictional build), sedangkan penurunan OI membuktikan penutupan posisi lama (de-risking/covering).

## Dampak Pasar

Tren paling sehat terjadi saat harga dan Final OI naik bersamaan; reli dengan OI turun (Short Covering) rawan cepat kehabisan tenaga.

## Referensi

- CME Group Daily Volume & Open Interest (VOI) Clearing Standard

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`cvol_surface`](/id/glossary/cvol_surface/) · [`cme_options_walls`](/id/glossary/cme_options_walls/) · [`cme_rnsk_basis_momentum`](/id/glossary/cme_rnsk_basis_momentum/) · [`comex_registered_eligible`](/id/glossary/comex_registered_eligible/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cme)
