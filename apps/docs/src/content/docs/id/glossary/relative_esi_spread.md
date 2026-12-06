---
title: "Relative Economic Surprise Spread (ESI_US − ESI_G7/CN)"
description: "Selisih Indeks Kejutan Ekonomi (actual vs konsensus terstandar) Amerika Serikat dibanding kawasan utama lain (EU, JP, GB, AU, CN, CA, CH) untuk mengukur keunggulan momentum data makro relatif."
sidebar:
  label: "relative_esi_spread"
---

- **Kode Istilah**: `relative_esi_spread`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Selisih Indeks Kejutan Ekonomi (actual vs konsensus terstandar) Amerika Serikat dibanding kawasan utama lain (EU, JP, GB, AU, CN, CA, CH) untuk mengukur keunggulan momentum data makro relatif.

## Formula & Spesifikasi

$$
Rel\_ESI(US, X) = ESI\_US - ESI\_X \quad \cdot \quad ESI\_c = \Sigma  w_k \quad \cdot \quad ((Actual_k - Cons_k) / \sigma _k)
$$

## Landasan Analitik

Pasar mata uang dan spread yield lintas negara bereaksi terhadap kejutan data relatif terhadap ekspektasi konsensus, bukan sekadar level makro absolut. Mempartisi kalender ekonomi per negara menghindari pencampuran standar deviasi lintas ekonomi.

## Dampak Pasar

Melebarnya ESI_US − ESI_EU mendukung penguatan DXY dan tekanan pada EURUSD melalui repricing diferensial yield 2Y; penyempitan tajam sering memicu pembalikan USD.

## Referensi

- Scotti (2016), Surprise and Uncertainty Indexes, Journal of Monetary Economics

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=events_calendar)
