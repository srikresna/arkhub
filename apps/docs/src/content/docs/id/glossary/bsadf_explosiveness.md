---
title: "PSY (2015) BSADF Explosiveness Monitor"
description: "Uji ekonometrika deret waktu Phillips–Shi–Yu (2015) untuk mendeteksi perilaku harga eksplosif (gelembung atau akselerasi parabolik) secara real-time menggunakan nilai kritis Monte Carlo finite-sample pada ambang Pointwise 95% dan Family-Wise GSADF 95%."
sidebar:
  label: "bsadf_explosiveness"
---

- **Kode Istilah**: `bsadf_explosiveness`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Uji ekonometrika deret waktu Phillips–Shi–Yu (2015) untuk mendeteksi perilaku harga eksplosif (gelembung atau akselerasi parabolik) secara real-time menggunakan nilai kritis Monte Carlo finite-sample pada ambang Pointwise 95% dan Family-Wise GSADF 95%.

## Formula & Spesifikasi

$$
BSADF_{r2}(r0) = sup_{r1 \in  [0, r2 - r0]} ADF_{r1}^{r2} \quad \cdot \quad GSADF(r0) = sup_{r2 \in  [r0, 1]} BSADF_{r2}(r0)
$$

## Landasan Analitik

Berbeda dari indikator jenuh beli sederhana (seperti RSI), BSADF menguji secara formal apakah koefisien autoregresif harga menembus wilayah eksplosif (akar unit > 1) pada seluruh sub-jendela mundur yang berakhir di hari observasi. Ambang kritis dikalibrasi melalui simulasi Monte Carlo finite-sample sehingga mengendalikan tingkat positif palsu secara ketat.

## Dampak Pasar

Ketika BSADF emas menembus ambang eksplosif bersamaan dengan korelasi positif emas–ekuitas (≥ +0,30), sistem menaikkan status dari CO_MOVING menjadi EXPLOSIVE_PARADOX yang menandakan kerentanan pembalikan mendadak.

## Referensi

- Phillips, Shi & Yu (2015), Testing for Multiple Bubbles: Historical Episodes of Exuberance and Collapse in the S&P 500, International Economic Review 56(4)
- Bank for International Settlements (BIS) Bulletin No. 105 & Gold Safe-Haven Diagnostics (2025)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Diagnostik Struktural (BSADF & BIS-105)](/id/quant/diagnostics-2025/)
- **Istilah Glosarium Terkait**: [`global_liquidity_cycle`](/id/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/id/glossary/inst_retail_divergence/) · [`market_seasonality`](/id/glossary/market_seasonality/) · [`fx_hedge_rebalancing`](/id/glossary/fx_hedge_rebalancing/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)
