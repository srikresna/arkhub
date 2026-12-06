---
title: "Fed Qualitative Communications & Survey Tone"
description: "Skor sentimen kuantitatif (−100 dovish/lunak s.d. +100 hawkish/ketat) yang diekstrak dari publikasi resmi Federal Reserve: Beige Book (kondisi 12 distrik), SLOOS, SCOOS, Financial Stability Report, Risalah FOMC (Minutes), dan Konferensi Pers FOMC."
sidebar:
  label: "fed_communications"
---

- **Kode Istilah**: `fed_communications`
- **Domain**: `intel`
- **Tahap Lapis**: `local`

## Definisi

Skor sentimen kuantitatif (−100 dovish/lunak s.d. +100 hawkish/ketat) yang diekstrak dari publikasi resmi Federal Reserve: Beige Book (kondisi 12 distrik), SLOOS, SCOOS, Financial Stability Report, Risalah FOMC (Minutes), dan Konferensi Pers FOMC.

## Formula & Spesifikasi

$$
Tone \in  [-100, +100] + Structural Bias \in  {-1 Easing/Dovish, 0 Neutral, +1 Tightening/Hawkish}
$$

## Landasan Analitik

Riset komunikasi bank sentral (Hansen & McMahon, 2016; Loughran–McDonald) membuktikan perubahan nada narasi Beige Book dan Risalah FOMC sering mendahului pergeseran arah suku bunga kebijakan beberapa rapat lebih awal sebelum tercermin di data makro tertinggal.

## Dampak Pasar

Pergeseran nada ke arah hawkish/tightening mendorong yield 2Y & DXY naik; pelunakan nada Beige Book/Minutes membuka ruang reli obligasi, emas, dan indeks.

## Referensi

- Federal Reserve Board Beige Book, SLOOS, SCOOS, FSR & FOMC Minutes
- Hansen & McMahon (2016, Journal of International Economics)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`earnings_heavy_week`](/id/glossary/earnings_heavy_week/) · [`prediction_market_skew`](/id/glossary/prediction_market_skew/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_rates)
