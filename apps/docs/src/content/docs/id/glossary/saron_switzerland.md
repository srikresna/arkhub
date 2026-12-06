---
title: "SARON (Swiss Average Rate Overnight · SNB)"
description: "Suku bunga repo semalam terselenggara SIX yang menjadi target operasional resmi Swiss National Bank (SNB) serta dasar kurva forward SARON 1M/3M untuk harga kebijakan moneter Swiss dan basis XCCY USDCHF."
sidebar:
  label: "saron_switzerland"
---

- **Kode Istilah**: `saron_switzerland`
- **Domain**: `macro`
- **Tahap Lapis**: `raw`

## Definisi

Suku bunga repo semalam terselenggara SIX yang menjadi target operasional resmi Swiss National Bank (SNB) serta dasar kurva forward SARON 1M/3M untuk harga kebijakan moneter Swiss dan basis XCCY USDCHF.

## Formula & Spesifikasi

$$
Implied\_SNB\_Path\_bp = (Confed\_2Y_t - SARON\_ON_t) \times  100 bp
$$

## Landasan Analitik

SNB mengarahkan suku bunga pasar uang CHF dekat kebijakan resminya melalui operasi likuiditas dan penetapan bunga berjenjang pada giro bank (sight deposits). Berbeda dari seri majemuk mundur (H6–H8), kurva forward SARON menangkap ekspektasi pasar atas pemangkasan atau kenaikan suku bunga SNB mendatang secara bersih.

## Dampak Pasar

Imbal hasil SARON yang sangat rendah atau negatif menjadikan CHF mata uang pendanaan carry utama, namun saat stres risiko global melonjak, repatriasi CHF dan penguatan spot USDCHF turun cepat memicu risiko intervensi SNB.

## Referensi

- Swiss National Bank (SNB), Monetary Policy Implementation & Data Portal
- SIX Swiss Exchange, SARON Benchmark Methodology

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja FX G8 & Bank Sentral (I-102)](/id/desks/g8-fx-central-banks/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
