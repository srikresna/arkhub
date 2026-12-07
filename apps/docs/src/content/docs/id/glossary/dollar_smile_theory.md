---
title: "Dollar Smile Theory & Faktor Risiko Global USD"
description: "Memetakan rezim non-linear Dolar AS berbentuk huruf U pada dua sumbu Z-score 252 hari PIT: Keunggulan Pertumbuhan dan Suku Bunga AS (X) melawan Stres Global dan Kelangkaan Pendanaan USD (Y), ke zona Sayap Kiri Safe Haven, Lembah Pemulihan Global, dan Sayap Kanan Keunggulan AS."
sidebar:
  label: "dollar_smile_theory"
---

- **Kode Istilah**: `dollar_smile_theory`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Memetakan rezim non-linear Dolar AS berbentuk huruf U pada dua sumbu Z-score rolling 252 hari point-in-time: Keunggulan Pertumbuhan dan Suku Bunga AS (`X`) melawan Stres Risk-Off Global dan Kelangkaan Pendanaan USD Lepas Pantai (`Y`), mengklasifikasikan kondisi live ke `LEFT_WING_SAFE_HAVEN`, `TROUGH_GLOBAL_RECOVERY`, atau `RIGHT_WING_US_EXCEPTIONALISM` (`DISPLAY_ONLY`).

## Formula & Spesifikasi

$$
\begin{aligned}
X_t &= \text{mean}\!\left(z_{252d}(\text{US-G7 2Y}),\; z_{252d}(\text{ESI Spread}),\; z_{252d}(\text{Policy Diff}),\; z_{252d}(\text{CLI Diff})\right) \\
Y_t &= \text{mean}\!\left(z_{252d}(\text{OFR FSI}),\; z_{252d}(\text{VIX/MOVE}),\; z_{252d}(\text{HY OAS}),\; z_{252d}(-\text{XCCY}_{3M})\right)
\end{aligned}
$$

## Landasan Analitik

Stephen Jen (2001, 2005) menunjukkan bahwa Dolar AS menguat pada dua kondisi makro berlawanan: krisis global akut (`Y >= +0,75`, Sayap Kiri) dan keunggulan pertumbuhan serta selisih suku bunga AS (`Y < +0,75` dan `X > +0,35`, Sayap Kanan), sambil melemah pada fase pemulihan global serempak (`Lembah / Trough`). Riset BIS oleh Avdjiev, Du, Koch & Shin (2016/2019, BIS WP 592) dan Avdjiev, Bruno, Koch & Shin (2019, BIS WP 695) mengaitkan penguatan Broad USD (`DTWEXBGS`) langsung dengan batasan leverage bank global, pelebaran basis negatif CIP lintas mata uang, dan kontraksi pengambilan risiko global.

## Dampak Pasar

Stres Sayap Kiri (`Y >= +0,75`) mendorong penguatan USD dan mata uang pendanaan (`JPY`, `CHF`) bersamaan dengan koreksi ekuitas dan kripto; pemulihan Lembah (`Y < +0,75`, `X <= +0,35`) melemahkan USD dan mendukung logam mulia, kripto, serta FX G8/EM pro-siklikal; keunggulan Sayap Kanan (`X > +0,35`) menopang USD dan ekuitas kapitalisasi besar AS sambil menekan mata uang berimbal hasil rendah dan emas.

## Referensi

- Jen, S. (2001, 2005), The Dollar Smile Theory, Morgan Stanley Global Currency Research
- Avdjiev, S., Du, W., Koch, C. & Shin, H. S. (2016; 2019), The Dollar, Bank Leverage and Deviations from Covered Interest Parity, BIS Working Papers No. 592
- Avdjiev, S., Bruno, V., Koch, C. & Shin, H. S. (2019), The Dollar Exchange Rate as a Global Risk Factor: Evidence from Investment, BIS Working Papers No. 695

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kerangka Makro (I-106): Rotasi Sektor, Divergensi Fiskal G8 & Dollar Smile](/id/models/macro-frameworks-i106/)
- **Istilah Glosarium Terkait**: [`xccy_basis`](/id/glossary/xccy_basis/) · [`ofr_stfm_fsi`](/id/glossary/ofr_stfm_fsi/) · [`lustig_verdelhan_dol_carry`](/id/glossary/lustig_verdelhan_dol_carry/) · [`relative_esi_spread`](/id/glossary/relative_esi_spread/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_rates)
