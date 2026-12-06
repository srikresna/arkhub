---
title: "Inventaris Energi Mingguan EIA AS, Pita Musiman 5Y & Cushing OK"
description: "Data inventaris fisik mingguan resmi dari US Energy Information Administration (EIA API v2) mencakup minyak mentah komersial (WCESTUS1), hub serah fisik WTI Cushing Oklahoma (W_EPC0_SAX_YCUOK_MBBL), Cadangan Minyak Strategis SPR (WCSSTUS1), bensin (WGTSTUS1), distilat (WDISTUS1), dan gas alam (NW2_EPG0_SWO_R48_BCF) beserta perubahan mingguan (WoW), Z-score musiman 5 tahun, dan persentil musiman 5 tahun."
sidebar:
  label: "eia_weekly_inventory"
---

- **Kode Istilah**: `eia_weekly_inventory`
- **Domain**: `commodities`
- **Tahap Lapis**: `local`

## Definisi

Data inventaris fisik mingguan resmi dari US Energy Information Administration (EIA API v2) mencakup minyak mentah komersial (WCESTUS1), hub serah fisik WTI Cushing Oklahoma (W_EPC0_SAX_YCUOK_MBBL), Cadangan Minyak Strategis SPR (WCSSTUS1), bensin (WGTSTUS1), distilat (WDISTUS1), dan gas alam (NW2_EPG0_SWO_R48_BCF) beserta perubahan mingguan (WoW), Z-score musiman 5 tahun, dan persentil musiman 5 tahun.

## Formula & Spesifikasi

$$
z_{5Y}(w) = (Stock_t - \mu _{5Y,w}) / \sigma _{5Y,w} \quad \cdot \quad Pctile_{5Y}(w) \in  [0, 100] \quad \cdot \quad Draw (WoW < 0) ⇒ Tightness
$$

## Landasan Analitik

Berdasarkan teori penyimpanan komoditas (Working, 1949; Gorton, Hayashi & Rouwenhorst, 2013), stok fisik pada titik serah WTI di Cushing dan inventaris komersial AS langsung menentukan convenience yield dan struktur backwardation/contango kurva berjangka energi. Membandingkan stok terhadap minggu kalender yang sama selama 5 tahun terakhir menghilangkan distorsi musiman (turnaround kilang dan musim berkendara) sehingga kejutan pasokan sejati terisolasi.

## Dampak Pasar

Penarikan stok besar (WoW negatif), level Cushing mendekati batas operasional tanki (≤ 22M bbl), atau z musiman 5Y ≤ −2,0σ menopang backwardation dan reli WTI (CL1)/Brent (BZ1); penumpukan stok persisten menekan harga energi.

## Referensi

- US Energy Information Administration (EIA API v2), Weekly Petroleum Status Report & Weekly Natural Gas Storage Report
- Gorton, Hayashi & Rouwenhorst (2013), The Fundamentals of Commodity Futures Returns, Review of Finance 17(1)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)
