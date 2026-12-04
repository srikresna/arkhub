---
title: "Pipa Pasar Uang AS (Money-Market Funding Spreads)"
description: "Memantau gesekan likuiditas harian di jantung sistem keuangan AS melalui spread antar suku bunga overnight (SOFR−IORB, EFFR−SOFR, OBFR−EFFR, TGCR−BGCR), saldo Commercial Paper (COMPOUT), suku bunga plafon Discount Window (Primary Credit Rate DPCREDIT), dan penggunaan NY Fed Standing Repo Facility (SRF)."
sidebar:
  label: "money_market_plumbing"
---

- **Kode Istilah**: `money_market_plumbing`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Memantau gesekan likuiditas harian di jantung sistem keuangan AS melalui spread antar suku bunga overnight (SOFR−IORB, EFFR−SOFR, OBFR−EFFR, TGCR−BGCR), saldo Commercial Paper (COMPOUT), suku bunga plafon Discount Window (Primary Credit Rate DPCREDIT), dan penggunaan NY Fed Standing Repo Facility (SRF).

## Formula & Spesifikasi

```text
Stress Signal: SOFR − IORB ≥ +10 bp · SOFR near DPCREDIT ceiling (≥ −10 bp) · or SRF Take-Up ≥ $5B
```

## Landasan Analitik

Saat cadangan perbankan bergerak dari zona melimpah (abundant) menuju cukup/langka (ample/scarce), suku bunga repo berjaminan (SOFR) naik melampaui bunga cadangan The Fed (IORB), mendekati suku bunga plafon Discount Window (DPCREDIT), dan penggunaan Standing Repo Facility (SRF) melonjak (pola stres repo September 2019). Pemantauan pipa ini memberi peringatan dini sebelum The Fed memperlambat atau menghentikan QT.

## Dampak Pasar

Pelebaran mendadak SOFR−IORB atau lonjakan penggunaan SRF memicu pengurangan leverage mendadak (de-leveraging) pada ekuitas dan kripto.

## Referensi

- NY Fed Reference Rate Distributions & Repo Market Analytics
- Lopez-Salido & Vissing-Jorgensen (2023, Federal Reserve Board)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_plumbing)
