---
title: "AONIA / RBA Interbank Overnight Cash Rate"
description: "Suku bunga kas antarbank semalam Australia (Cash Rate · RBA Statistical Table F1) yang menjadi acuan resmi Reserve Bank of Australia untuk menentukan posisi kebijakan moneter AUD dan selisih carry terhadap G8."
sidebar:
  label: "aonia_rba"
---

- **Kode Istilah**: `aonia_rba`
- **Domain**: `macro`
- **Tahap Lapis**: `raw`

## Definisi

Suku bunga kas antarbank semalam Australia (Cash Rate · RBA Statistical Table F1) yang menjadi acuan resmi Reserve Bank of Australia untuk menentukan posisi kebijakan moneter AUD dan selisih carry terhadap G8.

## Formula & Spesifikasi

$$
Implied\_RBA\_Path\_bp = (ACGB\_2Y_t - RBA\_CashTarget_t) \times  100 bp
$$

## Landasan Analitik

Reserve Bank of Australia menerbitkan target suku bunga kas, AONIA aktual, serta kurva obligasi pemerintah Australia (ACGB 2Y/10Y) pada tabel F1/F2/F17. Karena Australia sangat bergantung pada ekspor bijih besi dan batu bara ke Asia, ekspektasi jalur AONIA berinteraksi langsung dengan indeks harga komoditas RBA I2.

## Dampak Pasar

Repricing hawkish pada ACGB 2Y di atas target AONIA ketika harga komoditas bulk RBA kuat menopang AUDUSD dan AUDJPY; sebaliknya pivot dovish RBA melemahkan AUD lintas pasangan silang.

## Referensi

- Reserve Bank of Australia, Statistical Tables F1, F2 & F17
- Chen, Rogoff & Rossi (2010), Can Exchange Rates Forecast Commodity Prices?, Quarterly Journal of Economics 125(3)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja FX G8 & Bank Sentral (I-102)](/id/desks/g8-fx-central-banks/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
