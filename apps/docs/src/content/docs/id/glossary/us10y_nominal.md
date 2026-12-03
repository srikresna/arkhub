---
title: "US 10Y Nominal Treasury Yield (FRED:DGS10)"
description: "Imbal hasil nominal obligasi pemerintah AS jatuh tempo konstan 10 tahun (Constant Maturity Treasury / H.15) yang dipublikasikan US Treasury dan didistribusikan harian via FRED."
sidebar:
  label: "us10y_nominal"
---

- **Kunci Glosarium**: `us10y_nominal`
- **Domain**: `macro`
- **Tahap Lapis**: `raw`

## Definisi

Imbal hasil nominal obligasi pemerintah AS jatuh tempo konstan 10 tahun (Constant Maturity Treasury / H.15) yang dipublikasikan US Treasury dan didistribusikan harian via FRED.

## Formula & Spesifikasi

```text
DGS10 = Expected_Short_Rate_10Y + ACMTP10 ≈ DFII10 + T10YIE
```

## Landasan Analitik

Tenor 10Y menjadi patokan global karena merupakan jangkar penetapan harga KPR 30-tahun AS, obligasi korporasi investment-grade, serta tingkat diskonto arus kas (DCF) indeks S&P 500 dan Nasdaq. Namun 10Y TIDAK pernah dipakai sendirian di sistem ini: Pilar A memakai 2Y (DGS2) dan spread 10Y−3M (T10Y3M), Pilar B memakai 10Y Real Yield (DFII10) dan ACM 10Y Term Premium, sementara spektrum lengkap 1.5M, 3M, 2Y, 7Y, 10Y, 20Y, dan 30Y ditampilkan penuh agar bentuk kurva utuh selalu terbaca.

## Dampak Pasar

Lonjakan cepat DGS10 (> +30 bp dalam beberapa pekan) menekan valuasi ekuitas growth dan mengangkat Dolar AS; penurunan teratur saat pertumbuhan stabil mendukung ekuitas dan emas.

## Referensi

- Federal Reserve Statistical Release H.15 — Selected Interest Rates
- US Department of the Treasury Daily Par Yield Curve Methodology

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
