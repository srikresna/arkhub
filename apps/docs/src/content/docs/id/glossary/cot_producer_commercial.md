---
title: "COT: Producer / Merchant (Commercial Hedgers)"
description: "Perusahaan tambang, kilang minyak, dan pelaku fisik komoditas yang melakukan lindung nilai inventori pada laporan CFTC Disaggregated."
sidebar:
  label: "cot_producer_commercial"
---

- **Kode Istilah**: `cot_producer_commercial`
- **Domain**: `cot`
- **Tahap Lapis**: `raw`

## Definisi

Perusahaan tambang, kilang minyak, dan pelaku fisik komoditas yang melakukan lindung nilai inventori pada laporan CFTC Disaggregated.

## Formula & Spesifikasi

$$
Commercial Net \% OI = (Prod\_Long - Prod\_Short) / OI
$$

## Landasan Analitik

Sesuai teori hedging pressure Keynes–Hicks dan temuan empiris Kang, Rouwenhorst & Tang (2020, Journal of Finance), pelaku fisik mengunci harga saat valuasi menyimpang jauh dari biaya produksi atau keseimbangan fisik, sehingga posisi ekstrem mereka bersifat contrarian.

## Dampak Pasar

Posisi Commercial ekstrem (mendekati rekor net long/short 3 tahun) sering muncul di dekat titik balik jangka menengah.

## Referensi

- Kang, Rouwenhorst & Tang (2020, Journal of Finance): A Tale of Two Premiums

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`cot_asset_manager`](/id/glossary/cot_asset_manager/) · [`cot_leveraged_funds`](/id/glossary/cot_leveraged_funds/) · [`cot_managed_money`](/id/glossary/cot_managed_money/) · [`cot_swap_dealer`](/id/glossary/cot_swap_dealer/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_cot)
