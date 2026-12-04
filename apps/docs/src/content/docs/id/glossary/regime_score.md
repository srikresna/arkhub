---
title: "Regime Score (−2 s.d. +2)"
description: "Kompas komposit 6 pilar makro AS yang menstandarkan kebijakan moneter, real yield, inflasi persisten, pertumbuhan riil, likuiditas bersih, dan stres kredit ke satu skala −2 s.d. +2."
sidebar:
  label: "regime_score"
---

- **Kode Istilah**: `regime_score`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Kompas komposit 6 pilar makro AS yang menstandarkan kebijakan moneter, real yield, inflasi persisten, pertumbuhan riil, likuiditas bersih, dan stres kredit ke satu skala −2 s.d. +2.

## Formula & Spesifikasi

$$
clip(\Sigma (W_k \quad \cdot \quad z_k) / \Sigma W_k, -2, +2) \quad \cdot \quad W = {A:20\%, B:20\%, C:15\%, D:15\%, E:15\%, F:15\%} \quad \cdot \quad clip(z_i, ±3\sigma )
$$

## Landasan Analitik

Setiap pilar adalah rata-rata tertimbang beberapa faktor ortogonal dengan winsorization ±3σ agar satu outlier tidak membajak skor. Konvensi tanda diseragamkan: +z = akomodatif/ekspansif (Risk-On), −z = restriktif/stres (Risk-Off). Bobot lebih tinggi pada Pilar A & B (40% total) mengikuti temuan empiris AQR & Fed FCI-G bahwa biaya uang & kurva mendahului siklus pertumbuhan dan kredit.

## Dampak Pasar

Skor ≥ +0,30 masuk zona RISK-ON (mendukung eksposur aset risiko siklikal); skor antara −0,30 hingga +0,30 menandakan zona NEUTRAL / TRANSITION; skor ≤ −0,30 masuk zona RISK-OFF (menuntut pengurangan ukuran posisi, disiplin proteksi, dan prioritas aset defensif).

## Referensi

- Ilmanen, Maloney & Ross (2014, AQR / JPM)
- Ajello et al. (2023, Federal Reserve FCI-G)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/) · [`pillar_c`](/id/glossary/pillar_c/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
