---
title: "Lapis 2B — Fast Daily Bias (1–5D)"
description: "Skor bias arah jangka pendek 1–5 hari kerja (−100 s.d. +100) yang dipisahkan secara ketat dari skor swing 20D terkalibrasi dan dari atribut D=0. Dibangun murni dari variabel state persisten/kondisional: rezim shock Jarociński–Karadi, FedWatch Δ1d/Δ5d, DXY harian Δ5d, spread yield 2Y Δ5d, kelangkaan SOFR−IORB, arus Spot ETF 5 hari, positioning CME VOI/CVOL, News Radar NLP, serta saluran geopolitik/energi emas berkondisi kredit/likuiditas (BIS WP 1380)."
sidebar:
  label: "fast_daily_bias"
---

- **Kunci Glosarium**: `fast_daily_bias`
- **Domain**: `impact`
- **Tahap Lapis**: `main`

## Definisi

Skor bias arah jangka pendek 1–5 hari kerja (−100 s.d. +100) yang dipisahkan secara ketat dari skor swing 20D terkalibrasi dan dari atribut D=0. Dibangun murni dari variabel state persisten/kondisional: rezim shock Jarociński–Karadi, FedWatch Δ1d/Δ5d, DXY harian Δ5d, spread yield 2Y Δ5d, kelangkaan SOFR−IORB, arus Spot ETF 5 hari, positioning CME VOI/CVOL, News Radar NLP, serta saluran geopolitik/energi emas berkondisi kredit/likuiditas (BIS WP 1380).

## Formula & Spesifikasi

```text
Fast_Bias_1_5D = round((Σ(impact_i · w_i) / Σw_i) · 100) · ≥ +20 BULLISH_1_5D · ≤ −20 BEARISH_1_5D
```

## Landasan Analitik

Variabel kontemporer D=0 tidak boleh langsung diperlakukan sebagai prediktor karena risiko kebocoran waktu. Fast Daily Bias hanya menggunakan variabel state yang secara ekonomi persisten atau kondisional pada horizon 1–5 hari, dan menerapkan hasil riset BIS Working Paper No. 1380 pada emas: lonjakan minyak/geopolitik hanya menghasilkan bid safe-haven emas ketika stres kredit dan likuiditas belum memicu likuidasi kas (dash-for-cash). Seluruh aturan disinkronkan zero-drift dengan mesin backtest PIT (D=0 & D+1, HAC, BH-FDR).

## Dampak Pasar

Memberikan konteks taktis 1–5 hari untuk menyelaraskan timing swing dengan skor struktural 20D; konflik antara Fast Daily Bias (1–5D) dan Skor 20D menandakan fase counter-trend atau konsolidasi.

## Referensi

- Jarociński & Karadi (2020), AEJ: Macroeconomics 12(2)
- BIS Working Papers No. 1380 (Gold Safe-Haven Conditioning)
- ark-watch I-083 PIT Calibration Protocol (D=0 & D+1, HAC, BH-FDR)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
