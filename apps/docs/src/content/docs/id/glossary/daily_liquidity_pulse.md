---
title: "Lapis 1B: Daily Liquidity Plumbing & Conditional Cash-Drain"
description: "Termometer harga pendanaan jangka pendek harian (SOFR−IORB beserta Δ1d/Δ5d, dispersi SOFR P99−P1, TGCR−BGCR, fasilitas SRF The Fed, repo bilateral OFR DVP, kegagalan settlement dealer PDFTR-USTET, MOVE, dan EUR/USD xccy basis) dengan status ABUNDANT / WATCH / TIGHTENING / ACUTE_SCARCITY, ditambah kalender settlement lelang US Treasury 5 hari kerja yang hanya menyalakan peringatan cash-drain secara kondisional."
sidebar:
  label: "daily_liquidity_pulse"
---

- **Kode Istilah**: `daily_liquidity_pulse`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Termometer harga pendanaan jangka pendek harian (SOFR−IORB beserta Δ1d/Δ5d, dispersi SOFR P99−P1, TGCR−BGCR, fasilitas SRF The Fed, repo bilateral OFR DVP, kegagalan settlement dealer PDFTR-USTET, MOVE, dan EUR/USD xccy basis) dengan status ABUNDANT / WATCH / TIGHTENING / ACUTE_SCARCITY, ditambah kalender settlement lelang US Treasury 5 hari kerja yang hanya menyalakan peringatan cash-drain secara kondisional.

## Formula & Spesifikasi

$$
Cash\_Drain\_Flag = (ON\_RRP < \$150B) \land  Funding\_Tight \land  (Settle\_5BD \ge  \$50B \lor  Net\_Issuance\_5D \ge  \$25B)
$$

## Landasan Analitik

Dalam sistem cadangan melimpah The Fed (Lopez-Salido & Vissing-Jorgensen, 2023), lelang obligasi negara baru tidak serta-merta menguras cadangan bank selama saldo ON RRP masih tebal untuk menyerapnya. Karena itu, kalender settlement 5 hari kerja hanya ditandai sebagai cash-drain aktif ketika penyangga ON RRP rendah dan harga repo (SOFR−IORB / OFR DVP / SRF) sudah menunjukkan ketegangan nyata.

## Dampak Pasar

Status TIGHTENING atau ACUTE_SCARCITY dengan cash-drain aktif memperketat likuiditas dolar global, meningkatkan risiko koreksi mendadak pada kripto dan indeks saham, serta menguatkan permintaan kas USD.

## Referensi

- Lopez-Salido & Vissing-Jorgensen (2023), 'Reserve Demand, Interest Rate Control, and Quantitative Tightening'
- NY Fed Primary Dealer Statistics (PDFTR-USTET) & Reference Rates
- US Treasury Fiscal Data Auctions & Daily Treasury Statement

## Model & Istilah Terkait

- **Spesifikasi Model**: [Lapis 1B & 2B: Daily Pulse & Shapley R²](/id/models/daily-pulse-shapley/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_plumbing)
