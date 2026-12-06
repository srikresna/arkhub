---
title: "Skew Nowcast Pra-Rilis & Probabilitas Pasar Prediksi (Kalshi / Polymarket)"
description: "Pengukuran asimetri ekspektasi pra-rilis yang menyandingkan model nowcast resmi real-time (Cleveland Fed Inflation Nowcasting, Atlanta Fed GDPNow, Philadelphia Fed SPF) serta probabilitas kontrak biner pasar prediksi teregulasi dan terdesentralisasi (Kalshi dan Polymarket) terhadap konsensus ekonom, distandarkan secara kausal PIT menjadi nowcastSkewZ."
sidebar:
  label: "prediction_market_skew"
---

- **Kode Istilah**: `prediction_market_skew`
- **Domain**: `intel`
- **Tahap Lapis**: `local`

## Definisi

Pengukuran asimetri ekspektasi pra-rilis yang menyandingkan model nowcast resmi real-time (Cleveland Fed Inflation Nowcasting, Atlanta Fed GDPNow, Philadelphia Fed SPF) serta probabilitas kontrak biner pasar prediksi teregulasi dan terdesentralisasi (Kalshi dan Polymarket) terhadap konsensus ekonom, distandarkan secara kausal PIT menjadi nowcastSkewZ.

## Formula & Spesifikasi

$$
nowcastSkewZ = (EnsembleNowcast_t - Consensus_t) / \sigma _{PIT, \le t-1} \quad \cdot \quad Dispersion = Std(Sources_t)
$$

## Landasan Analitik

Pasar prediksi berinsentif modal (Wolfers & Zitzewitz, 2004; Snowberg, Wolfers & Zitzewitz, 2013) dan nowcast berfrekuensi tinggi memperbarui ekspektasi lebih cepat dibanding survei ekonom yang terkunci beberapa hari sebelum rilis. Dalam sistem ini, nowcastSkewZ dan dispersi lintas sumber disajikan ketat sebagai konteks probabilistik risiko ekor, bukan ramalan titik deterministik.

## Dampak Pasar

Deviasi |nowcastSkewZ| ≥ 1,0σ disertai dispersi antar-sumber rendah memberi peringatan dini potensi kejutan satu arah sebelum rilis CPI/PCE/GDP/FOMC sehingga manajemen risiko dan ukuran posisi dapat disesuaikan sebelumnya.

## Referensi

- Wolfers & Zitzewitz (2004), Prediction Markets, Journal of Economic Perspectives 18(2)
- Federal Reserve Bank of Cleveland Inflation Nowcasting & Federal Reserve Bank of Atlanta GDPNow

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`earnings_heavy_week`](/id/glossary/earnings_heavy_week/) · [`fed_communications`](/id/glossary/fed_communications/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=events_news)
