---
title: "Dealer GEX & Zero-Gamma Flip (Black-76)"
description: "Estimasi eksposur gamma dolar dealer per pergerakan 1% futures menggunakan model Black-76 pada open interest opsi CME, beserta titik harga Zero-Gamma Flip di mana rezim hedging dealer berubah dari meredam volatilitas (Positive Gamma) menjadi memperbesar pergerakan (Negative Gamma)."
sidebar:
  label: "dealer_gex_zero_gamma"
---

- **Kode Istilah**: `dealer_gex_zero_gamma`
- **Domain**: `derivatives`
- **Tahap Lapis**: `main`

## Definisi

Estimasi eksposur gamma dolar dealer per pergerakan 1% futures menggunakan model Black-76 pada open interest opsi CME, beserta titik harga Zero-Gamma Flip di mana rezim hedging dealer berubah dari meredam volatilitas (Positive Gamma) menjadi memperbesar pergerakan (Negative Gamma).

## Formula & Spesifikasi

$$
GEX_i(F) = s_i \quad \cdot \quad \Gamma_{B76}(F,K_i,T_i,r,\sigma _i) \quad \cdot \quad OI_i \quad \cdot \quad M \quad \cdot \quad F^2 \quad \cdot \quad 0.01 \quad \cdot \quad NetGEX(F\_flip) = 0
$$

## Landasan Analitik

Berbeda dari posisi dealer berlabel pelanggan (OPRA/ISEE), OI opsi bursa bersifat unsigned sehingga memakai konvensi standar institusional (s = +1 call, −1 put) sebagai proksi yang harus dibaca dengan kehati-hatian pada komoditas/FX. Pada kontrak kuotasi terbalik (6J/6C/6S), perhitungan GEX dilakukan pada ruang CME asli lalu dipetakan ke spot (1/K) dengan penukaran label dinding Call/Put.

## Dampak Pasar

Di atas Zero-Gamma Flip (Positive Gamma), hedging dealer cenderung menekan lonjakan intraday dan menahan harga di dekat Call/Put Wall; di bawahnya (Negative Gamma), breakout mudah mengalami akselerasi.

## Referensi

- Black (1976), Journal of Financial Economics
- Barbon & Buraschi (2021), Gamma Fragility
- Ni, Pearson & Poteshman (2005; 2021), Journal of Financial Economics

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)
- **Istilah Glosarium Terkait**: [`cta_trend_pivots`](/id/glossary/cta_trend_pivots/) · [`vol_control_deleveraging`](/id/glossary/vol_control_deleveraging/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cme)
