---
title: "Matriks 39 Bank Sentral Global & Indeks Difusi Siklus Suku Bunga (BIS WS_CBPOL)"
description: "Pelacak terpadu suku bunga kebijakan resmi 39 bank sentral global—mencakup seluruh 8 bank sentral G8 ditambah 31 bank sentral Asia/ASEAN (termasuk BI, PBOC, RBI, BoK), Eropa non-Euro, Amerika Latin, dan Timur Tengah/Afrika dari dataset BIS WS_CBPOL—lengkap dengan perubahan 3 bulan/12 bulan serta indeks difusi kenaikan vs pemangkasan bersih."
sidebar:
  label: "global_39_cb_matrix"
---

- **Kode Istilah**: `global_39_cb_matrix`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Pelacak terpadu suku bunga kebijakan resmi 39 bank sentral global—mencakup seluruh 8 bank sentral G8 ditambah 31 bank sentral Asia/ASEAN (termasuk BI, PBOC, RBI, BoK), Eropa non-Euro, Amerika Latin, dan Timur Tengah/Afrika dari dataset BIS WS_CBPOL—lengkap dengan perubahan 3 bulan/12 bulan serta indeks difusi kenaikan vs pemangkasan bersih.

## Formula & Spesifikasi

$$
Diffusion\_3M = ((N\_Hiking - N\_Cutting) / N\_Active) \times  100\%
$$

## Landasan Analitik

Dataset Bank for International Settlements (BIS WS_CBPOL) menyediakan deret waktu suku bunga kebijakan terstandarisasi untuk 39 otoritas moneter dunia. Menggabungkan sinyal frekuensi harian bank sentral G8 dengan seri bulanan BIS memungkinkan pemantauan sinkronisasi siklus pelonggaran atau pengetatan global—konvensi tanda positif (+) menandakan pengetatan/kenaikan bersih sedangkan negatif (−) menandakan pelonggaran/pemangkasan bersih.

## Dampak Pasar

Peralihan difusi global ke zona negatif dalam (siklus pemangkasan tersinkronisasi lintas G8 dan EM) mendorong ekspansi likuiditas global yang konstruktif bagi emas, ekuitas siklikal, dan aset berisiko; sebaliknya lonjakan difusi positif menekan valuasi lintas aset.

## Referensi

- Bank for International Settlements (BIS), Central Bank Policy Rates Statistics (WS_CBPOL)
- Rey (2015), Dilemma Not Trilemma: The Global Financial Cycle and Monetary Policy Independence, NBER WP 21162

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja FX G8 & Bank Sentral (I-102)](/id/desks/g8-fx-central-banks/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_rates)
