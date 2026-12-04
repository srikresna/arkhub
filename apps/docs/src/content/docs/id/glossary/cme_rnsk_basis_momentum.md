---
title: "Risk-Neutral Skewness Opsi Komoditas (RNSK) & Basis-Momentum"
description: "Sinyal derivatif komoditas lintas-seksi dan deret waktu yang menggabungkan Risk-Neutral Skewness bebas-model (RNSK) yang diekstrak dari kurva opsi out-of-the-money CME (Bakshi, Kapadia & Madan, 2003) dengan Futures Basis-Momentum (Boons & Prado, 2019) yang mengukur selisih momentum historis antara kontrak berjangka bulan terdekat dan bulan berikutnya pada emas, perak, tembaga, dan platinum."
sidebar:
  label: "cme_rnsk_basis_momentum"
---

- **Kode Istilah**: `cme_rnsk_basis_momentum`
- **Domain**: `futures_flow`
- **Tahap Lapis**: `local`

## Definisi

Sinyal derivatif komoditas lintas-seksi dan deret waktu yang menggabungkan Risk-Neutral Skewness bebas-model (RNSK) yang diekstrak dari kurva opsi out-of-the-money CME (Bakshi, Kapadia & Madan, 2003) dengan Futures Basis-Momentum (Boons & Prado, 2019) yang mengukur selisih momentum historis antara kontrak berjangka bulan terdekat dan bulan berikutnya pada emas, perak, tembaga, dan platinum.

## Formula & Spesifikasi

$$
RNSK = (e^{rT} W - 3 \mu  e^{rT} V + 2 \mu ^3) / (e^{rT} V - \mu ^2)^{3/2} \quad \cdot \quad BM_{t} = \Pi _{s=t-11}^{t} (1 + R_{1,s}) - \Pi _{s=t-11}^{t} (1 + R_{2,s})
$$

## Landasan Analitik

Bakshi, Kapadia & Madan (2003) serta Fernandez-Perez et al. (2018) membuktikan bahwa distribusi komoditas dengan skewness risk-neutral negatif menuntut imbal hasil ekspektasi positif akibat preferensi skewness investor dan permintaan lindung nilai asimetris. Boons & Prado (2019) menunjukkan bahwa Basis-Momentum menangkap ketidakseimbangan kemiringan kurva futures dan kapasitas kliring spekulatif lintas tenor secara independen dari roll yield statis.

## Dampak Pasar

Basis-Momentum positif disertai pengetatan spread kurva depan menandakan kelangkaan fisik dan arus permintaan kliring yang mendukung logam; RNSK negatif ekstrem mencerminkan lindung nilai kejatuhan asimetris yang secara historis mendahului stabilisasi imbal hasil ke depan.

## Referensi

- Bakshi, Kapadia & Madan (2003), Stock Return Characteristics, Skew Laws, and the Differential Pricing of Individual Equity Options, Review of Financial Studies 16(1)
- Fernandez-Perez, Frijns, Fuertes & Miffre (2018), The Skewness of Commodity Futures Returns, Journal of Banking & Finance 86
- Boons & Prado (2019), Basis-Momentum, Journal of Finance 74(1)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & Kalibrasi](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`futures_flow`](/id/glossary/futures_flow/) · [`cvol_surface`](/id/glossary/cvol_surface/) · [`cme_options_walls`](/id/glossary/cme_options_walls/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cme)
