---
title: "Pilar A: Monetary Policy & Curve Stance (20%)"
description: "Mengukur seberapa restriktif suku bunga riil The Fed dibanding suku bunga natural (r*), tekanan repricing pasar pada yield 2Y, dan kemiringan kurva perbankan 10Y−3M."
sidebar:
  label: "pillar_a"
---

- **Kode Istilah**: `pillar_a`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Mengukur seberapa restriktif suku bunga riil The Fed dibanding suku bunga natural (r*), tekanan repricing pasar pada yield 2Y, dan kemiringan kurva perbankan 10Y−3M.

## Formula & Spesifikasi

$$
0.45\cdot -z((DFF - EXPINF\_1Y) - HLW\_RSTAR, 1260d) + 0.35\cdot -z(\Delta 60d(DGS2), 1260d) + 0.20\cdot z(T10Y3M, 1260d)
$$

## Landasan Analitik

Memakai kurva 10Y−3M saja rawan sinyal Risk-On palsu saat bull-steepening tepat sebelum resesi. Oleh karena itu 45% bobot mengukur jarak suku bunga riil jangka pendek terhadap r* Holston–Laubach–Williams (2023), 35% menangkap shock ekspektasi FOMC via Δ60d yield 2Y sesuai riset Engstrom–Sharpe (2019) bahwa segmen <2 tahun bebas distorsi term premium, dan 20% mempertahankan kurva 10Y−3M Estrella–Mishkin (1998).

## Dampak Pasar

Gap (r − r*) tinggi dan lonjakan cepat DGS2 menekan saham durasi, emas, dan kripto serta menopang USD; pivot dovish pada 2Y dan kurva normal membuka ruang reli aset risiko.

## Referensi

- Holston, Laubach & Williams (2017; 2023, NY Fed Staff Report No. 1063)
- Engstrom & Sharpe (2019, FAJ 75(4); 2022 FEDS Notes)
- Estrella & Mishkin (1998, Review of Economics and Statistics)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_b`](/id/glossary/pillar_b/) · [`pillar_c`](/id/glossary/pillar_c/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
