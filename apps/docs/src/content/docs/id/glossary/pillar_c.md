---
title: "Pilar C: Underlying Inflation Persistence (15%)"
description: "Mengukur deviasi inflasi inti persisten terhadap mandat 2% The Fed menggunakan 3 ukuran institusional (Core PCE, NY Fed MCT, Dallas Trimmed Mean PCE) ditambah overlay konfirmasi CPI Neville–Harvey."
sidebar:
  label: "pillar_c"
---

- **Kode Istilah**: `pillar_c`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Mengukur deviasi inflasi inti persisten terhadap mandat 2% The Fed menggunakan 3 ukuran institusional (Core PCE, NY Fed MCT, Dallas Trimmed Mean PCE) ditambah overlay konfirmasi CPI Neville–Harvey.

## Formula & Spesifikasi

$$
0.40\cdot -z(|CorePCE\_YoY - 2\%|, 60m) + 0.35\cdot -z(|NYFED:MCT - 2\%|, 60m) + 0.25\cdot -z(|DallasTrim - 2\%|, 60m)
$$

## Landasan Analitik

Headline CPI terlalu bising oleh fluktuasi bensin/pangan. FOMC menargetkan Core PCE (40%), sementara NY Fed Multivariate Core Trend (Almuzara et al., 2023, 35%) memakai model faktor dinamis Bayesian untuk memisahkan inflasi persisten dari shock sementara, dan Dallas Fed Trimmed Mean PCE (Dolmas & Koenig, 25%) memangkas ekor ekstrem harga. Tanda absolut |π − 2%| memastikan baik overheating maupun deflasi sama-sama menekan skor stabilitas, sedangkan overlay CPI 3m-ann ≥ 5% menandai rezim shock Neville–Harvey (2021).

## Dampak Pasar

Inflasi persisten yang menjauh ke atas dari 2% memaksa kebijakan hawkish dan menekan ekuitas/obligasi sekaligus (komoditas & trend-following unggul); pendinginan teratur menuju 2% mendukung Goldilocks.

## Referensi

- Almuzara, Audoly & Melcangi (2023, NY Fed Multivariate Core Trend)
- Neville, Draaisma, Funnell, Harvey & Van Hemert (2021, Man AHL / JPM 47(8))
- Dolmas & Koenig (Federal Reserve Bank of Dallas Trimmed Mean PCE)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
