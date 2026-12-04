---
title: "COT: Leveraged Funds (Hedge Funds)"
description: "Hedge fund, CTA, dan pengelola dana aktif ber-leverage pada kontrak finansial CFTC TFF."
sidebar:
  label: "cot_leveraged_funds"
---

- **Kode Istilah**: `cot_leveraged_funds`
- **Domain**: `cot`
- **Tahap Lapis**: `raw`

## Definisi

Hedge fund, CTA, dan pengelola dana aktif ber-leverage pada kontrak finansial CFTC TFF.

## Formula & Spesifikasi

```text
Crowding Flag: |z_156w(Net % OI)| > 2.0
```

## Landasan Analitik

Berbeda dari Asset Manager, Leveraged Funds memakai leverage dan stop-loss ketat. Ketika z-score 3-tahunan melewati ±2σ, kapasitas beli/jual marjinal menipis sehingga risiko pembalikan paksa (crowded unwind / squeeze) meningkat tajam.

## Dampak Pasar

Saat Leveraged Funds terlalu ekstrem (|z| > 2) sementara Asset Manager berlawanan, waspadai pembalikan tajam (short/long squeeze).

## Referensi

- CFTC TFF Classification
- Brunnermeier & Pedersen (2009) Funding Liquidity

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`cot_asset_manager`](/id/glossary/cot_asset_manager/) · [`cot_managed_money`](/id/glossary/cot_managed_money/) · [`cot_producer_commercial`](/id/glossary/cot_producer_commercial/) · [`cot_swap_dealer`](/id/glossary/cot_swap_dealer/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cot)
