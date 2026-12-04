---
title: "Fisher Identity (DGS10 ≈ DFII10 + T10YIE)"
description: "Uji konsistensi matematis yang memverifikasi bahwa Yield Nominal 10Y (FRED:DGS10) sama dengan penjumlahan Yield Riil 10Y TIPS (FRED:DFII10) ditambah Breakeven Inflasi 10Y (FRED:T10YIE), dengan selisih residual kecil dari premi likuiditas TIPS dan efek tanggal observasi."
sidebar:
  label: "fisher_identity"
---

- **Kode Istilah**: `fisher_identity`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Uji konsistensi matematis yang memverifikasi bahwa Yield Nominal 10Y (FRED:DGS10) sama dengan penjumlahan Yield Riil 10Y TIPS (FRED:DFII10) ditambah Breakeven Inflasi 10Y (FRED:T10YIE), dengan selisih residual kecil dari premi likuiditas TIPS dan efek tanggal observasi.

## Formula & Spesifikasi

$$
\Delta  = DGS10 - (DFII10 + T10YIE) \quad \cdot \quad Valid gate: |\Delta | \le  0.25 pp
$$

## Landasan Analitik

Sesuai persamaan Irving Fisher (1930), imbal hasil obligasi nominal selalu tersusun dari kompensasi bunga riil ditambah kompensasi ekspektasi inflasi. Pengecekan otomatis ini memastikan tidak ada korupsi unit, salah skala, atau sinkronisasi rusak di antara ketiga seri Treasury FRED sebelum dipakai oleh Pilar A, Pilar B, dan model valuasi emas/ekuitas. Residual non-nol kecil (±1–15 bp) mencerminkan perbedaan tanggal rilis harian atau premi likuiditas pasar TIPS (D'Amico, Kim & Wei, 2018).

## Dampak Pasar

Kenaikan DGS10 yang didominasi DFII10 (real yield naik) bersifat negatif keras untuk XAUUSD, NQ1, dan BTC; kenaikan DGS10 yang didominasi T10YIE (breakeven naik sementara real yield datar) jauh lebih suportif bagi emas dan komoditas.

## Referensi

- Irving Fisher (1930, The Theory of Interest)
- D'Amico, Kim & Wei (2018, JFQA: Tips from TIPS: Inflation Risk & Liquidity Premia)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
