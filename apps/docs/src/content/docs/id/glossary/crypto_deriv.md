---
title: "Derivatif Kripto (Funding, Basis, OI, Likuidasi, CVD)"
description: "Telemetry leverage pasar perpetual futures kripto: Funding Rate tahunan, Perp-Spot Basis, Open Interest USD, Likuidasi paksa, dan Cumulative Volume Delta (CVD)."
sidebar:
  label: "crypto_deriv"
---

- **Kode Istilah**: `crypto_deriv`
- **Domain**: `crypto_deriv`
- **Tahap Lapis**: `local`

## Definisi

Telemetry leverage pasar perpetual futures kripto: Funding Rate tahunan, Perp-Spot Basis, Open Interest USD, Likuidasi paksa, dan Cumulative Volume Delta (CVD).

## Formula & Spesifikasi

$$
Funding\_Ann = Funding\_8h \times  3 \times  365 \quad \cdot \quad Basis = (Perp - Spot) / Spot
$$

## Landasan Analitik

Kontrak perpetual tidak memiliki tanggal jatuh tempo dan menyeimbangkan harga ke spot lewat pembayaran Funding berkala. Funding > 30% tahunan bersamaan dengan lonjakan OI menandakan ketidakseimbangan leverage tinggi yang rentan terhadap kaskade likuidasi paksa.

## Dampak Pasar

Funding tinggi + lonjakan OI meningkatkan risiko long flush; lonjakan likuidasi long diikuti CVD berbalik positif sering membentuk titik balik lokal.

## Referensi

- Ackerer, Hugonnier & Jermann (2024): Perpetual Futures Pricing

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`deribit_dvol_skew`](/id/glossary/deribit_dvol_skew/) · [`stablecoin_onchain_mvrv`](/id/glossary/stablecoin_onchain_mvrv/) · [`puell_hash_ribbons`](/id/glossary/puell_hash_ribbons/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_crypto)
