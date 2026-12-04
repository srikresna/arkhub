---
title: "Sahm Rule Recession Trigger (< 0.50 pp)"
description: "Indikator resesi real-time berbasis tingkat pengangguran AS (U-3) yang menyala ketika rata-rata bergerak 3-bulan pengangguran naik minimal 0.50 poin persentase di atas titik terendah 12 bulan sebelumnya."
sidebar:
  label: "sahm_rule"
---

- **Kode Istilah**: `sahm_rule`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Indikator resesi real-time berbasis tingkat pengangguran AS (U-3) yang menyala ketika rata-rata bergerak 3-bulan pengangguran naik minimal 0.50 poin persentase di atas titik terendah 12 bulan sebelumnya.

## Formula & Spesifikasi

$$
SAHM_t = MA3(UNRATE)_t - min_{k=1..12}(MA3(UNRATE)_{t-k}) \quad \cdot \quad Trigger \ge  0.50 pp
$$

## Landasan Analitik

Dikembangkan Claudia Sahm (2019, Federal Reserve / Brookings Hamilton Project) untuk mengatasi keterlambatan penanggalan resesi NBER yang baru diumumkan 6–18 bulan setelah resesi mulai. Secara historis sejak 1959, dinamika kenaikan pengangguran bersifat non-linear (umpan balik PHK → penurunan belanja → PHK lanjutan): begitu melewati 0.50 pp, ekonomi AS hampir selalu sudah memasuki resesi. Karena itu Pilar D memasukkannya dengan bobot 20% dan override state RECESSION_WARN.

## Dampak Pasar

Sahm < 0.30 menandakan pasar kerja sehat; mendekati 0.40–0.50 memicu rotasi defensif dari komoditas siklikal & saham beta tinggi ke Treasury durasi panjang dan lindung nilai.

## Referensi

- Claudia Sahm (2019, Brookings Hamilton Project: Direct Stimulus Payments to Individuals)
- FRED Real-Time Sahm Rule Recession Indicator (SAHMREALTIME)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
