---
title: "Market Seasonality Engine (10Y / 15Y / ALL & YTD)"
description: "Peta musiman lintas 14 aset makro menggunakan seri harga tersambung rasio 1973–2026 untuk mengukur tingkat kemenangan bulanan/kuartalan, return median, dan perbandingan lintasan Year-to-Date (YTD) terhadap pita P25–P75 historis."
sidebar:
  label: "market_seasonality"
---

- **Kode Istilah**: `market_seasonality`
- **Domain**: `quant`
- **Tahap Lapis**: `local`

## Definisi

Peta musiman lintas 14 aset makro menggunakan seri harga tersambung rasio 1973–2026 untuk mengukur tingkat kemenangan bulanan/kuartalan, return median, dan perbandingan lintasan Year-to-Date (YTD) terhadap pita P25–P75 historis.

## Formula & Spesifikasi

$$
WinRate\_m = (1/N) \quad \cdot \quad \Sigma  I(r_{y,m} > 0) \quad \cdot \quad YTD\_Path(d) vs Median \& [P25, P75] across lookback windows
$$

## Landasan Analitik

Seluruh transisi dari seri proksi historis ke kontrak berjangka atau spot aktif disambungkan secara rasio (ratio-stitched) sehingga tidak ada lonjakan harga buatan pada tanggal transisi. Evaluasi memakai median dan pita antar-kuartil P25–P75 agar satu tahun krisis ekstrem tidak mendistorsi ekspektasi musiman.

## Dampak Pasar

Digunakan sebagai penguat konteks waktu dan penentuan ukuran posisi, bukan sinyal berdiri sendiri; keselarasan antara tren makro IMPACT dan jendela musiman positif meningkatkan keyakinan swing.

## Referensi

- Bouman & Jacobsen (2002), The Halloween Indicator, American Economic Review
- Keloharju, Linnainmaa & Nyberg (2016), Return Seasonalities, Journal of Finance

## Model & Istilah Terkait

- **Spesifikasi Model**: [Musiman, Siklus GLI & Divergensi](/id/quant/seasonality-gli-divergence/)
- **Istilah Glosarium Terkait**: [`meucci_pca_neff`](/id/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/id/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/id/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/id/glossary/nelson_siegel_fx_curve/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_seasonality)
