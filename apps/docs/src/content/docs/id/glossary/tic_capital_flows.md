---
title: "Arus Modal Asing Resmi vs Swasta US Treasury TIC"
description: "Dataset bulanan US Treasury International Capital (TIC) yang melacak total kepemilikan asing atas surat utang US Treasury (termasuk pemegang utama seperti Jepang dan Tiongkok) serta memisahkan pembelian bersih sekuritas AS lintas batas antara Institusi Resmi Asing (bank sentral dan dana kekayaan negara) melawan Investor Swasta Asing (manajer aset, bank, dan hedge fund)."
sidebar:
  label: "tic_capital_flows"
---

- **Kode Istilah**: `tic_capital_flows`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Dataset bulanan US Treasury International Capital (TIC) yang melacak total kepemilikan asing atas surat utang US Treasury (termasuk pemegang utama seperti Jepang dan Tiongkok) serta memisahkan pembelian bersih sekuritas AS lintas batas antara Institusi Resmi Asing (bank sentral dan dana kekayaan negara) melawan Investor Swasta Asing (manajer aset, bank, dan hedge fund).

## Formula & Spesifikasi

$$
NetUST_{Foreign} = NetUST_{Official} + NetUST_{Private} \quad \cdot \quad Ratio_{Priv/Off} = NetUST_{Private,12M} / |NetUST_{Official,12M}|
$$

## Landasan Analitik

Pemisahan arus pengelolaan cadangan devisa resmi dari modal swasta yang sensitif terhadap harga sangat penting untuk mengevaluasi pembiayaan defisit eksternal AS (Warnock & Warnock, 2009; Bertaut & Judson, 2022). Penjualan resmi untuk intervensi valuta asing atau diversifikasi cadangan dapat dikompensasi arus masuk swasta pada masa tenang, namun arus keluar resmi dan swasta yang terjadi serentak mengekspos Dolar AS dan kurva Treasury jangka panjang pada repricing tajam.

## Dampak Pasar

Pengurangan berkelanjutan kepemilikan Treasury oleh institusi resmi asing yang dibarengi perlambatan arus masuk swasta melebarkan term premium AS, melemahkan topangan struktural DXY, dan memperkuat rotasi cadangan kedaulatan ke emas.

## Referensi

- US Department of the Treasury, Treasury International Capital (TIC) System & Major Foreign Holders
- Bertaut & Judson (2022), Estimating US Cross-Border Securities Flows: Ten Years of the TIC SLT, Federal Reserve FEDS Notes
- Warnock & Warnock (2009), International Capital Flows and US Interest Rates, Journal of International Money and Finance 28(6)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Diagnostik Struktural (BSADF & BIS-105)](/id/quant/diagnostics-2025/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_global)
