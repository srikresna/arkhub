---
title: "Regime Score (−2 s.d. +2)"
description: "Kompas komposit 6 pilar makro AS yang menstandarkan kebijakan moneter, real yield, inflasi persisten, pertumbuhan riil, likuiditas bersih, dan stres kredit ke satu skala −2 s.d. +2."
sidebar:
  label: "regime_score"
---

- **Kunci Glosarium**: `regime_score`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Kompas komposit 6 pilar makro AS yang menstandarkan kebijakan moneter, real yield, inflasi persisten, pertumbuhan riil, likuiditas bersih, dan stres kredit ke satu skala −2 s.d. +2.

## Formula & Spesifikasi

```text
clip(Σ(W_k · z_k) / ΣW_k, −2, +2) · W = {A:20%, B:20%, C:15%, D:15%, E:15%, F:15%} · clip(z_i, ±3σ)
```

## Landasan Analitik

Setiap pilar adalah rata-rata tertimbang beberapa faktor ortogonal dengan winsorization ±3σ agar satu outlier tidak membajak skor. Konvensi tanda diseragamkan: +z = akomodatif/ekspansif (Risk-On), −z = restriktif/stres (Risk-Off). Bobot lebih tinggi pada Pilar A & B (40% total) mengikuti temuan empiris AQR & Fed FCI-G bahwa biaya uang & kurva mendahului siklus pertumbuhan dan kredit.

## Dampak Pasar

Skor > +0.5 mendukung eksposur aset risiko (indeks, kripto, komoditas siklikal); skor < −0.5 menuntut pengurangan ukuran posisi, disiplin proteksi, dan prioritas aset defensif.

## Referensi

- Ilmanen, Maloney & Ross (2014, AQR / JPM)
- Ajello et al. (2023, Federal Reserve FCI-G)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
