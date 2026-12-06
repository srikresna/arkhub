---
title: "Deribit DVOL, Skew 25-Delta & Premi Risiko Volatilitas Kripto (VRP)"
description: "Diagnostik permukaan opsi kripto institusional dari Deribit Public v2 untuk BTC dan ETH: indeks volatilitas tersirat 30 hari ke depan (DVOL), skew risk-reversal 25-delta pada tenor 7H, 30H, dan 90H, kemiringan struktur tenor (30H − 7H dan 90H − 30H), titik max pain open interest opsi, serta 30D Volatility/Variance Risk Premium linier (VRP) yang membandingkan DVOL (atau ATM IV 30H) terhadap volatilitas realisasi spot 30 hari (kalendar 365 hari)."
sidebar:
  label: "deribit_dvol_skew"
---

- **Kode Istilah**: `deribit_dvol_skew`
- **Domain**: `crypto_deriv`
- **Tahap Lapis**: `local`

## Definisi

Diagnostik permukaan opsi kripto institusional dari Deribit Public v2 untuk BTC dan ETH: indeks volatilitas tersirat 30 hari ke depan (DVOL), skew risk-reversal 25-delta pada tenor 7H, 30H, dan 90H, kemiringan struktur tenor (30H − 7H dan 90H − 30H), titik max pain open interest opsi, serta 30D Volatility/Variance Risk Premium linier (VRP) yang membandingkan DVOL (atau ATM IV 30H) terhadap volatilitas realisasi spot 30 hari (kalendar 365 hari).

## Formula & Spesifikasi

$$
RR_{25\Delta }(T) = IV_{25C}(T) - IV_{25P}(T) \quad \cdot \quad VRP_{30d} = DVOL - RV_{30d} \quad \cdot \quad TermSlope_{30-7} = IV_{30d} - IV_{7d} \quad \cdot \quad TermSlope_{90-30} = IV_{90d} - IV_{30d}
$$

## Landasan Analitik

Karena Deribit mengonsentrasikan mayoritas likuiditas opsi kripto institusional global, risk-reversal 25-delta mencerminkan permintaan konveksitas arah secara presisi: skew negatif dalam mematok premi proteksi penurunan (put lebih mahal dari call), sedangkan skew positif ekstrem menandakan pengejaran gamma call (Alexander & Imeraj, 2023). Selisih linier DVOL dikurangi RV 30H (dalam poin persentase volatilitas tahunan, dengan fallback ke ATM IV 30H bila DVOL belum tersedia) mengukur kompensasi risiko penjual opsi dan membedakan kepanikan hedging dari rezim carry tenang.

## Dampak Pasar

Skew 25-delta 7H/30H yang sangat negatif bersamaan dengan inversi struktur tenor volatilitas (IV 7H > IV 30H sehingga TermSlope 30−7 negatif) menandai stres lindung nilai akut dan risiko likuidasi tinggi; skew call positif ekstrem dengan VRP terkompresi memperingatkan kepadatan spekulasi yang rentan terhadap pembalikan.

## Referensi

- Deribit Volatility Index (DVOL) & Public Options Surface Methodology
- Alexander & Imeraj (2023), The Bitcoin VIX and Its Variance Risk Premium, Journal of Alternative Investments 26(1)
- Carr & Wu (2009), Variance Risk Premia, Review of Financial Studies 22(3)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & Kalibrasi](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`crypto_deriv`](/id/glossary/crypto_deriv/) · [`stablecoin_onchain_mvrv`](/id/glossary/stablecoin_onchain_mvrv/) · [`puell_hash_ribbons`](/id/glossary/puell_hash_ribbons/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_crypto)
