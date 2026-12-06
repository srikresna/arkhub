---
title: "SNB Weekly Sight Deposits & Z-Score Intervensi 4-Pekan"
description: "Saldo giro mingguan bank domestik dan luar negeri di Swiss National Bank (SNB:SIGHT_DEPOSITS_TOTAL) yang dihitung perubahan 4 pekannya terhadap distribusi 52 pekan sebagai proksi frekuensi tinggi intervensi penjualan CHF oleh SNB."
sidebar:
  label: "snb_sight_deposits"
---

- **Kode Istilah**: `snb_sight_deposits`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Saldo giro mingguan bank domestik dan luar negeri di Swiss National Bank (SNB:SIGHT_DEPOSITS_TOTAL) yang dihitung perubahan 4 pekannya terhadap distribusi 52 pekan sebagai proksi frekuensi tinggi intervensi penjualan CHF oleh SNB.

## Formula & Spesifikasi

$$
\Delta 4W = Sight(t) - Sight(t-4) \quad \cdot \quad Z\_4W = (\Delta 4W - \mu_{52W}) / \sigma_{52W} \quad \cdot \quad Surge \iff  Z\_4W \ge  +2.0
$$

## Landasan Analitik

Ketika SNB menjual franc Swiss untuk membeli valuta asing demi meredam penguatan CHF berlebihan, bank sentral menciptakan likuiditas CHF baru yang langsung muncul sebagai lonjakan saldo sight deposits setiap Senin pagi waktu Zurich. Meski operasi repo/SNB Bills dapat memengaruhi level agregat, lonjakan Z_4W ≥ +2,0σ tetap menjadi alarm institusional tercepat sebelum laporan kuartalan intervensi resmi dirilis.

## Dampak Pasar

Lonjakan Z_4W ≥ +2,0σ memberi peringatan bahwa SNB aktif melawan penguatan CHF, sehingga mengejar posisi jual USDCHF/EURCHF berisiko tinggi terkena pembalikan tajam.

## Referensi

- Swiss National Bank (SNB), Weekly Sight Deposits Statistical Release
- Kugler (2020), Swiss National Bank Foreign Exchange Interventions and Sight Deposits, Swiss Journal of Economics and Statistics

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja FX G8 & Bank Sentral (I-102)](/id/desks/g8-fx-central-banks/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
