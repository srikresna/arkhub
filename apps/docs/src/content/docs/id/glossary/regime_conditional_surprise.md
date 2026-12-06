---
title: "Matriks Kejutan Makro Bersyarat Rezim (ρ_SB × COT_Z × JK × HAR-RV-J)"
description: "Kerangka evaluasi reaksi kejutan makro kausal PIT di 10 keluarga rilis utama (CPI, Core CPI, NFP, Core PCE, FOMC, ISM Manufaktur, ISM Jasa, Penjualan Ritel, Klaim Pengangguran, dan PDB) yang mengondisikan sensitivitas harga terhadap korelasi Saham–Obligasi bergulir 60 hari (ρ_SB), kepadatan posisi CFTC COT (|z| ≥ 1,5), tingkat kelanjutan vs pembalikan yield D0 Jarociński–Karadi, serta rasio peluruhan lompatan HAR-RV-J."
sidebar:
  label: "regime_conditional_surprise"
---

- **Kode Istilah**: `regime_conditional_surprise`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Kerangka evaluasi reaksi kejutan makro kausal PIT di 10 keluarga rilis utama (CPI, Core CPI, NFP, Core PCE, FOMC, ISM Manufaktur, ISM Jasa, Penjualan Ritel, Klaim Pengangguran, dan PDB) yang mengondisikan sensitivitas harga terhadap korelasi Saham–Obligasi bergulir 60 hari (ρ_SB), kepadatan posisi CFTC COT (|z| ≥ 1,5), tingkat kelanjutan vs pembalikan yield D0 Jarociński–Karadi, serta rasio peluruhan lompatan HAR-RV-J.

## Formula & Spesifikasi

$$
S_k(t) = (Actual_t - Consensus_t) / \sigma _{k, \le t-1} \quad \cdot \quad Regime(\rho _{SB}) = {INFLATION\_RATES if \rho _{SB} > 0.1; GROWTH if \rho _{SB} < -0.1}
$$

## Landasan Analitik

Boyd, Hu & Jagannathan (2005) dan Cieslak & Pang (2021) menunjukkan bahwa berita ekonomi yang sama memicu reaksi ekuitas berlawanan tergantung rezim korelasi Saham–Obligasi: saat ρ_SB positif (rezim inflasi/suku bunga), kejutan panas menekan saham sekaligus obligasi; saat ρ_SB negatif (rezim pertumbuhan), kejutan pertumbuhan kuat menopang ekuitas. Dekomposisi HAR-RV-J (Andersen, Bollerslev & Diebold, 2007) mengukur seberapa cepat komponen lompatan volatilitas meluruh pasca rilis.

## Dampak Pasar

Kejutan makro yang menabrak posisi COT padat (|z| ≥ 1,5) memiliki probabilitas fade lebih tinggi bila retensi yield D0 gagal bertahan, sedangkan kejutan searah rezim ρ_SB aktif dengan peluruhan HAR-RV-J lambat cenderung berlanjut sepanjang horizon D+1 hingga D+5.

## Referensi

- Boyd, Hu & Jagannathan (2005), The Stock Market's Reaction to Unemployment News: Why Bad News Is Usually Good for Stocks, Journal of Finance 60(2)
- Cieslak & Pang (2021), Common Shocks in Stocks and Bonds, Journal of Financial Economics 142(2)
- Andersen, Bollerslev & Diebold (2007), Roughing It Up: Including Jump Components in the Measurement, Modeling, and Forecasting of Return Volatility, Review of Economics and Statistics 89(4)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
