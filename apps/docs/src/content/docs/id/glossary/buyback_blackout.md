---
title: "Persentase Bobot Buyback Blackout Korporasi (Rule 10b-18)"
description: "Persentase bobot kapitalisasi konstituen SPY (S&P 500) dan QQQ (Nasdaq-100) yang sedang berada di dalam jendela larangan pembelian kembali saham sukarela menjelang rilis laporan keuangan kuartalan, diaproksimasi secara standar sebagai rentang [tanggal_rilis − 30 hari, tanggal_rilis + 2 hari]."
sidebar:
  label: "buyback_blackout"
---

- **Kode Istilah**: `buyback_blackout`
- **Domain**: `finra`
- **Tahap Lapis**: `local`

## Definisi

Persentase bobot kapitalisasi konstituen SPY (S&P 500) dan QQQ (Nasdaq-100) yang sedang berada di dalam jendela larangan pembelian kembali saham sukarela menjelang rilis laporan keuangan kuartalan, diaproksimasi secara standar sebagai rentang [tanggal_rilis − 30 hari, tanggal_rilis + 2 hari].

## Formula & Spesifikasi

$$
BlackoutPct_t = \Sigma _{i: t \in  [E_i - 30d, E_i + 2d]} w_i \quad \cdot \quad PeakBlackout \iff  BlackoutPct_t \ge  50\%
$$

## Landasan Analitik

Pembelian kembali saham korporasi (corporate buybacks) merupakan salah satu sumber permintaan pasif terbesar dan paling tidak sensitif terhadap volatilitas di pasar ekuitas AS (Busch & Obernberger, 2017). Menjelang musim laporan keuangan, mayoritas emiten menghentikan eksekusi buyback diskresioner di luar rencana Rule 10b5-1 untuk menghindari risiko informasi orang dalam di bawah kerangka SEC Rule 10b-18.

## Dampak Pasar

Saat bobot blackout menembus ≥ 50% (PEAK_BLACKOUT), kedalaman bid korporasi menipis sehingga ekuitas AS (ES1/NQ1) lebih rentan terhadap air-pocket drawdown ketika kejutan makro atau kenaikan volatilitas VIX terjadi.

## Referensi

- SEC Rule 10b-18 Safe Harbor & Rule 10b5-1 Repurchase Governance
- Busch & Obernberger (2017), Actual Share Repurchases, Price Efficiency, and the Information Content of Stock Prices, Review of Financial Studies 30(1)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`finra_short`](/id/glossary/finra_short/) · [`sector_rotation_pe`](/id/glossary/sector_rotation_pe/) · [`ndx100_breadth`](/id/glossary/ndx100_breadth/) · [`constituent_dix`](/id/glossary/constituent_dix/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_equity)
