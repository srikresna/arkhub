---
title: "Kurva Obligasi Korporasi HQM US Treasury (1984–Kini)"
description: "Kurva imbal hasil obligasi korporasi AS berperingkat tinggi (AAA, AA, A) tenor 2Y hingga 30Y yang diterbitkan resmi oleh Departemen Keuangan AS sejak 1984, beserta spread 10Y terhadap US Treasury (DGS10)."
sidebar:
  label: "hqm_credit_curve"
---

- **Kode Istilah**: `hqm_credit_curve`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Kurva imbal hasil obligasi korporasi AS berperingkat tinggi (AAA, AA, A) tenor 2Y hingga 30Y yang diterbitkan resmi oleh Departemen Keuangan AS sejak 1984, beserta spread 10Y terhadap US Treasury (DGS10).

## Formula & Spesifikasi

$$
HQM\_10Y\_Spread (bp) = (HQM\_PAR\_10Y - DGS10) \times  100 \quad \cdot \quad z\_60d = zscore(HQM\_10Y\_Spread)
$$

## Landasan Analitik

Kurva HQM dirancang US Treasury untuk penetapan suku bunga diskonto aktuaria dana pensiun berdasarkan data obligasi korporasi investment-grade berperingkat tertinggi sejak 1984. Dengan riwayat 40+ tahun melampaui keterbatasan lisensi indeks kredit jangka pendek, spread HQM 10Y terhadap DGS10 menangkap siklus pengetatan biaya pendanaan korporasi kelas atas secara lintas dekade.

## Dampak Pasar

Pelebaran spread HQM 10Y−DGS10 menandakan kenaikan biaya modal korporasi investment-grade dan pengetatan kondisi finansial; penyempitan menopang valuasi ekuitas dan penerbitan obligasi korporasi.

## Referensi

- US Department of the Treasury High Quality Market (HQM) Corporate Bond Yield Curve Methodology
- Girola (2005, US Treasury Office of Economic Policy: The Treasury Corporate Bond Yield Curve)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=risk_credit)
