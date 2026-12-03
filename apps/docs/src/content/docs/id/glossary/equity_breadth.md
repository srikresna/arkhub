---
title: "Equity Breadth Konstituen S&P 500 (A/D & EW vs CW)"
description: "Mengukur seberapa luas saham anggota S&P 500 ikut naik atau turun dalam satu sesi, serta membandingkan return Equal-Weight (bobot rata 500 saham) melawan Cap-Weight (didominasi mega-cap)."
sidebar:
  label: "equity_breadth"
---

- **Kunci Glosarium**: `equity_breadth`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Mengukur seberapa luas saham anggota S&P 500 ikut naik atau turun dalam satu sesi, serta membandingkan return Equal-Weight (bobot rata 500 saham) melawan Cap-Weight (didominasi mega-cap).

## Formula & Spesifikasi

```text
%Adv = Advances / (Advances + Declines + Unchanged) · Spread_EW_CW = (Return_EW − Return_CW) × 10,000 bp
```

## Landasan Analitik

Indeks berbobot kapitalisasi (S&P 500 / Nasdaq) bisa tetap terlihat naik walau mayoritas konstituen melemah karena bobot Top-10 mega-cap sangat besar. Divergensi negatif antara indeks Cap-Weight yang naik dan Breadth (%Adv & EW−CW) yang menyusut secara historis mendahului fase koreksi atau rotasi tajam karena likuiditas pasar menjadi rapuh.

## Dampak Pasar

Broad Rally (%Adv ≥ 65% & EW ≥ CW) mengonfirmasi tren naik sehat pada ES1/NQ1/YM1; Narrow Leadership (CW naik tapi EW tertinggal >25bp) memperingatkan risiko pullback mendadak.

## Referensi

- Zweig (1986) Market Breadth Thrust
- S&P Dow Jones Indices Concentration & Equal-Weight Research

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
