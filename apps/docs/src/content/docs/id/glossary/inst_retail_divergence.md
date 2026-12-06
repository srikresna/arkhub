---
title: "Institutional vs Leveraged/Retail Divergence"
description: "Skor divergensi terstandar Z-score yang membandingkan posisi lindung nilai institusi dan aliran ETF spot melawan spekulator berdaya ungkit (Hedge Funds/CTA), sentimen ritel, dan kepadatan derivatif kripto untuk mengidentifikasi titik balik kontrarian."
sidebar:
  label: "inst_retail_divergence"
---

- **Kode Istilah**: `inst_retail_divergence`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Skor divergensi terstandar Z-score yang membandingkan posisi lindung nilai institusi dan aliran ETF spot melawan spekulator berdaya ungkit (Hedge Funds/CTA), sentimen ritel, dan kepadatan derivatif kripto untuk mengidentifikasi titik balik kontrarian.

## Formula & Spesifikasi

$$
DivScore = Score\_Institutional(Options OI Skew\_z, COT Commercial/AssetMgr, Spot ETF) - Score\_SpecRetail(COT Leveraged/MM, Sentiment, Crypto Crowding)
$$

## Landasan Analitik

Skew opsi CME dinormalisasi dengan Z-score terhadap distribusi historis 60–252 hari masing-masing kontrak agar bias struktural (misalnya dominasi put protektif pada indeks ekuitas atau call pada emas) tidak menimbulkan sinyal bias permanen. Pada kontrak keuangan TFF, spekulator berdaya ungkit diberi label jujur sebagai Leveraged Speculators (HF/CTA), sedangkan pada logam mulia Commercial Hedgers menggabungkan posisi Producer dan Swap Dealer.

## Dampak Pasar

Divergensi positif kuat (akumulasi institusional saat spekulator/ritel pesimistis ekstrem) memberi konteks kontrarian bullish; divergensi negatif kuat menandai risiko distribusi di puncak reli.

## Referensi

- Cheng, Kirilenko & Xiong (2015), Convective Risk Flows in Commodity Futures Markets, RFS
- CFTC Traders in Financial Futures (TFF) & Disaggregated Commitments of Traders Methodology

## Model & Istilah Terkait

- **Spesifikasi Model**: [Musiman, Siklus GLI & Divergensi](/id/quant/seasonality-gli-divergence/)
- **Istilah Glosarium Terkait**: [`meucci_pca_neff`](/id/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/id/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/id/glossary/rv_pair_matrix/) · [`global_liquidity_cycle`](/id/glossary/global_liquidity_cycle/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_divergence)
