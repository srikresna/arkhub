---
title: "Arus Sovereign & Fisik Global (TIC · PBoC · LBMA · LME)"
description: "Memantau kepemilikan obligasi US Treasury oleh investor asing (US Treasury TIC: Jepang, Inggris, Tiongkok, Belgia), cadangan emas resmi bank sentral Tiongkok (PBoC), stok brankas fisik emas/perak London (LBMA), dan stok tembaga off-warrant LME."
sidebar:
  label: "sovereign_physical_flows"
---

- **Kode Istilah**: `sovereign_physical_flows`
- **Domain**: `etf_flows`
- **Tahap Lapis**: `local`

## Definisi

Memantau kepemilikan obligasi US Treasury oleh investor asing (US Treasury TIC: Jepang, Inggris, Tiongkok, Belgia), cadangan emas resmi bank sentral Tiongkok (PBoC), stok brankas fisik emas/perak London (LBMA), dan stok tembaga off-warrant LME.

## Formula & Spesifikasi

$$
Physical Tightness = \Delta Vault\_Stocks (LBMA/LME) \quad \cdot \quad Sovereign Demand = \Delta PBoC\_Gold\_Tonnes \& \Delta TIC\_UST (\$B)
$$

## Landasan Analitik

Selain arus ETF harian, harga jangka menengah emas, perak, tembaga, dan yield 10Y–30Y AS ditentukan oleh keseimbangan stok fisik dan alokasi cadangan devisa bank sentral. Penurunan kepemilikan TIC oleh negara besar memperlebar term premium obligasi AS, sementara akumulasi emas PBoC menciptakan lantai permintaan struktural yang kebal terhadap kenaikan real yield jangka pendek.

## Dampak Pasar

Kenaikan konsisten cadangan emas PBoC dan penyusutan stok brankas LBMA/LME bersifat bullish struktural bagi XAUUSD, XAGUSD, dan HG1.

## Referensi

- US Department of the Treasury International Capital (TIC) System
- People's Bank of China (PBoC) Official Reserve Assets
- LBMA London Vault Holdings & LME Off-Warrant Stock Reports

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`etf_flows`](/id/glossary/etf_flows/) · [`etf_issuers_legend`](/id/glossary/etf_issuers_legend/) · [`ofac_shadow_fleet`](/id/glossary/ofac_shadow_fleet/) · [`f13_etf_crowding`](/id/glossary/f13_etf_crowding/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_etf)
