---
title: "BIS Credit-to-GDP Gap (Indikator Makroprudensial Basel III)"
description: "Selisih antara rasio total kredit sektor swasta non-finansial terhadap PDB AS dibanding tren jangka panjangnya (filter satu-sisi Hodrick–Prescott) yang diterbitkan resmi oleh Bank for International Settlements (BIS)."
sidebar:
  label: "bis_credit_gap"
---

- **Kode Istilah**: `bis_credit_gap`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Selisih antara rasio total kredit sektor swasta non-finansial terhadap PDB AS dibanding tren jangka panjangnya (filter satu-sisi Hodrick–Prescott) yang diterbitkan resmi oleh Bank for International Settlements (BIS).

## Formula & Spesifikasi

$$
Credit\_Gap_t = (Private\_Credit / GDP)_t - Trend\_HP(\lambda =400,000)_t (pp) \quad \cdot \quad Basel III Alarm \ge  +10 pp
$$

## Landasan Analitik

Drehmann, Borio & Tsatsaronis (2011, BIS Working Papers) membuktikan bahwa Credit-to-GDP Gap adalah indikator peringatan dini terbaik lintas negara untuk krisis perbankan sistemik dengan horizon 1–3 tahun (dipakai secara resmi oleh Komite Basel III untuk kalibrasi Countercyclical Capital Buffer). Angka negatif berarti sektor swasta tidak sedang mengalami gelembung leverage kredit berlebihan.

## Dampak Pasar

Gap ≥ +10 pp menandakan risiko kerapuhan leverage sistemik jangka panjang; gap negatif menandakan tidak ada overhang gelembung kredit sektor swasta.

## Referensi

- Drehmann, Borio & Tsatsaronis (2011, BIS Working Paper No. 355)
- BIS Credit-to-GDP Gaps Official Statistics (WS_CREDIT_GAP)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
