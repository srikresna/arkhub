---
title: "Arus Dana ETF (Spot BTC, ETH, GLD, SLV)"
description: "Arus kas bersih harian (creation/redemption unit) pada ETF spot institusional seperti BlackRock IBIT, Fidelity FBTC, ARK 21Shares ARKB, Bitwise BITB, VanEck HODL, GLD, dan SLV."
sidebar:
  label: "etf_flows"
---

- **Kunci Glosarium**: `etf_flows`
- **Domain**: `etf_flows`
- **Tahap Lapis**: `local`

## Definisi

Arus kas bersih harian (creation/redemption unit) pada ETF spot institusional seperti BlackRock IBIT, Fidelity FBTC, ARK 21Shares ARKB, Bitwise BITB, VanEck HODL, GLD, dan SLV.

## Formula & Spesifikasi

```text
Flow_5d = Σ_{t=0..4} NetFlow_USD(t)
```

## Landasan Analitik

Produk ETF spot wajib membeli atau melepas aset fisik/spot secara langsung saat Authorized Participant menerbitkan atau menebus unit. Akumulasi 5-hari menyaring noise harian sekaligus menangkap permintaan struktural dari wealth manager dan dana pensiun.

## Dampak Pasar

Arus masuk 5-hari positif konsisten menopang tren naik jangka menengah; arus keluar beruntun memperbesar risiko koreksi dalam.

## Referensi

- Authorized Participant Primary-Market Creation/Redemption Mechanics

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
