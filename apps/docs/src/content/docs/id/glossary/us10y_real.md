---
title: "US 10Y Real Yield — TIPS (FRED:DFII10)"
description: "Imbal hasil riil obligasi pemerintah AS yang dilindungi inflasi (Treasury Inflation-Protected Securities / TIPS) tenor 10 tahun, mengukur imbal hasil bebas risiko bersih di atas inflasi CPI."
sidebar:
  label: "us10y_real"
---

- **Kunci Glosarium**: `us10y_real`
- **Domain**: `macro`
- **Tahap Lapis**: `raw`

## Definisi

Imbal hasil riil obligasi pemerintah AS yang dilindungi inflasi (Treasury Inflation-Protected Securities / TIPS) tenor 10 tahun, mengukur imbal hasil bebas risiko bersih di atas inflasi CPI.

## Formula & Spesifikasi

```text
DFII10 ≈ DGS10 − T10YIE · Pilar B: 40% −z(Δ60d DFII10) + 30% −z(DFII10) + 30% −z(Δ60d ACMTP10)
```

## Landasan Analitik

Berbeda dari yield nominal, DFII10 mengukur biaya peluang riil memegang aset tanpa arus kas seperti Emas (XAUUSD), Perak (XAGUSD), dan Bitcoin, sekaligus tingkat diskonto riil untuk saham durasi panjang (Nasdaq). Riset Erb & Harvey (2013) dan Ilmanen et al. (2014, AQR) menunjukkan perubahan real yield adalah faktor makro tunggal dengan daya jelas tertinggi terhadap pergerakan emas dan durasi. Tenor 5Y TIPS (DFII5) dan model real rate Cleveland Fed (1Y/10Y) juga tersedia penuh di panel Kurva.

## Dampak Pasar

Arah terbalik (sign −1): lonjakan DFII10 adalah tekanan terbesar bagi XAUUSD, XAGUSD, NQ1, dan BTC; penurunan DFII10 menjadi katalis reli terkuat logam mulia dan aset growth.

## Referensi

- Erb & Harvey (2013, Financial Analysts Journal — The Golden Dilemma)
- Ilmanen, Maloney & Ross (2014, AQR / JPM 40(3))

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
