---
title: "COT — Managed Money (Spekulan Komoditas)"
description: "Pengelola dana spekulatif & CTA pada kontrak komoditas CFTC Disaggregated COT (emas, perak, minyak, tembaga)."
sidebar:
  label: "cot_managed_money"
---

- **Kunci Glosarium**: `cot_managed_money`
- **Domain**: `cot`
- **Tahap Lapis**: `raw`

## Definisi

Pengelola dana spekulatif & CTA pada kontrak komoditas CFTC Disaggregated COT (emas, perak, minyak, tembaga).

## Formula & Spesifikasi

```text
Net % OI = (MM_Long − MM_Short) / OI · Crowded at |z_156w| > 2.0
```

## Landasan Analitik

Dalam laporan Disaggregated COT, kategori Managed Money merepresentasikan modal trend-following spekulatif. Z-score terhadap riwayat 3 tahun mengukur apakah spekulan masih memiliki ruang akumulasi atau sudah jenuh (crowded).

## Dampak Pasar

Net long ekstrem di Managed Money memperingatkan potensi pullback tajam meski fundamental makro masih bullish.

## Referensi

- CFTC Disaggregated Commitments of Traders Explanatory Notes
- Kang, Rouwenhorst & Tang (2020, Journal of Finance)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
