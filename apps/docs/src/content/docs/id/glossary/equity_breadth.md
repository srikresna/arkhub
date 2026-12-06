---
title: "Equity Breadth Konstituen S&P 500 (A/D & EW vs CW)"
description: "Mengukur seberapa luas saham anggota S&P 500 ikut naik atau turun dalam satu sesi, serta membandingkan return Equal-Weight (bobot rata 500 saham) melawan Cap-Weight (didominasi mega-cap)."
sidebar:
  label: "equity_breadth"
---

- **Kode Istilah**: `equity_breadth`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Mengukur seberapa luas saham anggota S&P 500 ikut naik atau turun dalam satu sesi, serta membandingkan return Equal-Weight (bobot rata 500 saham) melawan Cap-Weight (didominasi mega-cap).

## Formula & Spesifikasi

$$
\%Adv = Advances / (Advances + Declines + Unchanged) \quad \cdot \quad Spread\_EW\_CW = (Return\_EW - Return\_CW) \times  10,000 bp
$$

## Landasan Analitik

Indeks berbobot kapitalisasi (S&P 500 / Nasdaq) bisa tetap terlihat naik walau mayoritas konstituen melemah karena bobot Top-10 mega-cap sangat besar. Divergensi negatif antara indeks Cap-Weight yang naik dan Breadth (%Adv & EW−CW) yang menyusut secara historis mendahului fase koreksi atau rotasi tajam karena likuiditas pasar menjadi rapuh.

## Dampak Pasar

Broad Rally (%Adv ≥ 65% & EW ≥ CW) mengonfirmasi tren naik sehat pada ES1/NQ1/YM1; Narrow Leadership (CW naik tapi EW tertinggal >25bp) memperingatkan risiko pullback mendadak.

## Referensi

- Zweig (1986) Market Breadth Thrust
- S&P Dow Jones Indices Concentration & Equal-Weight Research

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
