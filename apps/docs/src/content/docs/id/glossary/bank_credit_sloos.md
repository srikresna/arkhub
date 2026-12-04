---
title: "Kredit Perbankan Swasta (SLOOS & Federal Reserve H.8)"
description: "Mengukur persentase bersih bank AS yang memperketat syarat pinjaman korporasi (SLOOS DRTSCILM) bersama pertumbuhan tahunan total kredit dan pinjaman bank komersial AS (H.8 TOTBKCR & TOTLL)."
sidebar:
  label: "bank_credit_sloos"
---

- **Kode Istilah**: `bank_credit_sloos`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Mengukur persentase bersih bank AS yang memperketat syarat pinjaman korporasi (SLOOS DRTSCILM) bersama pertumbuhan tahunan total kredit dan pinjaman bank komersial AS (H.8 TOTBKCR & TOTLL).

## Formula & Spesifikasi

$$
SLOOS = \%Tightening - \%Easing \quad \cdot \quad H.8 YoY = (TOTBKCR_t / TOTBKCR_{t-52w} - 1) \times  100\%
$$

## Landasan Analitik

Lown & Morgan (2006, Journal of Money, Credit and Banking) membuktikan bahwa pengetatan standar kredit bank di survei SLOOS mendahului perlambatan pertumbuhan pinjaman riil, pelebaran spread kredit HY, dan resesi AS selama 2–4 kuartal karena sektor riil dan UKM sangat bergantung pada pembiayaan bank.

## Dampak Pasar

SLOOS > +20% (pengetatan keras) disertai perlambatan H.8 YoY menekan saham siklikal & kredit HY; pelonggaran SLOOS (< 0%) menopang ekspansi bisnis.

## Referensi

- Lown & Morgan (2006, Journal of Money, Credit and Banking: The Credit Cycle and the Business Cycle)
- Federal Reserve H.8 Assets and Liabilities of Commercial Banks

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
