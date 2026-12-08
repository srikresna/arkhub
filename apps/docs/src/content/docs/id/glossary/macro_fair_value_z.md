---
title: "Cross-Asset Macro Fair-Value Residual Z (PIT Ridge + ECM Gate)"
description: "Skor valuasi relatif aset terhadap fundamental makronya menggunakan regresi Ridge bergulir 504 hari bebas lookahead (strict PIT), dilengkapi gerbang Error-Correction Model (ECM) untuk mendeteksi apakah aset benar-benar mean-reverting atau sedang mengalami regime decoupling struktural."
sidebar:
  label: "macro_fair_value_z"
---

- **Kode Istilah**: `macro_fair_value_z`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Skor valuasi relatif aset terhadap fundamental makronya menggunakan regresi Ridge bergulir 504 hari bebas lookahead (strict PIT), dilengkapi gerbang Error-Correction Model (ECM) untuk mendeteksi apakah aset benar-benar mean-reverting atau sedang mengalami regime decoupling struktural.

## Formula & Spesifikasi

$$
e_t = y_t - (\hat{\beta}_0 + z_t^{\top}\hat{\beta}_{t-1}) \quad \cdot \quad Z\_FV = (e_t - \bar{e}_{126}) / s_{e,126} \quad \cdot \quad \Delta e = \alpha  + \gamma e_{t-1}
$$

## Landasan Analitik

Mengikuti kerangka BEER Clark & MacDonald (1998) dan uji kointegrasi Engle–Granger (1987), standarisasi prediktor dan penalti Ridge dilakukan ketat pada jendela [t−W, t−1] agar residual e_t murni out-of-sample. Gerbang ECM menandai regime_decoupled bila half-life > 60 hari, t_γ > −2.87 (nilai kritis 5% Dickey–Fuller univariat OOS N=1 MacKinnon 2010 pada T=252), atau R²_OOS ≤ 0, yang krusial untuk mencegah pelabelan keliru saat break struktural seperti pembelian emas bank sentral pasca-2022.

## Dampak Pasar

Saat tidak decoupled, |Z_FV| ≥ 2.0 menandakan dislokasi valuasi makro yang rawan mean-reversion; saat regime_decoupled aktif, sinyal valuasi tidak boleh dipakai melawan tren struktural.

## Referensi

- Clark & MacDonald (1998), Exchange Rates and Economic Fundamentals (IMF WP 98/67)
- Hoerl & Kennard (1970), Ridge Regression, Technometrics
- Engle & Granger (1987), Co-Integration and Error Correction, Econometrica

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)
- **Istilah Glosarium Terkait**: [`meucci_pca_neff`](/id/glossary/meucci_pca_neff/) · [`rv_pair_matrix`](/id/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/id/glossary/nelson_siegel_fx_curve/) · [`lustig_verdelhan_dol_carry`](/id/glossary/lustig_verdelhan_dol_carry/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
