---
title: "Spread Sovereign Eropa (BTP−Bund & OAT−Bund 10Y)"
description: "Selisih imbal hasil obligasi pemerintah 10 tahun Italia (BTP) dan Prancis (OAT) di atas obligasi pemerintah Jerman (Bund) dalam basis poin sebagai barometer utama risiko fragmentasi fiskal Zona Euro."
sidebar:
  label: "btp_bund_spread"
---

- **Kode Istilah**: `btp_bund_spread`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Selisih imbal hasil obligasi pemerintah 10 tahun Italia (BTP) dan Prancis (OAT) di atas obligasi pemerintah Jerman (Bund) dalam basis poin sebagai barometer utama risiko fragmentasi fiskal Zona Euro.

## Formula & Spesifikasi

$$
BTP\_Bund\_10Y (bp) = (IT\_10Y - DE\_10Y) \times  100 \quad \cdot \quad OAT\_Bund\_10Y (bp) = (FR\_10Y - DE\_10Y) \times  100
$$

## Landasan Analitik

Karena negara-negara Zona Euro berbagi mata uang tunggal tanpa penerbitan utang fiskal bersama yang penuh, risiko defisit dan keberlanjutan utang tercermin langsung pada pelebaran spread BTP−Bund dan OAT−Bund. Dalam kerangka kebijakan moneter ECB (Transmission Protection Instrument), pelebaran cepat di atas z-score 60 hari (+1.5σ hingga +2σ) menandakan ketegangan pasar obligasi Eropa sebelum merembet ke perbankan dan EURUSD.

## Dampak Pasar

Pelebaran tajam BTP−Bund atau OAT−Bund menekan EURUSD, saham perbankan Eropa, dan selera risiko global sambil mendorong arus safe-haven ke USD, CHF, dan emas.

## Referensi

- European Central Bank (ECB) Transmission Protection Instrument (TPI) Framework
- De Santis (2012, ECB Working Paper No. 1419: The Euro Area Sovereign Debt Crisis)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_rates)
