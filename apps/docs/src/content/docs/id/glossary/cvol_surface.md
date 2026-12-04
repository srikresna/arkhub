---
title: "CME CVOL Surface (ATM Vol · Skew · UpVar/DnVar · Convexity)"
description: "Indeks volatilitas tersirat 30-hari resmi CME Group pada opsi futures Treasury, Logam, Energi, dan FX yang memecah total varians menjadi sisi atas (UpVar), sisi bawah (DnVar), kemiringan (Skew), dan kelengkungan ekor (Convexity)."
sidebar:
  label: "cvol_surface"
---

- **Kode Istilah**: `cvol_surface`
- **Domain**: `futures_flow`
- **Tahap Lapis**: `local`

## Definisi

Indeks volatilitas tersirat 30-hari resmi CME Group pada opsi futures Treasury, Logam, Energi, dan FX yang memecah total varians menjadi sisi atas (UpVar), sisi bawah (DnVar), kemiringan (Skew), dan kelengkungan ekor (Convexity).

## Formula & Spesifikasi

$$
Skew = UpVar - DnVar \quad \cdot \quad Convexity = CVOL / ATM (>1.0 = fat tails)
$$

## Landasan Analitik

Berbeda dari VIX yang hanya menangkap ekuitas S&P 500, metodologi model-free variance CME CVOL mengukur harga asuransi volatilitas langsung pada kontrak futures komoditas, FX, dan obligasi pemerintah AS. Skew positif (UpVar > DnVar) menandakan pelaku pasar membayar premi lebih mahal untuk opsi Call (risiko lonjakan naik, khas emas & minyak saat krisis geopolitik), sedangkan Skew negatif menandakan permintaan proteksi Put sisi bawah.

## Dampak Pasar

Call skew kuat pada GCVL/CLVL mengonfirmasi permintaan lindung nilai kenaikan harga; lonjakan Convexity dan TYVL/USVL menandakan stres volatilitas obligasi yang merembet ke seluruh aset.

## Referensi

- CME Group Volatility Index (CVOL) Whitepaper & Methodology

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`futures_flow`](/id/glossary/futures_flow/) · [`cme_options_walls`](/id/glossary/cme_options_walls/) · [`cme_rnsk_basis_momentum`](/id/glossary/cme_rnsk_basis_momentum/) · [`comex_registered_eligible`](/id/glossary/comex_registered_eligible/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cme)
