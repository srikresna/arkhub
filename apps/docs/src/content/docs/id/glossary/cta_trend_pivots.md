---
title: "CTA Trend-Following Pivots (Multi-Horizon TSMOM)"
description: "Komposit sinyal tren time-series momentum (20/50/100/200 hari) yang dinormalisasi volatilitas EWMA 60 hari beserta level harga pivot eksak hari berikutnya P*(τ) yang memicu perubahan posisi dana sistematis CTA (Flat, +1, +2, −1, −2)."
sidebar:
  label: "cta_trend_pivots"
---

- **Kode Istilah**: `cta_trend_pivots`
- **Domain**: `derivatives`
- **Tahap Lapis**: `main`

## Definisi

Komposit sinyal tren time-series momentum (20/50/100/200 hari) yang dinormalisasi volatilitas EWMA 60 hari beserta level harga pivot eksak hari berikutnya P*(τ) yang memicu perubahan posisi dana sistematis CTA (Flat, +1, +2, −1, −2).

## Formula & Spesifikasi

$$
s_{h,t} = clip(ln(P_t/P_{t-h}) / (\sigma _{d,t}\sqrt{h}), -2, +2) \quad \cdot \quad S_t = \frac{1}{4}\Sigma  s_{h,t} \quad \cdot \quad f(P*(\tau )) = \tau 
$$

## Landasan Analitik

Pendekatan Moskowitz–Ooi–Pedersen (2012) dan Baltas–Kosowski (2013/2020) membagi return multi-horizon dengan volatilitas terkalibrasi agar tidak whipsaw seperti sinyal biner. Dengan menahan σ_{d,t} konstan pada EOD, fungsi komposit S_{t+1}(P) bersifat monoton sehingga level pemicu beli/jual CTA dapat diselesaikan eksak dengan bisection.

## Dampak Pasar

Penembusan level pivot CTA (terutama ambang Flat τ=0 atau ±1) sering memicu arus mekanis berlapis selama beberapa sesi yang memperkuat tren atau mempercepat stop-run.

## Referensi

- Moskowitz, Ooi & Pedersen (2012), Time Series Momentum, JFE
- Baltas & Kosowski (2013; 2020), Demystifying Time-Series Momentum Strategies

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)
- **Istilah Glosarium Terkait**: [`dealer_gex_zero_gamma`](/id/glossary/dealer_gex_zero_gamma/) · [`vol_control_deleveraging`](/id/glossary/vol_control_deleveraging/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cme)
