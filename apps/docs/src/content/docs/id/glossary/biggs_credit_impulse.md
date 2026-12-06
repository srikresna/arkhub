---
title: "Biggs–Mayer–Pick (2010) Credit Impulse Tiongkok"
description: "Turunan kedua aliran kredit baru sektor swasta Tiongkok terhadap PDB nominal 4 kuartal (diukur dalam % PDB), membedakan percepatan kredit baru dari sekadar level stok utang/PDB."
sidebar:
  label: "biggs_credit_impulse"
---

- **Kode Istilah**: `biggs_credit_impulse`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Turunan kedua aliran kredit baru sektor swasta Tiongkok terhadap PDB nominal 4 kuartal (diukur dalam % PDB), membedakan percepatan kredit baru dari sekadar level stok utang/PDB.

## Formula & Spesifikasi

$$
CI\_4Q,t = (C_t - C_{t-4})/Y_t - (C_{t-4} - C_{t-8})/Y_{t-4} \quad \cdot \quad Y_t = 100 \quad \cdot \quad C\_XDC,t / R\_770,t
$$

## Landasan Analitik

Biggs, Mayer & Pick (2010, DNB WP 248) menunjukkan bahwa pertumbuhan permintaan riil dan komoditas industri didorong oleh perubahan aliran kredit baru (turunan kedua stok kredit), bukan pertumbuhan stok kredit semata. Dengan menggabungkan BIS WS_TC XDC dan rasio % PDB (770), PDB nominal implisit Y_t direkonstruksi eksak tanpa galat bias pertumbuhan nominal.

## Dampak Pasar

Pembalikan naik Credit Impulse Tiongkok secara historis mendahului reli tembaga (HG1), AUDUSD, komoditas industri, dan saham emerging markets dengan jeda 6–9 bulan.

## Referensi

- Biggs, Mayer & Pick (2010), Credit and Economic Recovery, DNB Working Paper No. 248
- BIS Total Credit Statistics (WS_TC)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_growth)
