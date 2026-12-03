---
title: "CME Futures Flow (ΔHarga × ΔOpen Interest)"
description: "Matriks 4 kuadran arus modal harian dari CME Final Volume & Open Interest (VOI) yang menyilangkan perubahan harga settlement dengan perubahan Open Interest."
sidebar:
  label: "futures_flow"
---

- **Kunci Glosarium**: `futures_flow`
- **Domain**: `futures_flow`
- **Tahap Lapis**: `local`

## Definisi

Matriks 4 kuadran arus modal harian dari CME Final Volume & Open Interest (VOI) yang menyilangkan perubahan harga settlement dengan perubahan Open Interest.

## Formula & Spesifikasi

```text
ΔP>0 & ΔOI>0 = New Longs · ΔP>0 & ΔOI<0 = Short Covering · ΔP<0 & ΔOI>0 = New Shorts · ΔP<0 & ΔOI<0 = Long Liq
```

## Landasan Analitik

Data Final VOI (bukan Preliminary) dipakai setelah kliring CME mencocokkan posisi bersih lintas kontrak aktif kronologis. Penambahan OI membuktikan masuknya kontrak/modal baru (convictional build), sedangkan penurunan OI membuktikan penutupan posisi lama (de-risking/covering).

## Dampak Pasar

Tren paling sehat terjadi saat harga dan Final OI naik bersamaan; reli dengan OI turun (Short Covering) rawan cepat kehabisan tenaga.

## Referensi

- CME Group Daily Volume & Open Interest (VOI) Clearing Standard

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
