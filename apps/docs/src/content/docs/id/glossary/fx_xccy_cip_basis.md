---
title: "Basis Cross-Currency FX & Paritas Suku Bunga Terlindung (CIP)"
description: "Deviasi tahunan dalam basis poin antara suku bunga pinjaman dolar sintetis dari forward/futures FX CME dibandingkan suku bunga pasar uang USD tunai (SOFR), menggunakan kurva OIS SONIA Bank of England (bunga majemuk kontinu) untuk GBPUSD, kurva repo GC Tokyo JSDA TRR + JGB MoF 1Y/2Y untuk USDJPY, kurva ESTR/Bund untuk EURUSD, dan proksi kedaulatan untuk AUDUSD."
sidebar:
  label: "fx_xccy_cip_basis"
---

- **Kode Istilah**: `fx_xccy_cip_basis`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Deviasi tahunan dalam basis poin antara suku bunga pinjaman dolar sintetis dari forward/futures FX CME dibandingkan suku bunga pasar uang USD tunai (SOFR), menggunakan kurva OIS SONIA Bank of England (bunga majemuk kontinu) untuk GBPUSD, kurva repo GC Tokyo JSDA TRR + JGB MoF 1Y/2Y untuk USDJPY, kurva ESTR/Bund untuk EURUSD, dan proksi kedaulatan untuk AUDUSD.

## Formula & Spesifikasi

$$
Basis_{CIP} = r_{USD,cash} - [ (1 + r_{f}) \quad \cdot \quad (F / S) - 1 ] \quad \cdot \quad (360 / d) \quad \cdot \quad r_{UK,fwd} = (e^{z\_2 t\_2 - z\_1 t\_1} - 1) / \tau _{FX}
$$

## Landasan Analitik

Pasca regulasi leverage bank Basel III, arbitrase CIP tidak lagi bebas batas karena keterbatasan neraca dealer lintas mata uang (Du, Tepper & Verdelhan, 2018). Pemakaian kurva bebas-risiko jangka pendek akurat (OIS SONIA kontinu dan JSDA GC Repo) menghilangkan bias kupon/tenor obligasi pemerintah sehingga basis XCCY negatif dalam secara murni mendeteksi kelangkaan pendanaan USD lepas pantai.

## Dampak Pasar

Basis XCCY yang makin negatif melampaui ambang terkalibrasi pasangan (EURUSD/GBPUSD <= −25 bp, USDJPY <= −45 bp) menandakan stres likuiditas dolar global yang mendorong penguatan DXY, tekanan jual ekuitas/kripto, dan repricing tajam biaya lindung nilai institusi Eropa serta Jepang.

## Referensi

- Du, Tepper & Verdelhan (2018), Deviations from Covered Interest Rate Parity, Journal of Finance 73(3)
- Bank of England, Yield Curves: SONIA Overnight Index Swap (OIS) Spot Curve
- Japan Securities Dealers Association (JSDA), Tokyo Repo Rate (TRR) Statistics

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja Dolar Global & Arus Kedaulatan](/id/desks/global-dollar-sovereign/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
