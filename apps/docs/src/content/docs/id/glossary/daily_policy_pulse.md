---
title: "Lapis 1B: Daily Monetary Policy Pulse"
description: "Panel harian yang memantau perubahan ekspektasi suku bunga FOMC dalam 1 hingga 5 hari kerja melalui perubahan FedWatch (Δ1d/Δ5d), ekspektasi yield 2Y murni bebas term premium (DGS2 − ACMTP02), dan selisih kurva front-end 1Y−3M."
sidebar:
  label: "daily_policy_pulse"
---

- **Kode Istilah**: `daily_policy_pulse`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Panel harian yang memantau perubahan ekspektasi suku bunga FOMC dalam 1 hingga 5 hari kerja melalui perubahan FedWatch (Δ1d/Δ5d), ekspektasi yield 2Y murni bebas term premium (DGS2 − ACMTP02), dan selisih kurva front-end 1Y−3M.

## Formula & Spesifikasi

$$
Pure\_2Y = FRED:DGS2 - NYFED:ACMTP02 \quad \cdot \quad FrontEnd = TREASURY:PAR\_1Y - PAR\_3M \quad \cdot \quad FedWatch \Delta 1d/\Delta 5d (bp)
$$

## Landasan Analitik

Yield 2Y nominal mengandung dua komponen: ekspektasi rata-rata suku bunga kebijakan The Fed dan term premium (kompensasi risiko durasi). Dengan mengurangkan NY Fed ACM 2Y Term Premium (Adrian, Crump & Moench, 2013) dari FRED:DGS2, kita mengisolasi jalur ekspektasi kebijakan murni yang sejalan dengan Engstrom & Sharpe (2019). Kombinasi dengan perubahan 1 hari dan 5 hari FedWatch serta spread 1Y−3M menangkap kejutan repricing moneter harian sebelum pilar bulanan sempat bergerak.

## Dampak Pasar

Repricing naik (hawkish) pada Pure 2Y dan FedWatch Δ1d/Δ5d menopang DXY & USDJPY serta menekan NQ1, ES1, XAUUSD, dan kripto; repricing turun (dovish) berdampak sebaliknya.

## Referensi

- Adrian, Crump & Moench (2013), Journal of Financial Economics 110(1)
- Engstrom & Sharpe (2019), Financial Analysts Journal 75(4)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Lapis 1B & 2B: Daily Pulse & Shapley R²](/id/models/daily-pulse-shapley/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_rates)
