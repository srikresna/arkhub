---
title: "Ringkasan Pagi Hari: Apa yang Berubah Hari Ini?"
description: "Ringkasan satu layar untuk pembukaan sesi yang merangkum tiga hal kunci: (1) perubahan makro dan pasar yang material sejak penutupan kemarin (shock kebijakan Jarociński–Karadi, spread repo SOFR−IORB, status likuiditas harian, Excess Bond Premium, kuadran Dalio, serta pergerakan harga terbesar), (2) daftar aset yang arah swing 20D dan bias cepat 1–5D-nya searah (konfluensi tinggi) maupun yang berlawanan, serta (3) jadwal rilis ekonomi hari ini dalam WIB dan settlement lelang US Treasury 5 hari kerja ke depan."
sidebar:
  label: "morning_digest"
---

- **Kode Istilah**: `morning_digest`
- **Domain**: `impact`
- **Tahap Lapis**: `main`

## Definisi

Ringkasan satu layar untuk pembukaan sesi yang merangkum tiga hal kunci: (1) perubahan makro dan pasar yang material sejak penutupan kemarin (shock kebijakan Jarociński–Karadi, spread repo SOFR−IORB, status likuiditas harian, Excess Bond Premium, kuadran Dalio, serta pergerakan harga terbesar), (2) daftar aset yang arah swing 20D dan bias cepat 1–5D-nya searah (konfluensi tinggi) maupun yang berlawanan, serta (3) jadwal rilis ekonomi hari ini dalam WIB dan settlement lelang US Treasury 5 hari kerja ke depan.

## Formula & Spesifikasi

$$
Aligned = (|Score\_20D| \ge  15 \land  |Fast\_1\_5D| \ge  15 \land  sign(20D) == sign(1-5D)) \quad \cdot \quad Ranked by |Score\_20D| + |Fast\_1\_5D|
$$

## Landasan Analitik

Dalam praktik meja makro institusional, keputusan awal hari dimulai dari pemindaian perubahan marjinal (delta sejak kemarin) sebelum meneliti level statis. Memadukan perubahan shock harian (Lapis 1B) dengan keselarasan lintas horizon (20D struktural vs 1–5D taktis) dan jadwal katalis rilis/lelang obligasi (WIB) mengurangi beban kognitif dan memfokuskan perhatian pada instrumen yang memiliki dukungan fundamental sekaligus momentum jangka pendek.

## Dampak Pasar

Aset dengan 20D dan 1–5D searah memberi prioritas pemantauan tertinggi; aset yang divergen menandakan potensi pullback sementara atau konsolidasi; sementara jadwal rilis WIB dan settlement lelang besar menandai jendela risiko volatilitas dan pengetatan likuiditas.

## Referensi

- Jarociński & Karadi (2020), AEJ: Macroeconomics 12(2)
- Lopez-Salido & Vissing-Jorgensen (2023), Federal Reserve Board: Reserve Demand & TGA
- Gilchrist & Zakrajšek (2012), AER: Excess Bond Premium (EBP)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`active_drivers_shapley`](/id/glossary/active_drivers_shapley/) · [`fast_daily_bias`](/id/glossary/fast_daily_bias/) · [`crypto_risk_gate`](/id/glossary/crypto_risk_gate/) · [`metals_defensive_overlay`](/id/glossary/metals_defensive_overlay/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)
