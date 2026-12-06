---
title: "Agregat Notional CDS Korporasi CFTC (High Yield & Investment Grade)"
description: "Total nilai notional bruto dan bersih (dalam miliar USD) kontrak derivatif proteksi gagal bayar kredit (CDS) indeks High Yield (CDX HY) dan Investment Grade (CDX IG) beserta entitas terbesar dari laporan mingguan CFTC Swaps."
sidebar:
  label: "cftc_cds_aggregates"
---

- **Kode Istilah**: `cftc_cds_aggregates`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Total nilai notional bruto dan bersih (dalam miliar USD) kontrak derivatif proteksi gagal bayar kredit (CDS) indeks High Yield (CDX HY) dan Investment Grade (CDX IG) beserta entitas terbesar dari laporan mingguan CFTC Swaps.

## Formula & Spesifikasi

$$
Total\_Gross\_CDS (\$B) = HY\_Gross\_Notional + IG\_Gross\_Notional \quad \cdot \quad Net\_Risk\_Ratio = Total\_Net / Total\_Gross
$$

## Landasan Analitik

Berbeda dari pasar obligasi tunai yang likuiditas sekundernya dapat membeku saat stres, pasar indeks CDS (CDX IG & HY) adalah instrumen utama hedge fund dan bank untuk melindungi portofolio kredit secara cepat. Pemantauan notional bruto/bersih CFTC mengukur skala permintaan asuransi gagal bayar korporasi serta konsentrasi risiko kredit pada sektor tertentu.

## Dampak Pasar

Lonjakan tajam notional bruto/bersih HY CDS menandakan meningkatnya permintaan hedging gagal bayar institusional yang menjadi peringatan risiko bagi ekuitas siklikal dan kredit non-IG.

## Referensi

- CFTC Weekly Swaps Report Credit Default Swaps Methodology
- Oehmke & Zawadowski (2017, Review of Financial Studies: The Anatomy of the CDS Market)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=risk_credit)
