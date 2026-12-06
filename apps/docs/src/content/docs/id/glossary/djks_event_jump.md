---
title: "Lompatan Event Tersirat Opsi DJKS (σ_J) & Gerak Ekspektasi 0,798σ"
description: "Estimator selisih varians bebas-model Dubinsky–Johannes–Kaeck–Seeger (DJKS) yang mengekstrak volatilitas lompatan khusus hari rilis makro (σ_J) dari struktur tenor volatilitas tersirat opsi terdekat (CBOE VIX1D/VIX9D terhadap VIX untuk ES1, serta Deribit IV 7H terhadap IV 30H untuk BTCUSD dan ETHUSD), lalu mengonversinya menjadi gerak absolut ekspektasi harian √(2/π)·σ_J ≈ 0,798·σ_J bersama persentil IV pra-rilis 252 hari."
sidebar:
  label: "djks_event_jump"
---

- **Kode Istilah**: `djks_event_jump`
- **Domain**: `audit`
- **Tahap Lapis**: `local`

## Definisi

Estimator selisih varians bebas-model Dubinsky–Johannes–Kaeck–Seeger (DJKS) yang mengekstrak volatilitas lompatan khusus hari rilis makro (σ_J) dari struktur tenor volatilitas tersirat opsi terdekat (CBOE VIX1D/VIX9D terhadap VIX untuk ES1, serta Deribit IV 7H terhadap IV 30H untuk BTCUSD dan ETHUSD), lalu mengonversinya menjadi gerak absolut ekspektasi harian √(2/π)·σ_J ≈ 0,798·σ_J bersama persentil IV pra-rilis 252 hari.

## Formula & Spesifikasi

$$
\sigma _J = \sqrt{max(0, (\sigma _1^2 - \sigma _2^2} / (1/T\_1 - 1/T\_2))) \quad \cdot \quad E[|r\_J|] = \sqrt{2/π} \quad \cdot \quad \sigma _J \approx  0.798 \quad \cdot \quad \sigma _J
$$

## Landasan Analitik

Dubinsky, Johannes, Kaeck & Seeger (2019, Review of Financial Studies) membuktikan bahwa lonjakan varians tersirat pada tenor pendek sebelum pengumuman terjadwal secara langsung mencerminkan varians lompatan terantisipasi oleh pasar opsi. Penggabungan dengan persentil IV pra-rilis (Hu, Pan, Wang & Zhu, 2022) memisahkan sesi ketidakpastian tinggi yang sudah terharga penuh dari sesi ketika opsi masih murah relatif terhadap risiko kejutan makro.

## Dampak Pasar

Ketika gerak ekspektasi 0,798·σ_J dan persentil IV pra-rilis sudah sangat tinggi (> P80), kejutan sesuai konsensus sering memicu kompresi volatilitas (vol crush) dan pembalikan cepat; sebaliknya, σ_J rendah menjelang katalis CPI/FOMC berisiko memicu re-pricing tajam bila kejutan melampaui ±1σ.

## Referensi

- Dubinsky, Johannes, Kaeck & Seeger (2019), Option Pricing of Earnings Announcement Risks, Review of Financial Studies 32(2)
- Hu, Pan, Wang & Zhu (2022), Premium for Heightened Uncertainty: Explaining Pre-Announcement Market Returns, Journal of Financial Economics 145(3)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Protokol Anti Look-Ahead (Strict PIT)](/id/backtest/protocol/)
- **Istilah Glosarium Terkait**: [`lineage_l1`](/id/glossary/lineage_l1/) · [`lineage_l2`](/id/glossary/lineage_l2/) · [`lineage_l3`](/id/glossary/lineage_l3/) · [`lineage_l4`](/id/glossary/lineage_l4/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)
