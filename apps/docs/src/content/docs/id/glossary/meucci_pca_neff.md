---
title: "Meucci (2009) Correlation PCA & Effective Number of Bets (N_eff)"
description: "Ukuran jumlah taruhan independen sejati (N_eff Shannon & HHI) dalam portofolio aktif menggunakan dekomposisi PCA matriks korelasi dengan bobot terekspansi volatilitas, sehingga beberapa posisi yang tampak berbeda namun didorong satu faktor makro langsung terdeteksi."
sidebar:
  label: "meucci_pca_neff"
---

- **Kode Istilah**: `meucci_pca_neff`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Ukuran jumlah taruhan independen sejati (N_eff Shannon & HHI) dalam portofolio aktif menggunakan dekomposisi PCA matriks korelasi dengan bobot terekspansi volatilitas, sehingga beberapa posisi yang tampak berbeda namun didorong satu faktor makro langsung terdeteksi.

## Formula & Spesifikasi

$$
R = D^{-1}\Sigma D^{-1} = E\Lambda E^{\top} \quad \cdot \quad w\_vol = Dw \quad \cdot \quad v_k = (E^{\top}w\_vol)_k^2 \lambda _k \quad \cdot \quad p_k = v_k/\Sigma v \quad \cdot \quad N\_eff = exp(-\Sigma  p_k ln p_k)
$$

## Landasan Analitik

Meucci (2009) membuktikan bahwa diversifikasi bobot nominal menyesatkan ketika korelasi antar-aset tinggi. Menjalankan PCA pada matriks korelasi R dengan eksposur berbobot volatilitas w_vol = Dw menjaga varians portofolio tetap eksak sekaligus mencegah satu aset bervolatilitas ekstrem (seperti BTC) membajak PC1. Penyusutan Ledoit-Wolf diterapkan saat W < 3N atau matriks ill-conditioned.

## Dampak Pasar

Jika N_eff turun di bawah max(1.5, 0.45·N) atau PC1 menyerap ≥65% varians, portofolio sejatinya hanya memegang satu taruhan makro dan rawan drawdown serentak.

## Referensi

- Meucci (2009), Managing Diversification, Risk
- Ledoit & Wolf (2004), Journal of Multivariate Analysis

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)
- **Istilah Glosarium Terkait**: [`macro_fair_value_z`](/id/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/id/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/id/glossary/nelson_siegel_fx_curve/) · [`lustig_verdelhan_dol_carry`](/id/glossary/lustig_verdelhan_dol_carry/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)
