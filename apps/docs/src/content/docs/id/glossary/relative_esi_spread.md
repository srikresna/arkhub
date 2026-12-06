---
title: "Relative Economic Surprise Spread (22 Ekonomi Global · 21 Spread vs US)"
description: "Selisih Indeks Kejutan Ekonomi (actual vs konsensus terstandar) Amerika Serikat terhadap 21 ekonomi global lain—mencakup seluruh 22 ekonomi (G8: US, EU, GB, JP, AU, CA, CH, NZ; Asia & EM: CN, ID, IN, KR, SG, BR, MX, ZA, TR; Eropa: FR, IT, ES, SE, NO)—untuk mengukur keunggulan momentum data makro relatif."
sidebar:
  label: "relative_esi_spread"
---

- **Kode Istilah**: `relative_esi_spread`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Selisih Indeks Kejutan Ekonomi (actual vs konsensus terstandar) Amerika Serikat terhadap 21 ekonomi global lain—mencakup seluruh 22 ekonomi (G8: US, EU, GB, JP, AU, CA, CH, NZ; Asia & EM: CN, ID, IN, KR, SG, BR, MX, ZA, TR; Eropa: FR, IT, ES, SE, NO)—untuk mengukur keunggulan momentum data makro relatif.

## Formula & Spesifikasi

$$
Rel\_ESI(US, X) = ESI:US - ESI:X \quad \cdot \quad ESI\_c = \Sigma  w_k \quad \cdot \quad ((Actual_k - Cons_k) / \sigma _k)
$$

## Landasan Analitik

Pasar mata uang dan spread yield lintas negara bereaksi terhadap kejutan data relatif terhadap ekspektasi konsensus, bukan sekadar level makro absolut. Mempartisi kalender ekonomi dan standar deviasi kejutan secara ketat per negara pada seluruh 22 ekonomi menjaga kebersihan 21 seri spread ESI:US_MINUS_<CC> tanpa pencampuran skala lintas negara.

## Dampak Pasar

Melebarnya ESI:US − ESI:X mendukung penguatan DXY dan tekanan pada pasangan lawan USD melalui repricing diferensial yield 2Y; penyempitan tajam sering memicu pembalikan USD serta rotasi lintas FX G8 dan EM.

## Referensi

- Scotti (2016), Surprise and Uncertainty Indexes, Journal of Monetary Economics

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=events_calendar)
