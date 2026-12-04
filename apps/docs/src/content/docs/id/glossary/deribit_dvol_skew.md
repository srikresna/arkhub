---
title: "Deribit DVOL, Skew 25-Delta & Premi Risiko Varians Kripto"
description: "Diagnostik permukaan opsi kripto institusional dari Deribit Public v2 untuk BTC dan ETH: indeks volatilitas tersirat 30 hari ke depan (DVOL), skew risk-reversal 25-delta pada tenor 7H, 30H, dan 90H, struktur tenor volatilitas (90H − 7H), titik max pain open interest opsi, serta Variance Risk Premium (VRP) yang membandingkan volatilitas tersirat terhadap volatilitas realisasi spot."
sidebar:
  label: "deribit_dvol_skew"
---

- **Kode Istilah**: `deribit_dvol_skew`
- **Domain**: `crypto_deriv`
- **Tahap Lapis**: `local`

## Definisi

Diagnostik permukaan opsi kripto institusional dari Deribit Public v2 untuk BTC dan ETH: indeks volatilitas tersirat 30 hari ke depan (DVOL), skew risk-reversal 25-delta pada tenor 7H, 30H, dan 90H, struktur tenor volatilitas (90H − 7H), titik max pain open interest opsi, serta Variance Risk Premium (VRP) yang membandingkan volatilitas tersirat terhadap volatilitas realisasi spot.

## Formula & Spesifikasi

$$
RR_{25\Delta }(T) = IV_{25C}(T) - IV_{25P}(T) \quad \cdot \quad VRP = DVOL^2 - RV_{30d}^2 \quad \cdot \quad TermSlope = IV_{90d} - IV_{7d}
$$

## Landasan Analitik

Karena Deribit mengonsentrasikan mayoritas likuiditas opsi kripto institusional global, risk-reversal 25-delta mencerminkan permintaan konveksitas arah secara presisi: skew negatif dalam mematok premi proteksi penurunan (put lebih mahal dari call), sedangkan skew positif ekstrem menandakan pengejaran gamma call (Alexander & Imeraj, 2023). Perbandingan DVOL terhadap varians realisasi (VRP) mengukur kompensasi risiko penjual opsi dan membedakan kepanikan hedging dari rezim carry tenang.

## Dampak Pasar

Skew 25-delta 7H/30H yang sangat negatif bersamaan dengan inversi struktur tenor volatilitas (7H > 90H) menandai stres lindung nilai akut dan risiko likuidasi tinggi; skew call positif ekstrem dengan VRP terkompresi memperingatkan kepadatan spekulasi yang rentan terhadap pembalikan.

## Referensi

- Deribit Volatility Index (DVOL) & Public Options Surface Methodology
- Alexander & Imeraj (2023), The Bitcoin VIX and Its Variance Risk Premium, Journal of Alternative Investments 26(1)
- Carr & Wu (2009), Variance Risk Premia, Review of Financial Studies 22(3)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & Kalibrasi](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`crypto_deriv`](/id/glossary/crypto_deriv/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_crypto)
