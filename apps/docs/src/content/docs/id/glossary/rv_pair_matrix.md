---
title: "10-Pair Beta/Vol-Neutral Relative Value (RV) Matrix"
description: "Matriks 10 pasangan nilai relatif lintas aset (XAU/XAG, XAU/HG, ES/NQ, SPY/IWM, ETH/BTC, CL/BZ, EUR/GBP, AUD/JPY, 2s10s, 5s30s) yang menyajikan Z-score 252 hari, kecepatan mean-reversion half-life Ornstein-Uhlenbeck (AR(1)), momentum 20D, carry, dan keselarasan kuadran Dalio."
sidebar:
  label: "rv_pair_matrix"
---

- **Kode Istilah**: `rv_pair_matrix`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Matriks 10 pasangan nilai relatif lintas aset (XAU/XAG, XAU/HG, ES/NQ, SPY/IWM, ETH/BTC, CL/BZ, EUR/GBP, AUD/JPY, 2s10s, 5s30s) yang menyajikan Z-score 252 hari, kecepatan mean-reversion half-life Ornstein-Uhlenbeck (AR(1)), momentum 20D, carry, dan keselarasan kuadran Dalio.

## Formula & Spesifikasi

$$
Spread_t = ln(A_t/B_t) \quad \cdot \quad Z\_252 = (S_t - \mu_{252})/\sigma_{252} \quad \cdot \quad HL = -ln(2)/ln(\hat{\phi}_{AR1})
$$

## Landasan Analitik

Transaksi relative value memisahkan tema struktural (seperti rotasi siklikal XAU/HG atau growth vs breadth ES/NQ) dari arah beta pasar global. Mengukur half-life AR(1) membedakan spread yang cepat kembali ke rata-rata dari pasangan yang sedang trending oleh pergeseran kuadran makro.

## Dampak Pasar

Pasangan dengan |Z| ≥ 2.0, half-life pendek (<20D), dan searah dengan afinitas kuadran Dalio menawarkan peluang pair-trade dengan risiko arah makro yang lebih terkendali.

## Referensi

- Avellaneda & Lee (2010), Statistical Arbitrage in the US Equities Market, Quantitative Finance

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)
- **Istilah Glosarium Terkait**: [`meucci_pca_neff`](/id/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/id/glossary/macro_fair_value_z/) · [`nelson_siegel_fx_curve`](/id/glossary/nelson_siegel_fx_curve/) · [`lustig_verdelhan_dol_carry`](/id/glossary/lustig_verdelhan_dol_carry/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cme)
