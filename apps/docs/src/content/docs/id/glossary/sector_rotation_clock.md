---
title: "Rotasi Sektor & Investment Clock (11 Sektor GICS)"
description: "Memetakan seluruh 11 ETF sektor GICS AS (XLB hingga XLRE) terhadap SPY menggunakan koordinat gaya RRG RS-Ratio dan RS-Momentum, Z-score keranjang Siklikal vs Defensif berbobot setara, serta keselarasan Investment Clock 4 Kuadran Dalio."
sidebar:
  label: "sector_rotation_clock"
---

- **Kode Istilah**: `sector_rotation_clock`
- **Domain**: `finra`
- **Tahap Lapis**: `local`

## Definisi

Memetakan seluruh 11 ETF sektor GICS AS (`XLB`, `XLC`, `XLE`, `XLF`, `XLI`, `XLK`, `XLP`, `XLRE`, `XLU`, `XLV`, `XLY`) terhadap `SPY` menggunakan koordinat gaya RRG `RS-Ratio` dan `RS-Momentum`, Z-score keranjang Siklikal vs Defensif berbobot setara, serta keselarasan Investment Clock 4 Kuadran Dalio (`DISPLAY_ONLY`).

## Formula & Spesifikasi

$$
\begin{aligned}
\text{RS-Ratio}_{i,t} &= \operatorname{clip}\!\left(100 + 2 \cdot z_{60d}(P_{i,t}/P_{\text{SPY},t}),\; 90,\; 110\right) \\
\text{RS-Momentum}_{i,t} &= \operatorname{clip}\!\left(100 + 2 \cdot z_{20d}(\Delta_{20d}\text{RS-Ratio}_{i,t}),\; 90,\; 110\right)
\end{aligned}
$$

## Landasan Analitik

Greetham (2004) memetakan kepemimpinan sektor GICS ke empat fase pertumbuhan vs inflasi (`GOLDILOCKS`, `REFLATION`, `STAGFLATION`, `DEFLATION`). Namun studi Stangl, Jacobsen & Visaltanachoti (2009) menunjukkan rotasi sektor siklus bisnis buku teks hanya menghasilkan keunggulan bersih `1,1%` hingga `2,3%` per tahun bahkan dengan asumsi prediksi titik balik sempurna. Menggabungkan peta kuadran dengan kekuatan relatif RRG live dan Z-score Siklikal/Defensif 252 hari menjaga pembacaan tetap berbasis arus pasar nyata.

## Dampak Pasar

Kenaikan `clock_alignment_pct` disertai rezim `CYCLICAL_LEAD` mengonfirmasi ekspansi risk-on pada `ES1`, `NQ1`, dan logam industri; melemahnya `RS-Momentum` pada `XLK`/`XLY` bersama pergeseran ke `DEFENSIVE_LEAD` memberi sinyal rotasi akhir siklus menuju `XLU`, `XLP`, dan `XLV`.

## Referensi

- Greetham, T. (2004), The Investment Clock: Making Money from Macro, Merrill Lynch Global Asset Allocation
- Stangl, J., Jacobsen, B. & Visaltanachoti, N. (2009), Sector Rotation over Business-Cycles, Managerial Finance 35(10)
- S&P Dow Jones Indices, Global Industry Classification Standard (GICS)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kerangka Makro (I-106): Rotasi Sektor, Divergensi Fiskal G8 & Dollar Smile](/id/models/macro-frameworks-i106/)
- **Istilah Glosarium Terkait**: [`sector_rotation_pe`](/id/glossary/sector_rotation_pe/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`ndx100_breadth`](/id/glossary/ndx100_breadth/) · [`regime_score`](/id/glossary/regime_score/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_equity)
