---
title: "Global Liquidity Cycle Gauge (GLI 0–100)"
description: "Indikator komposit siklus likuiditas global berskala 0–100 yang menggabungkan momentum neraca bank sentral G3 (40%), kesehatan pipa pendanaan repo & kolateral (35%), serta impuls kredit swasta (25%) untuk memetakan empat fase siklus: Rebound, Calm, Speculation, dan Turbulence."
sidebar:
  label: "global_liquidity_cycle"
---

- **Kode Istilah**: `global_liquidity_cycle`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Indikator komposit siklus likuiditas global berskala 0–100 yang menggabungkan momentum neraca bank sentral G3 (40%), kesehatan pipa pendanaan repo & kolateral (35%), serta impuls kredit swasta (25%) untuk memetakan empat fase siklus: Rebound, Calm, Speculation, dan Turbulence.

## Formula & Spesifikasi

$$
GLI = 100 \quad \cdot \quad \Phi (0.40\cdot z\_CB + 0.35\cdot z\_Plumbing + 0.25\cdot z\_PrivateCredit) \quad \cdot \quad Phase = f(Level, \Delta 13w Momentum)
$$

## Landasan Analitik

Terinspirasi dari kerangka siklus likuiditas institusional Michael Howell (CrossBorder Capital). Level GLI saja tidak cukup; arah percepatan 13 minggu menentukan apakah likuiditas sedang pulih dari dasar (Rebound), ekspansi sehat (Calm), memuncak dengan risiko euforia (Speculation), atau menyusut cepat (Turbulence).

## Dampak Pasar

Fase Rebound dan Calm mendukung eksposur aset berdurasi panjang (ekuitas growth, kripto, logam mulia); fase Speculation menuntut disiplin trailing risk; fase Turbulence mendahului pelebaran spread kredit dan menuntut posisi defensif.

## Referensi

- Howell (2020), Capital Wars: The Rise of Global Liquidity
- Bank for International Settlements (BIS) Global Liquidity Indicators

## Model & Istilah Terkait

- **Spesifikasi Model**: [Musiman, Siklus GLI & Divergensi](/id/quant/seasonality-gli-divergence/)
- **Istilah Glosarium Terkait**: [`inst_retail_divergence`](/id/glossary/inst_retail_divergence/) · [`market_seasonality`](/id/glossary/market_seasonality/) · [`bsadf_explosiveness`](/id/glossary/bsadf_explosiveness/) · [`fx_hedge_rebalancing`](/id/glossary/fx_hedge_rebalancing/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_seasonality)
