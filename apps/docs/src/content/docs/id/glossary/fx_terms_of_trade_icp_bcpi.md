---
title: "Terms of Trade FX Komoditas (RBA I2 · BoC BCPI · RBNZ ToT)"
description: "Indeks resmi nilai tukar perdagangan komoditas ekspor untuk mata uang komoditas G8: RBA Index of Commodity Prices (I2 Bulk & Total USD untuk AUD), Bank of Canada Commodity Price Index (BCPI Total & Energy untuk CAD), dan RBNZ Commodity Terms of Trade (untuk NZD)."
sidebar:
  label: "fx_terms_of_trade_icp_bcpi"
---

- **Kode Istilah**: `fx_terms_of_trade_icp_bcpi`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Indeks resmi nilai tukar perdagangan komoditas ekspor untuk mata uang komoditas G8: RBA Index of Commodity Prices (I2 Bulk & Total USD untuk AUD), Bank of Canada Commodity Price Index (BCPI Total & Energy untuk CAD), dan RBNZ Commodity Terms of Trade (untuk NZD).

## Formula & Spesifikasi

$$
ToT\_Score = clip(PctChg\_90D(ToT) \times  6.0, -100, +100)
$$

## Landasan Analitik

Chen, Rogoff & Rossi (2010) menunjukkan hubungan struktural kuat antara harga komoditas ekspor spesifik negara dengan nilai tukar riil mata uang komoditas (AUD, CAD, NZD). Mengukur perubahan 3 bulan dan 12 bulan indeks resmi bank sentral menghindari bias proksi minyak atau emas tunggal yang tidak mewakili komposisi ekspor bijih besi Australia maupun susu Selandia Baru.

## Dampak Pasar

Perbaikan serentak ToT 3 bulan/12 bulan memperkuat nilai wajar AUD, CAD, dan NZD serta memperbesar skor makro pasangan silang seperti AUDJPY dan CADJPY.

## Referensi

- Chen, Rogoff & Rossi (2010), Quarterly Journal of Economics 125(3)
- Reserve Bank of Australia Table I2; Bank of Canada BCPI; Reserve Bank of New Zealand Commodity Price Index

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja FX G8 & Bank Sentral (I-102)](/id/desks/g8-fx-central-banks/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
