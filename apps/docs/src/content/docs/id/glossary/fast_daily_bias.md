---
title: "Lapis 2B: Fast Daily Bias (1–5D)"
description: "Skor bias arah jangka pendek 1–5 hari kerja (−100 s.d. +100) yang dipisahkan secara ketat dari skor swing 20D terkalibrasi dan dari atribut D=0. Dibangun murni dari variabel state persisten/kondisional: rezim shock Jarociński–Karadi, FedWatch Δ1d/Δ5d, DXY harian Δ5d, spread yield 2Y Δ5d, kelangkaan SOFR−IORB, arus Spot ETF 5 hari, positioning CME VOI/CVOL, News Radar NLP, serta saluran geopolitik/energi emas berkondisi kredit/likuiditas (BIS WP 1380)."
sidebar:
  label: "fast_daily_bias"
---

- **Kode Istilah**: `fast_daily_bias`
- **Domain**: `impact`
- **Tahap Lapis**: `main`

## Definisi

Skor bias arah jangka pendek 1–5 hari kerja (−100 s.d. +100) yang dipisahkan secara ketat dari skor swing 20D terkalibrasi dan dari atribut D=0. Dibangun murni dari variabel state persisten/kondisional: rezim shock Jarociński–Karadi, FedWatch Δ1d/Δ5d, DXY harian Δ5d, spread yield 2Y Δ5d, kelangkaan SOFR−IORB, arus Spot ETF 5 hari, positioning CME VOI/CVOL, News Radar NLP, serta saluran geopolitik/energi emas berkondisi kredit/likuiditas (BIS WP 1380).

## Formula & Spesifikasi

$$
Fast\_Bias\_1\_5D = round((\Sigma (impact_i \quad \cdot \quad w_i) / \Sigma w_i) \quad \cdot \quad 100) \quad \cdot \quad \ge  +20 BULLISH\_1\_5D \quad \cdot \quad \le  -20 BEARISH\_1\_5D
$$

## Landasan Analitik

Variabel kontemporer D=0 tidak boleh langsung diperlakukan sebagai prediktor karena risiko kebocoran waktu. Fast Daily Bias hanya menggunakan variabel state yang secara ekonomi persisten atau kondisional pada horizon 1–5 hari, dan menerapkan hasil riset BIS Working Paper No. 1380 pada emas: lonjakan minyak/geopolitik hanya menghasilkan bid safe-haven emas ketika stres kredit dan likuiditas belum memicu likuidasi kas (dash-for-cash). Seluruh aturan disinkronkan zero-drift dengan mesin backtest PIT (D=0 & D+1, HAC, BH-FDR).

## Dampak Pasar

Memberikan konteks taktis 1–5 hari untuk menyelaraskan timing swing dengan skor struktural 20D; konflik antara Fast Daily Bias (1–5D) dan Skor 20D menandakan fase counter-trend atau konsolidasi.

## Referensi

- Jarociński & Karadi (2020), AEJ: Macroeconomics 12(2)
- BIS Working Papers No. 1380 (Gold Safe-Haven Conditioning)
- ΦARK WATCH I-083 PIT Calibration Protocol (D=0 & D+1, HAC, BH-FDR)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Lapis 1B & 2B: Daily Pulse & Shapley R²](/id/models/daily-pulse-shapley/)
- **Istilah Glosarium Terkait**: [`active_drivers_shapley`](/id/glossary/active_drivers_shapley/) · [`morning_digest`](/id/glossary/morning_digest/) · [`crypto_risk_gate`](/id/glossary/crypto_risk_gate/) · [`metals_defensive_overlay`](/id/glossary/metals_defensive_overlay/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)
