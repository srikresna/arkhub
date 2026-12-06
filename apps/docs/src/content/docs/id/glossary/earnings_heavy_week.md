---
title: "Mega-Cap Earnings Heavy-Week Radar (Bobot SPX / NDX)"
description: "Pengukur persentase bobot kapitalisasi indeks S&P 500 dan Nasdaq 100 yang merilis laporan keuangan kuartalan dalam pekan yang sama."
sidebar:
  label: "earnings_heavy_week"
---

- **Kode Istilah**: `earnings_heavy_week`
- **Domain**: `intel`
- **Tahap Lapis**: `local`

## Definisi

Pengukur persentase bobot kapitalisasi indeks S&P 500 dan Nasdaq 100 yang merilis laporan keuangan kuartalan dalam pekan yang sama.

## Formula & Spesifikasi

$$
Share\_Week = \Sigma  Weight_i (heavyweight constituents reporting Mon-Sun) \quad \cdot \quad Heavy \ge  15.0 pp
$$

## Landasan Analitik

Sepuluh emiten terbesar menyumbang ~39% bobot SPX dan ~54% bobot NDX. Ketika emiten-emiten ini melaporkan laba dalam pekan yang sama (≥ 15 pp bobot indeks), volatilitas tersirat indeks dan risiko gap pasca-penutupan meningkat secara struktural walau kalender makro sedang sepi.

## Dampak Pasar

Pada pekan HEAVY (≥ 15 pp), hindari over-leverage pada ES1/NQ1 menjelang penutupan sesi AS karena laporan mega-cap dapat memicu gap lintas-indeks dan menyeret sentimen kripto/FX.

## Referensi

- S&P 500 & Nasdaq-100 Constituent Weighting Methodology

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`fed_communications`](/id/glossary/fed_communications/) · [`prediction_market_skew`](/id/glossary/prediction_market_skew/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=events_news)
