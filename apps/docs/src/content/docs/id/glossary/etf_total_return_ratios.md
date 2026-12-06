---
title: "Rasio Total-Return Lintas Aset (7 Pasangan ETF Institusional)"
description: "Tujuh rasio kekuatan relatif berbasis harga adjusted total-return (mencakup dividen dan distribusi kupon) untuk mengukur selera risiko kredit, rotasi siklikal, partisipasi breadth, kepemimpinan semikonduktor, kesehatan bank regional, dan leverage penambang emas."
sidebar:
  label: "etf_total_return_ratios"
---

- **Kode Istilah**: `etf_total_return_ratios`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Tujuh rasio kekuatan relatif berbasis harga adjusted total-return (mencakup dividen dan distribusi kupon) untuk mengukur selera risiko kredit, rotasi siklikal, partisipasi breadth, kepemimpinan semikonduktor, kesehatan bank regional, dan leverage penambang emas.

## Formula & Spesifikasi

$$
R_t = AdjClose(Num)_t / AdjClose(Den)_t \quad \cdot \quad z\_252d = (R_t - \mu_{252d}) / \sigma_{252d} \quad \cdot \quad Pct\_252d = rank(R_t, 252d)
$$

## Landasan Analitik

Menggunakan harga penutupan biasa pada ETF obligasi (HYG, IEF, LQD, TLT) menimbulkan bias turun semu akibat pembayaran kupon bulanan; memakai adjusted total return menghilangkan distorsi distribusi tersebut. Ketujuh pasangan (HYG/IEF kredit HY vs Treasury, LQD/TLT kredit IG vs durasi panjang, XLY/XLP konsumsi siklikal vs defensif, RSP/SPY breadth equal-weight vs cap-weight, SMH/SPY siklikal semikonduktor, KRE/XLF stres bank regional, dan GDX/GLD leverage operasional penambang emas) distandarkan dengan z-score 60H/252H dan persentil 252H untuk mengklasifikasikan rezim RISK_ON, NEUTRAL, atau RISK_OFF.

## Dampak Pasar

Penguatan serentak rasio kredit (HYG/IEF, LQD/TLT), siklikal (XLY/XLP, SMH/SPY), dan breadth (RSP/SPY, KRE/XLF) mengonfirmasi ekspansi RISK_ON lintas aset; pelemahan serentak menandai rotasi defensif RISK_OFF dan pengetatan kondisi kredit.

## Referensi

- Ilmanen (2011, Expected Returns: Cross-Asset Risk Premia & Relative Value)
- Fama & French (1993, Journal of Financial Economics: Common Risk Factors in Stock and Bond Returns)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=risk_credit)
