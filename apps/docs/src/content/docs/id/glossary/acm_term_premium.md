---
title: "NY Fed ACM Term Premium (1Y · 2Y · 5Y · 10Y)"
description: "Kompensasi risiko ekstra (dalam %) yang diminta investor obligasi untuk mengunci dana pada tenor lebih panjang dibanding menggulirkan suku bunga jangka pendek berturut-turut, dihitung dari model 5-faktor Adrian–Crump–Moench NY Fed."
sidebar:
  label: "acm_term_premium"
---

- **Kode Istilah**: `acm_term_premium`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Kompensasi risiko ekstra (dalam %) yang diminta investor obligasi untuk mengunci dana pada tenor lebih panjang dibanding menggulirkan suku bunga jangka pendek berturut-turut, dihitung dari model 5-faktor Adrian–Crump–Moench NY Fed.

## Formula & Spesifikasi

$$
Yield(n) = Risk\_Neutral\_Expected\_Path(n) + ACMTP(n) \quad \cdot \quad n \in  {1Y, 2Y, 5Y, 10Y}
$$

## Landasan Analitik

Model Adrian, Crump & Moench (2013, NY Fed) memisahkan kenaikan yield Treasury menjadi dua sumber yang berdampak sangat berbeda bagi trader: (1) ekspektasi kenaikan suku bunga FOMC (risk-neutral path) vs (2) kenaikan Term Premium akibat defisit fiskal, pasokan lelang Treasury, atau ketidakpastian inflasi jangka panjang. Pilar B memberi bobot 30% pada shock Δ60d ACMTP10 agar tekanan durasi fiskal tertangkap secara eksplisit.

## Dampak Pasar

Lonjakan ACM Term Premium (bear steepening fiskal) menekan valuasi ekuitas durasi panjang dan memicu volatilitas obligasi meski The Fed tidak menaikkan suku bunga.

## Referensi

- Adrian, Crump & Moench (2013, Journal of Financial Economics 110(1))
- Kim & Wright (2005, Federal Reserve Board: THREEFYTP10 cross-check)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_curve)
