---
title: "Arus Dana ETF (Spot BTC, ETH, GLD, SLV)"
description: "Arus kas bersih harian (creation/redemption unit) pada ETF spot institusional seperti BlackRock IBIT, Fidelity FBTC, ARK 21Shares ARKB, Bitwise BITB, VanEck HODL, GLD, dan SLV."
sidebar:
  label: "etf_flows"
---

- **Kode Istilah**: `etf_flows`
- **Domain**: `etf_flows`
- **Tahap Lapis**: `local`

## Definisi

Arus kas bersih harian (creation/redemption unit) pada ETF spot institusional seperti BlackRock IBIT, Fidelity FBTC, ARK 21Shares ARKB, Bitwise BITB, VanEck HODL, GLD, dan SLV.

## Formula & Spesifikasi

$$
Flow\_5d = \Sigma _{t=0..4} NetFlow\_USD(t)
$$

## Landasan Analitik

Produk ETF spot wajib membeli atau melepas aset fisik/spot secara langsung saat Authorized Participant menerbitkan atau menebus unit. Akumulasi 5-hari menyaring noise harian sekaligus menangkap permintaan struktural dari wealth manager dan dana pensiun.

## Dampak Pasar

Arus masuk 5-hari positif konsisten menopang tren naik jangka menengah; arus keluar beruntun memperbesar risiko koreksi dalam.

## Referensi

- Authorized Participant Primary-Market Creation/Redemption Mechanics

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`etf_issuers_legend`](/id/glossary/etf_issuers_legend/) · [`sovereign_physical_flows`](/id/glossary/sovereign_physical_flows/) · [`ofac_shadow_fleet`](/id/glossary/ofac_shadow_fleet/) · [`f13_etf_crowding`](/id/glossary/f13_etf_crowding/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_etf)
