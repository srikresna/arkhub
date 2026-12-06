---
title: "High-Yield Credit OAS (FRED:BAMLH0A0HYM2)"
description: "Selisih imbal hasil (Option-Adjusted Spread, dalam %) obligasi korporasi AS berperingkat non-investment grade (junk / BB ke bawah) di atas US Treasury bertenor sepadan."
sidebar:
  label: "hy_credit_oas"
---

- **Kode Istilah**: `hy_credit_oas`
- **Domain**: `macro`
- **Tahap Lapis**: `raw`

## Definisi

Selisih imbal hasil (Option-Adjusted Spread, dalam %) obligasi korporasi AS berperingkat non-investment grade (junk / BB ke bawah) di atas US Treasury bertenor sepadan.

## Formula & Spesifikasi

$$
HY\_OAS = Yield\_HY\_Index - Treasury\_Spot\_Curve - Call\_Option\_Value
$$

## Landasan Analitik

HY OAS adalah barometer paling sensitif atas risiko gagal bayar korporasi dan kesehatan pasar kredit swasta. Namun lisensi ICE BofA di FRED memotong riwayat publik ke ~3 tahun terakhir tanpa mencakup krisis GFC 2008 atau COVID 2020 (tercatat pada kebijakan D-032). Karena itu HY OAS ditampilkan transparan sebagai monitor harian di Kompas Utama & Bab Kredit, sementara skor Z Pilar F v2 mengandalkan jendela 10-tahun Chicago Fed ANFCI (105 variabel) + NY Fed CMDI (sejak 2005) + VIX/VIX3M agar kalibrasi stres mencakup krisis nyata.

## Dampak Pasar

Spread sempit (< 3.5%) mencerminkan selera risiko korporasi sehat; pelebaran cepat (+50–100 bp) mendahului drawdown ekuitas/kripto dan menuntut pengurangan leverage.

## Referensi

- ICE BofA US High Yield Index OAS Methodology (FRED:BAMLH0A0HYM2)
- Gilchrist & Zakrajšek (2012, American Economic Review: Credit Spreads and Business Cycle Fluctuations)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
