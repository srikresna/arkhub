---
title: "EUR/USD Cross-Currency Basis (Deviasi CIP)"
description: "Mengukur selisih biaya pendanaan Dolar AS secara sintetis melalui pasar forward FX (EUR/USD) dibanding suku bunga pasar uang langsung (SR3 vs ESR). Angka negatif dalam menandakan kelangkaan Dolar AS di luar negeri (offshore USD shortage)."
sidebar:
  label: "xccy_basis"
---

- **Kode Istilah**: `xccy_basis`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Mengukur selisih biaya pendanaan Dolar AS secara sintetis melalui pasar forward FX (EUR/USD) dibanding suku bunga pasar uang langsung (SR3 vs ESR). Angka negatif dalam menandakan kelangkaan Dolar AS di luar negeri (offshore USD shortage).

## Formula & Spesifikasi

$$
F\_CIP = S \quad \cdot \quad (1 + r\_US\cdot \tau ) / (1 + r\_EU\cdot \tau ) \quad \cdot \quad Basis\_bp = ((F\_6E - F\_CIP) / F\_CIP) / \tau  \times  10,000
$$

## Landasan Analitik

Dalam teori paritas suku bunga tertutup (CIP), basis seharusnya mendekati 0 bp. Namun riset Du, Tepper & Verdelhan (2018, Journal of Finance) membuktikan bahwa regulasi neraca bank pasca-GFC membatasi arbitrase dealer sehingga ketika bank non-AS berebut likuiditas Dolar AS, basis EUR/USD jatuh negatif tajam sebelum stres terlihat di bursa saham.

## Dampak Pasar

Basis EUR/USD menembus di bawah −20 bp adalah sinyal kelangkaan Dolar global: mendukung penguatan DXY, menekan EURUSD, dan memperketat likuiditas aset risiko global.

## Referensi

- Du, Tepper & Verdelhan (2018, Journal of Finance: Deviations from Covered Interest Rate Parity)
- BIS Quarterly Review: FX Swaps and Cross-Currency Basis

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
