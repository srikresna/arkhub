---
title: "Event-Study CAR Fan (t−5 → t+10 · Causal PIT)"
description: "Analisis studi peristiwa (Event Study) Cumulative Abnormal Return dari 5 hari bursa sebelum hingga 10 hari bursa sesudah rilis makro utama (CPI, NFP, PCE, FOMC, Lelang Treasury) dengan Z-score kejutan ekspansif kausal PIT dan perataan hari kerja AS."
sidebar:
  label: "event_study_car_fan"
---

- **Kode Istilah**: `event_study_car_fan`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Analisis studi peristiwa (Event Study) Cumulative Abnormal Return dari 5 hari bursa sebelum hingga 10 hari bursa sesudah rilis makro utama (CPI, NFP, PCE, FOMC, Lelang Treasury) dengan Z-score kejutan ekspansif kausal PIT dan perataan hari kerja AS.

## Formula & Spesifikasi

$$
CAR_i(t) = \Pi _{s=t0}^{t} (1 + r_{i,s}) - 1 \quad \cdot \quad z\_surprise(t) = (Actual_t - Consensus_t) / \sigma _{expanding, \le  t-1}
$$

## Landasan Analitik

Setiap kejutan ekonomi dinormalisasi hanya menggunakan simpangan baku rilis historis yang sudah terjadi sebelum tanggal rilis tersebut (zero look-ahead bias). Grid waktu diselaraskan ke hari bursa AS sehingga rilis Jumat seperti NFP memiliki t+1 tepat pada hari Senin, bukan akhir pekan. Polaritas lelang Treasury dibedakan dari rilis inflasi/tenaga kerja, dan pita P25–P75 hanya ditampilkan bila ukuran sampel bucket memadai.

## Dampak Pasar

Membantu trader memetakan dinamika pra-rilis (t−5..t0) dan pola drift atau pembalikan pasca-kejutan (t+1..t+10) untuk setiap kategori kejutan (Above, Inline, Below) sebelum merancang posisi swing di sekitar katalis makro.

## Referensi

- MacKinlay (1997), Event Studies in Economics and Finance, Journal of Economic Literature 35(1)
- Gürkaynak, Sack & Swanson (2005), Do Actions Speak Louder Than Words? The Response of Asset Prices to Monetary Policy Actions and Statements, IJCB

## Model & Istilah Terkait

- **Spesifikasi Model**: [Studi Peristiwa, Audit & Stress Lab](/id/quant/events-audit-stress/)
- **Istilah Glosarium Terkait**: [`global_liquidity_cycle`](/id/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/id/glossary/inst_retail_divergence/) · [`market_seasonality`](/id/glossary/market_seasonality/) · [`bsadf_explosiveness`](/id/glossary/bsadf_explosiveness/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)
