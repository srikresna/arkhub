---
title: "Fed SOMA Agency MBS, Outright Ops & 7D Net Issuance"
description: "Memecah sisi non-Treasury neraca The Fed (Agency MBS, CMBS, Agency Debt), transaksi operasi terbuka harian NY Fed Desk, serta penerbitan bersih obligasi marketable Departemen Keuangan AS 7 hari terakhir."
sidebar:
  label: "soma_agency_ops"
---

- **Kode Istilah**: `soma_agency_ops`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Memecah sisi non-Treasury neraca The Fed (Agency MBS, CMBS, Agency Debt), transaksi operasi terbuka harian NY Fed Desk, serta penerbitan bersih obligasi marketable Departemen Keuangan AS 7 hari terakhir.

## Formula & Spesifikasi

$$
Net\_Issuance\_7D = \Sigma  Marketable\_Issues\_7D - \Sigma  Marketable\_Redemptions\_7D (\$B)
$$

## Landasan Analitik

Pengetatan kuantitatif (QT) tidak hanya berasal dari jatuh tempo US Treasury, tetapi juga pelunasan pokok Agency MBS setiap bulan. Di saat bersamaan, penerbitan bersih obligasi marketable Departemen Keuangan menyerap cadangan kas pasar swasta menuju TGA dan membebani neraca Primary Dealer (Vissing-Jorgensen, 2025).

## Dampak Pasar

Lonjakan penerbitan bersih Treasury disertai penurunan saldo MBS/SOMA menyedot likuiditas pasar dan berpotensi menekan harga obligasi serta aset berisiko.

## Referensi

- NY Fed System Open Market Account (SOMA) & Outright Operations Reports
- US Treasury Daily Treasury Statement (DTS)
- Vissing-Jorgensen (2025, FRBSF)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_fiscal)
