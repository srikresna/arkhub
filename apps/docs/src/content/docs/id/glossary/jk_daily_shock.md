---
title: "Klasifikasi Shock Harian Jarociński–Karadi (60D)"
description: "Klasifikasi sumber kejutan pasar harian ke dalam 6 rezim (MONETARY_HAWKISH, DOVISH_EASING, GROWTH_UP, INFLATION_SUPPLY, RISK_OFF_FLIGHT, QUIET) berdasarkan arah bersama yield 2Y (DGS2), inflasi breakeven 10Y (T10YIE), yield riil 10Y (DFII10), dan indeks saham S&P 500 (ES1) yang distandardisasi pada jendela cepat 60 hari."
sidebar:
  label: "jk_daily_shock"
---

- **Kunci Glosarium**: `jk_daily_shock`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Klasifikasi sumber kejutan pasar harian ke dalam 6 rezim (MONETARY_HAWKISH, DOVISH_EASING, GROWTH_UP, INFLATION_SUPPLY, RISK_OFF_FLIGHT, QUIET) berdasarkan arah bersama yield 2Y (DGS2), inflasi breakeven 10Y (T10YIE), yield riil 10Y (DFII10), dan indeks saham S&P 500 (ES1) yang distandardisasi pada jendela cepat 60 hari.

## Formula & Spesifikasi

```text
z_x = (Δx_t − μ_{60d}) / σ_{60d} · DGS2↑ + ES1↓ → MONETARY_HAWKISH (atau INFLATION_SUPPLY bila T10YIE↑ > DFII10↑) · DGS2↑ + ES1↑ → GROWTH_UP
```

## Landasan Analitik

Jarociński & Karadi (2020, AEJ: Macroeconomics) membuktikan bahwa kenaikan yield obligasi tidak selalu bermakna sama: bila yield 2Y naik bersamaan dengan saham turun, sumbernya adalah pengetatan moneter murni atau shock suplai inflasi; bila yield 2Y naik bersamaan dengan saham naik, sumbernya adalah kejutan pertumbuhan ekonomi positif (central bank information shock). Pemisahan tanda ini mencegah kesalahan tafsir terhadap pergerakan suku bunga harian.

## Dampak Pasar

MONETARY_HAWKISH menekan ekuitas, emas, dan kripto serta menguatkan USD; GROWTH_UP menopang ekuitas, tembaga, dan energi; INFLATION_SUPPLY menopang emas dan energi; RISK_OFF_FLIGHT menopang emas dan DXY sambil menekan aset siklikal.

## Referensi

- Jarociński & Karadi (2020), 'Deconstructing Monetary Policy Surprises', AEJ: Macroeconomics 12(2)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
