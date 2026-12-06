---
title: "Kemiringan Kurva & Faktor Nelson–Siegel FX (2s10s & Level Relatif)"
description: "Representasi struktur tenor obligasi pemerintah G8 melalui level pendek (2Y) dan kemiringan kurva (10Y − 2Y) relatif lintas negara untuk memisahkan ekspektasi kebijakan jangka dekat dari siklus pertumbuhan makro."
sidebar:
  label: "nelson_siegel_fx_curve"
---

- **Kode Istilah**: `nelson_siegel_fx_curve`
- **Domain**: `quant`
- **Tahap Lapis**: `local`

## Definisi

Representasi struktur tenor obligasi pemerintah G8 melalui level pendek (2Y) dan kemiringan kurva (10Y − 2Y) relatif lintas negara untuk memisahkan ekspektasi kebijakan jangka dekat dari siklus pertumbuhan makro.

## Formula & Spesifikasi

$$
Slope\_2s10s = (Y\_10Y - Y\_2Y) \times  100 bp \quad \cdot \quad Diff\_2Y(B/Q) = (Y\_2Y,B - Y\_2Y,Q) \times  100 bp
$$

## Landasan Analitik

Chen & Tsang (2013) membuktikan bahwa faktor Nelson–Siegel relatif (level, slope, curvature) antar kurva imbal hasil dua negara memiliki daya prediksi signifikan terhadap return kurs FX berhorizon 1 hingga 12 bulan karena merangkum arah suku bunga kebijakan sekaligus risiko pertumbuhan masa depan.

## Dampak Pasar

Pelebaran spread 2Y yang disertai pendataran kurva relatif lebih kuat pada mata uang dasar menandakan pengetatan kebijakan hawkish relatif yang umumnya menopang tren FX searah.

## Referensi

- Chen & Tsang (2013), What Does the Yield Curve Tell Us About Exchange Rate Predictability?, Review of Economics and Statistics 95(1)
- Nelson & Siegel (1987), Parsimonious Modeling of Yield Curves, Journal of Business 60(4)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja FX G8 & Bank Sentral (I-102)](/id/desks/g8-fx-central-banks/)
- **Istilah Glosarium Terkait**: [`meucci_pca_neff`](/id/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/id/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/id/glossary/rv_pair_matrix/) · [`lustig_verdelhan_dol_carry`](/id/glossary/lustig_verdelhan_dol_carry/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
