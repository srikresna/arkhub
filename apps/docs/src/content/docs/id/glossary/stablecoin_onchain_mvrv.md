---
title: "Likuiditas Stablecoin (Fiat Dry Powder vs USDe Sintetis) & MVRV On-Chain"
description: "Pemantauan likuiditas dan valuasi on-chain kripto yang memisahkan secara ketat cadangan fiat murni (USDT + USDC sebagai dry powder spot) dari stablecoin sintetis berbasis carry derivatif (USDe), dipadukan dengan deviasi peg (basis poin), Z-score 365H MVRV (Market Value to Realized Value), dan arus bersih bursa CoinMetrics untuk BTC dan ETH."
sidebar:
  label: "stablecoin_onchain_mvrv"
---

- **Kode Istilah**: `stablecoin_onchain_mvrv`
- **Domain**: `crypto_deriv`
- **Tahap Lapis**: `local`

## Definisi

Pemantauan likuiditas dan valuasi on-chain kripto yang memisahkan secara ketat cadangan fiat murni (USDT + USDC sebagai dry powder spot) dari stablecoin sintetis berbasis carry derivatif (USDe), dipadukan dengan deviasi peg (basis poin), Z-score 365H MVRV (Market Value to Realized Value), dan arus bersih bursa CoinMetrics untuk BTC dan ETH.

## Formula & Spesifikasi

$$
FiatDryPowder = Supply_{USDT} + Supply_{USDC} \quad \cdot \quad USDeShare = Supply_{USDe} / Supply_{Total} \quad \cdot \quad MVRV_{Z365} = (MVRV_t - \mu _{365}) / \sigma _{365}
$$

## Landasan Analitik

Pertumbuhan suplai USDT + USDC mencerminkan injeksi likuiditas fiat bersih ke ekosistem kripto, sedangkan ekspansi USDe didorong oleh basis perpetual futures positif sehingga rentan terhadap kontraksi siklikal saat funding berbalik negatif. Rasio MVRV mengukur laba-rugi belum terealisasi kolektif pemegang koin terhadap harga realisasi historis (cost basis on-chain), sedangkan arus masuk bersih ke bursa menandakan suplai siap jual jangka pendek.

## Dampak Pasar

Ekspansi USDT + USDC dengan MVRV Z-score moderat menopang tren naik BTC/ETH yang sehat; deviasi peg > 50 bp pada stablecoin fiat (atau > 100 bp pada USDe) maupun lonjakan MVRV Z365 > +2,5 bersamaan arus masuk bursa tinggi memperingatkan risiko deleveraging tajam.

## Referensi

- DefiLlama Stablecoins API, Circulating Supply & Peg Telemetry
- CoinMetrics Community Network Data, MVRV Ratio & Exchange Flow Methodology
- BIS Working Papers (2023), Stablecoins, Crypto Leverage and Funding Fragility

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja Kripto Institusional](/id/desks/crypto-institutional/)
- **Istilah Glosarium Terkait**: [`crypto_deriv`](/id/glossary/crypto_deriv/) · [`deribit_dvol_skew`](/id/glossary/deribit_dvol_skew/) · [`puell_hash_ribbons`](/id/glossary/puell_hash_ribbons/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_crypto_inst)
