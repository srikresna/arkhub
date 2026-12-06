---
title: "G8 Central Bank Pricing Matrix & Divergensi Kebijakan (8 Bank Sentral)"
description: "Matriks terpadu harga pasar ekspektasi suku bunga 8 bank sentral G8 (Fed, ECB, BoE, BoJ, RBA, BoC, SNB, RBNZ) yang membandingkan rapat berikutnya, total bps terharga 12 bulan, suku bunga terminal, dan selisih divergensi kebijakan terhadap The Fed."
sidebar:
  label: "g7_cb_pricing_matrix"
---

- **Kode Istilah**: `g7_cb_pricing_matrix`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Matriks terpadu harga pasar ekspektasi suku bunga 8 bank sentral G8 (Fed, ECB, BoE, BoJ, RBA, BoC, SNB, RBNZ) yang membandingkan rapat berikutnya, total bps terharga 12 bulan, suku bunga terminal, dan selisih divergensi kebijakan terhadap The Fed.

## Formula & Spesifikasi

$$
-ln DF(T_k) = \Sigma _j (n_{k,j}/B) \quad \cdot \quad f_j \quad \cdot \quad Policy\_Div\_vs\_Fed\_bp = Priced\_12M\_CB - Priced\_12M\_Fed
$$

## Landasan Analitik

Setiap bank sentral dibootstrap sesuai konvensi kurva pasar uang aslinya: FedWatch & ECB €STR OIS, BoE SONIA OIS dalam ruang log-DF kontinu (menghindari bias +8–12 bp), BoJ JSDA TRR ACT/365 dengan penanda specialness repo, RBA F1/F17 zero-coupon dengan catatan swap-spread, BoC Valet CORRA/2Y GoC, SNB SARON forward H2–H5 (bukan H6–H8 backward compound), serta RBNZ OCR/BKBM & NZD Swap dalam ruang log-DF kontinu.

## Dampak Pasar

Pergeseran divergensi ekspektasi 12M antar 8 bank sentral G8 merupakan pendorong primer tren kurs FX mayor (EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, NZDUSD) beserta seluruh pasangan silang G8.

## Referensi

- Bank of England Yield Curve & OIS Methodology
- ECB €STR Forward Curve Bootstrapping
- Reserve Bank of Australia Statistical Tables F1 & F17
- Reserve Bank of New Zealand (RBNZ) OCR, BKBM & NZD Swap Curve Statistics

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_rates)
