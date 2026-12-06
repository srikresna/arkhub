---
title: "Impuls Kredit Tiongkok BIS (WS_TC) & Indikator Utama OECD alat inspeksi terminal"
description: "Indikator siklus manufaktur dan permintaan komoditas global yang menggabungkan rasio kredit sektor swasta non-keuangan terhadap PDB Tiongkok dari BIS (WS_TC v2.0, dengan turunan kedua Δ² sebagai impuls kredit berjeda publikasi PIT +90 hari) bersama Composite Leading Indicators (alat inspeksi terminal) bulanan OECD untuk AS, Tiongkok, Inggris, Jepang, G20, dan Zona Euro (G4E)."
sidebar:
  label: "china_credit_impulse"
---

- **Kode Istilah**: `china_credit_impulse`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Indikator siklus manufaktur dan permintaan komoditas global yang menggabungkan rasio kredit sektor swasta non-keuangan terhadap PDB Tiongkok dari BIS (WS_TC v2.0, dengan turunan kedua Δ² sebagai impuls kredit berjeda publikasi PIT +90 hari) bersama Composite Leading Indicators (alat inspeksi terminal) bulanan OECD untuk AS, Tiongkok, Inggris, Jepang, G20, dan Zona Euro (G4E).

## Formula & Spesifikasi

$$
CreditImpulse_{CN,t} = \Delta _4(CreditGDP_t) - \Delta _4(CreditGDP_{t-1}) \quad \cdot \quad CLI_{100} = Trend-Restored Amplitude-Adjusted Cycle
$$

## Landasan Analitik

Biggs, Mayer & Pick (2010) membuktikan bahwa permintaan agregat riil dan siklus investasi tetap lebih dipengaruhi oleh perubahan laju pertumbuhan kredit baru (impuls kredit, turunan kedua stok kredit terhadap PDB) daripada tingkat stok utang semata. Karena Tiongkok mengonsumsi lebih dari separuh pasokan tembaga dan logam industri global, perputaran impuls kredit Tiongkok bersama tren OECD alat inspeksi terminal di atas/bawah 100 memimpin siklus komoditas dan FX siklikal 2–3 kuartal lebih awal.

## Dampak Pasar

Rebound impuls kredit Tiongkok bersama kenaikan OECD alat inspeksi terminal CHN dan G20 menjadi penopang utama tembaga (HG1), perak (XAGUSD), energi, dan mata uang pro-siklikal; kontraksi serentak menekan logam industri dan mendukung penguatan defensif USD.

## Referensi

- Bank for International Settlements (BIS), Total Credit Statistics (WS_TC v2.0)
- OECD Main Economic Indicators, Composite Leading Indicators (DF_CLI)
- Biggs, Mayer & Pick (2010), Credit and Economic Recovery: Demystifying Phoenix Miracles, SSRN 1595980

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
