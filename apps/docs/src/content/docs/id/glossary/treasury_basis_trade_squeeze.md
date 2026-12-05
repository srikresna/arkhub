---
title: "Tekanan Treasury Cash-Futures Basis Trade Squeeze"
description: "Indikator kerentanan struktural yang memantau risiko unwind paksa strategi arbitrage cash-futures US Treasury oleh hedge fund (posisi short futures CFTC Leveraged Funds sangat padat pada ZT/ZF/ZN/ZB/UB melawan posisi long obligasi kas yang dibiayai lewat repo DVP FICC), yang terpicu oleh lonjakan spread pendanaan DVP − SOFR, kenaikan volatilitas obligasi MOVE, dan kejenuhan neraca Primary Dealer."
sidebar:
  label: "treasury_basis_trade_squeeze"
---

- **Kode Istilah**: `treasury_basis_trade_squeeze`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Indikator kerentanan struktural yang memantau risiko unwind paksa strategi arbitrage cash-futures US Treasury oleh hedge fund (posisi short futures CFTC Leveraged Funds sangat padat pada ZT/ZF/ZN/ZB/UB melawan posisi long obligasi kas yang dibiayai lewat repo DVP FICC), yang terpicu oleh lonjakan spread pendanaan DVP − SOFR, kenaikan volatilitas obligasi MOVE, dan kejenuhan neraca Primary Dealer.

## Formula & Spesifikasi

$$
SqueezeRisk = f( z_{COT,LevShort}(ZT..UB), DVP - SOFR, MOVE, NetUST_{Dealer} ) \quad \cdot \quad Flag_{QE} \in  {0, 1}
$$

## Landasan Analitik

Hedge fund relatif-nilai menyerap permintaan durasi futures dari manajer aset dengan menjual kontrak futures Treasury dan membeli obligasi kas berdaya ungkit tinggi melalui repo bilateral tersentralisasi (Barth, Kahn & Mann, 2023). Ketika biaya repo DVP melonjak di luar pola window-dressing akhir kuartal atau volatilitas MOVE memicu kenaikan margin CME, pelepasan paksa posisi basis memicu lonjakan yield tenor panjang secara tiba-tiba.

## Dampak Pasar

Aktivasi sinyal basis trade squeeze bertepatan dengan lonjakan yield 10Y/30Y yang merusak fungsi lindung nilai obligasi (TLT turun bersama ekuitas ES1), melebarkan spread kredit, dan meningkatkan volatilitas lintas kelas aset termasuk emas dan kripto.

## Referensi

- Barth, Kahn & Mann (2023), Recent Developments in Hedge Funds' Treasury Futures and Repo Positions, Federal Reserve FEDS Notes
- Office of Financial Research (OFR), Cleared Bilateral DVP Repo & Sponsored Repo Telemetry
- CFTC Traders in Financial Futures (TFF), Leveraged Funds Treasury Contracts

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja Plumbing Treasury & Volatilitas](/id/desks/treasury-plumbing/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_plumbing)
