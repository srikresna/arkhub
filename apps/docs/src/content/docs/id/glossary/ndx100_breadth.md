---
title: "Breadth Ekuitas Diperluas (S&P 500 vs Nasdaq-100 · >50/200 DMA · 52W H/L)"
description: "Membandingkan partisipasi internal S&P 500 terhadap Nasdaq-100 secara langsung: persentase konstituen di atas rata-rata bergerak 50-hari dan 200-hari, rasio tertinggi/terendah 52 pekan (52W Highs/Lows), porsi kapitalisasi Top-10, serta agregat bursa AS (NYSE + Nasdaq)."
sidebar:
  label: "ndx100_breadth"
---

- **Kode Istilah**: `ndx100_breadth`
- **Domain**: `finra`
- **Tahap Lapis**: `local`

## Definisi

Membandingkan partisipasi internal S&P 500 terhadap Nasdaq-100 secara langsung: persentase konstituen di atas rata-rata bergerak 50-hari dan 200-hari, rasio tertinggi/terendah 52 pekan (52W Highs/Lows), porsi kapitalisasi Top-10, serta agregat bursa AS (NYSE + Nasdaq).

## Formula & Spesifikasi

$$
Spread\_SPX\_NDX = \%Above200DMA(SP500) - \%Above200DMA(NDX100) \quad \cdot \quad Net\_HL = New\_52W\_Highs - New\_52W\_Lows
$$

## Landasan Analitik

Partisipasi breadth multi-horizon (>50 DMA untuk momentum taktis, >200 DMA untuk rezim struktural, dan 52W High/Low untuk ekspansi atau distribusi tren) membedakan reli pasar yang sehat dari reli sempit yang hanya ditopang beberapa saham teknologi berkapitalisasi super besar.

## Dampak Pasar

Persentase >200 DMA di atas 60% dan 52W Highs dominan mendukung kelanjutan tren ES1/NQ1; divergensi negatif antara NDX100 dan breadth S&P 500 menandakan rotasi sektor atau risiko koreksi jangka pendek.

## Referensi

- Zweig (1986) Winning on Wall Street: Market Breadth & Participation Indicators
- Nasdaq-100 & S&P 500 Constituent Market Breadth Analytics

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`finra_short`](/id/glossary/finra_short/) · [`sector_rotation_pe`](/id/glossary/sector_rotation_pe/) · [`constituent_dix`](/id/glossary/constituent_dix/) · [`buyback_blackout`](/id/glossary/buyback_blackout/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_equity)
