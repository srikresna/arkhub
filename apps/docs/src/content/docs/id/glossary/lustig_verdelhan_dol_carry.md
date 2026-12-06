---
title: "Faktor Risiko FX Lustig–Roussanov–Verdelhan (DOL & HML_FX Carry)"
description: "Dekomposisi dua faktor utama pasar valuta asing global: faktor Dollar (DOL, rata-rata return USD terhadap seluruh 7 mayor G8) dan faktor Carry (HML_FX, selisih return keranjang mata uang berbunga tertinggi dikurangi mata uang pendanaan berbunga terendah), distandarkan menjadi Z-score bergulir 20 hari."
sidebar:
  label: "lustig_verdelhan_dol_carry"
---

- **Kode Istilah**: `lustig_verdelhan_dol_carry`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Dekomposisi dua faktor utama pasar valuta asing global: faktor Dollar (DOL, rata-rata return USD terhadap seluruh 7 mayor G8) dan faktor Carry (HML_FX, selisih return keranjang mata uang berbunga tertinggi dikurangi mata uang pendanaan berbunga terendah), distandarkan menjadi Z-score bergulir 20 hari.

## Formula & Spesifikasi

$$
DOL = (1/7) \Sigma  r(USD,i) \quad \cdot \quad HML\_FX = mean(r\_High2) - mean(r\_Low2)
$$

## Landasan Analitik

Lustig, Roussanov & Verdelhan (2011, Review of Financial Studies) menunjukkan bahwa lebih dari 80% variasi cross-sectional return mata uang global dijelaskan oleh dua faktor risiko sistematis: risiko Dolar agregat (DOL) dan risiko Carry (HML_FX). Memantau kedua Z-score ini membedakan reli USD luas dari rotasi risk-on carry murni.

## Dampak Pasar

Ketika HML_FX Z negatif tajam sementara DOL Z melonjak positif, pasar sedang berada dalam fase likuidasi carry (carry unwind) di mana JPY/CHF/USD menguat tajam melawan AUD/NZD/CAD.

## Referensi

- Lustig, Roussanov & Verdelhan (2011), Common Risk Factors in Currency Markets, Review of Financial Studies 24(11)
- Menkhoff, Sarno, Schmeling & Schrimpf (2012), Carry Trades and Global Foreign Exchange Volatility, Journal of Finance 67(2)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja FX G8 & Bank Sentral (I-102)](/id/desks/g8-fx-central-banks/)
- **Istilah Glosarium Terkait**: [`meucci_pca_neff`](/id/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/id/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/id/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/id/glossary/nelson_siegel_fx_curve/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
