---
title: "NY Fed Corporate Market Distress Index (CMDI)"
description: "Indeks stres menyeluruh pasar obligasi korporasi AS (skala 0 s.d. 1) yang menggabungkan kondisi pasar primer (penerbitan baru) dan pasar sekunder (spread, likuiditas, dislokasi harga) untuk segmen Market, Investment Grade (IG), dan High Yield (HY)."
sidebar:
  label: "cmdi_distress"
---

- **Kode Istilah**: `cmdi_distress`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Indeks stres menyeluruh pasar obligasi korporasi AS (skala 0 s.d. 1) yang menggabungkan kondisi pasar primer (penerbitan baru) dan pasar sekunder (spread, likuiditas, dislokasi harga) untuk segmen Market, Investment Grade (IG), dan High Yield (HY).

## Formula & Spesifikasi

$$
CMDI \in  [0, 1] \quad \cdot \quad Pillar F: 35\% \times  -z(EODHD:CMDI, 520w / 10y)
$$

## Landasan Analitik

Berbeda dari HY OAS di FRED yang riwayatnya terpotong 3 tahun, CMDI (Boyarchenko, Crump, Kovner & Shachar, NY Fed Staff Report 957, rev. 2024) tersedia sejak 2005 mencakup krisis GFC 2008 dan COVID 2020. CMDI menangkap kemacetan pasar obligasi primer (perusahaan gagal menerbitkan refinancing) bahkan sebelum spread sekunder meledak, sehingga dijadikan jangkar 35% pada Pilar F.

## Dampak Pasar

CMDI rendah (< 0.25) menunjukkan pipa pembiayaan korporasi lancar; lonjakan menembus 0.40–0.50 menandakan dislokasi kredit sistemik yang memicu fase RISK-OFF lintas aset.

## Referensi

- Boyarchenko, Crump, Kovner & Shachar (2021; rev. Sept 2024, NY Fed Staff Report No. 957)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
