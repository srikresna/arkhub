---
title: "COT: Managed Money (Spekulan Komoditas)"
description: "Pengelola dana spekulatif & CTA pada kontrak komoditas CFTC Disaggregated COT (emas, perak, minyak, tembaga)."
sidebar:
  label: "cot_managed_money"
---

- **Kode Istilah**: `cot_managed_money`
- **Domain**: `cot`
- **Tahap Lapis**: `raw`

## Definisi

Pengelola dana spekulatif & CTA pada kontrak komoditas CFTC Disaggregated COT (emas, perak, minyak, tembaga).

## Formula & Spesifikasi

$$
Net \% OI = (MM\_Long - MM\_Short) / OI \quad \cdot \quad Crowded at |z\_156w| > 2.0
$$

## Landasan Analitik

Dalam laporan Disaggregated COT, kategori Managed Money merepresentasikan modal trend-following spekulatif. Z-score terhadap riwayat 3 tahun mengukur apakah spekulan masih memiliki ruang akumulasi atau sudah jenuh (crowded).

## Dampak Pasar

Net long ekstrem di Managed Money memperingatkan potensi pullback tajam meski fundamental makro masih bullish.

## Referensi

- CFTC Disaggregated Commitments of Traders Explanatory Notes
- Kang, Rouwenhorst & Tang (2020, Journal of Finance)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`cot_asset_manager`](/id/glossary/cot_asset_manager/) · [`cot_leveraged_funds`](/id/glossary/cot_leveraged_funds/) · [`cot_producer_commercial`](/id/glossary/cot_producer_commercial/) · [`cot_swap_dealer`](/id/glossary/cot_swap_dealer/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cot)
