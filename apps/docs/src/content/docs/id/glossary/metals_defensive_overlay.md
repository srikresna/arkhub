---
title: "Overlay Defensif Logam Mulia (RQ-02 · EBP & Kontraksi Deflasi)"
description: "Mekanisme rezim khusus emas (XAUUSD) dan perak (XAGUSD) hasil studi RQ-02 yang menonaktifkan sinyal short simetris dan mengaktifkan bias long defensif ketika premi risiko kredit Excess Bond Premium (EBP ≥ +0,50 pp) meningkat atau ekonomi memasuki kuadran Kontraksi Deflasi."
sidebar:
  label: "metals_defensive_overlay"
---

- **Kode Istilah**: `metals_defensive_overlay`
- **Domain**: `impact`
- **Tahap Lapis**: `main`

## Definisi

Mekanisme rezim khusus emas (XAUUSD) dan perak (XAGUSD) hasil studi RQ-02 yang menonaktifkan sinyal short simetris dan mengaktifkan bias long defensif ketika premi risiko kredit Excess Bond Premium (EBP ≥ +0,50 pp) meningkat atau ekonomi memasuki kuadran Kontraksi Deflasi.

## Formula & Spesifikasi

$$
Overlay\_Active = (EBP \ge  +0.50 pp) \lor  (Quadrant == Deflationary Contraction) \lor  (PillarF\_Stress)
$$

## Landasan Analitik

Berbeda dari aset siklikal, emas menunjukkan asimetri positif dalam rezim stres kredit dan kontraksi pertumbuhan karena fungsi lindung nilai terhadap risiko gagal bayar serta ekspektasi pelonggaran kebijakan moneter (Gilchrist & Zakrajšek, 2012; Baur & Lucey, 2010). Kalibrasi PIT RQ-02 membuktikan bahwa mempertahankan bias defensif pada fase ini menghindari sinyal jual palsu saat terjadi rotasi safe-haven.

## Dampak Pasar

Saat overlay defensif aktif, posisi short pada XAUUSD/XAGUSD dibatasi dan bias long defensif diprioritaskan hingga tekanan EBP mereda atau kuadran makro keluar dari kontraksi deflasi.

## Referensi

- Gilchrist & Zakrajšek (2012), Credit Spreads and Business Cycle Fluctuations, AER
- Baur & Lucey (2010), Is Gold a Hedge or a Safe Haven?, Financial Review 45(2)
- ΦARK WATCH RQ-02 Metals Regime Overlay Calibration

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`active_drivers_shapley`](/id/glossary/active_drivers_shapley/) · [`fast_daily_bias`](/id/glossary/fast_daily_bias/) · [`morning_digest`](/id/glossary/morning_digest/) · [`crypto_risk_gate`](/id/glossary/crypto_risk_gate/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)
