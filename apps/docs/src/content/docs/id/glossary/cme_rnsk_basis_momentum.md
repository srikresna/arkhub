---
title: "Risk-Neutral Skewness Opsi Komoditas (RNSK) & Basis-Momentum (20H / 60H)"
description: "Sinyal derivatif komoditas lintas-seksi dan deret waktu yang menggabungkan Risk-Neutral Skewness bebas-model (RNSK) dari kurva opsi out-of-the-money CME (Bakshi, Kapadia & Madan, 2003) dengan forward tersirat ATM Put-Call Parity serta Futures Basis-Momentum 20 hari dan 60 hari (Boons & Prado, 2019) yang mengukur selisih return majemuk antara kontrak futures likuid bulan depan dan kontrak berikutnya pada emas, perak, tembaga, dan platinum."
sidebar:
  label: "cme_rnsk_basis_momentum"
---

- **Kode Istilah**: `cme_rnsk_basis_momentum`
- **Domain**: `futures_flow`
- **Tahap Lapis**: `local`

## Definisi

Sinyal derivatif komoditas lintas-seksi dan deret waktu yang menggabungkan Risk-Neutral Skewness bebas-model (RNSK) dari kurva opsi out-of-the-money CME (Bakshi, Kapadia & Madan, 2003) dengan forward tersirat ATM Put-Call Parity serta Futures Basis-Momentum 20 hari dan 60 hari (Boons & Prado, 2019) yang mengukur selisih return majemuk antara kontrak futures likuid bulan depan dan kontrak berikutnya pada emas, perak, tembaga, dan platinum.

## Formula & Spesifikasi

$$
RNSK = (e^{rT} W - 3 \mu  e^{rT} V + 2 \mu ^3) / (e^{rT} V - \mu ^2)^{3/2} \quad \cdot \quad F_{pcp} = K + e^{rT}(C - P) \quad \cdot \quad BM_{w} = (\Pi _{s=t-w+1}^{t} (1 + R_{1,s}) - \Pi _{s=t-w+1}^{t} (1 + R_{2,s})) \times  100 (w = 20, 60)
$$

## Landasan Analitik

Bakshi, Kapadia & Madan (2003) serta Fernandez-Perez et al. (2018) membuktikan bahwa distribusi komoditas dengan skewness risk-neutral negatif menuntut imbal hasil ekspektasi positif; jangkar forward ATM Put-Call Parity (F_pcp) dan jadwal jatuh tempo opsi spesifik produk CME menjaga akurasi opsi serial komoditas. Boons & Prado (2019) menunjukkan bahwa Basis-Momentum 20H/60H pada kontrak likuid (OI ≥ 500) menangkap ketidakseimbangan kemiringan kurva futures dan kapasitas kliring spekulatif lintas tenor tanpa distorsi kontrak delivery yang tidak likuid.

## Dampak Pasar

Basis-Momentum 20H/60H positif disertai pengetatan spread kurva depan menandakan kelangkaan fisik dan arus permintaan kliring yang mendukung logam; RNSK negatif ekstrem mencerminkan lindung nilai kejatuhan asimetris yang secara historis mendahului stabilisasi imbal hasil ke depan.

## Referensi

- Bakshi, Kapadia & Madan (2003), Stock Return Characteristics, Skew Laws, and the Differential Pricing of Individual Equity Options, Review of Financial Studies 16(1)
- Fernandez-Perez, Frijns, Fuertes & Miffre (2018), The Skewness of Commodity Futures Returns, Journal of Banking & Finance 86
- Boons & Prado (2019), Basis-Momentum, Journal of Finance 74(1)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & Kalibrasi](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`futures_flow`](/id/glossary/futures_flow/) · [`cvol_surface`](/id/glossary/cvol_surface/) · [`cme_options_walls`](/id/glossary/cme_options_walls/) · [`comex_registered_eligible`](/id/glossary/comex_registered_eligible/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cme)
