---
title: "Pergeseran Rezim Korelasi FX ↔ Lintas Aset (20D vs 60D · Anti-Epps)"
description: "Detektor anomali keterkaitan 10 simbol FX G8 terhadap 11 aset non-FX (ekuitas AS, logam, energi, kripto, obligasi TLT) menggunakan log-return harian EOD selaras untuk menandai patahan korelasi |r_20D − r_60D| ≥ 0,35."
sidebar:
  label: "fx_cross_asset_regime_shift"
---

- **Kode Istilah**: `fx_cross_asset_regime_shift`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Detektor anomali keterkaitan 10 simbol FX G8 terhadap 11 aset non-FX (ekuitas AS, logam, energi, kripto, obligasi TLT) menggunakan log-return harian EOD selaras untuk menandai patahan korelasi |r_20D − r_60D| ≥ 0,35.

## Formula & Spesifikasi

$$
\Delta r = r\_20D - r\_60D \quad \cdot \quad RegimeShift \iff  |\Delta r| \ge  0.35 (daily EOD log-returns)
$$

## Landasan Analitik

Menghitung korelasi lintas zona waktu dari bar intraday memicu bias Epps (Epps, 1979) akibat perdagangan tidak sinkron antara Tokyo, London, dan New York. Menggunakan log-return penutupan harian (EOD) selaras ditambah EWMA 15 hari mendeteksi perubahan transmisi makro secara akurat—misalnya ketika USDJPY tiba-tiba berbalik berkorelasi negatif terhadap NQ1 atau XAUUSD lepas dari DXY.

## Dampak Pasar

Patahan korelasi |Δr| ≥ 0,35 memperingatkan bahwa hubungan lindung nilai atau konfirmasi makro lama sedang berubah sehingga asumsi diversifikasi portofolio harus segera ditinjau ulang.

## Referensi

- Epps (1979), Comovements in Stock Prices in the Very Short Run, Journal of the American Statistical Association 74(366)
- Forbes & Rigobon (2002), No Contagion, Only Interdependence, Journal of Finance 57(5)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja FX G8 & Bank Sentral (I-102)](/id/desks/g8-fx-central-banks/)
- **Istilah Glosarium Terkait**: [`meucci_pca_neff`](/id/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/id/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/id/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/id/glossary/nelson_siegel_fx_curve/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
