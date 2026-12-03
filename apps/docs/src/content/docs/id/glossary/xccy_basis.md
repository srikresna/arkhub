---
title: "EUR/USD Cross-Currency Basis (Deviasi CIP)"
description: "Mengukur selisih biaya pendanaan Dolar AS secara sintetis melalui pasar forward FX (EUR/USD) dibanding suku bunga pasar uang langsung (SR3 vs ESR). Angka negatif dalam menandakan kelangkaan Dolar AS di luar negeri (offshore USD shortage)."
sidebar:
  label: "xccy_basis"
---

- **Kunci Glosarium**: `xccy_basis`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Mengukur selisih biaya pendanaan Dolar AS secara sintetis melalui pasar forward FX (EUR/USD) dibanding suku bunga pasar uang langsung (SR3 vs ESR). Angka negatif dalam menandakan kelangkaan Dolar AS di luar negeri (offshore USD shortage).

## Formula & Spesifikasi

```text
F_CIP = S · (1 + r_US·τ) / (1 + r_EU·τ) · Basis_bp = ((F_6E − F_CIP) / F_CIP) / τ × 10,000
```

## Landasan Analitik

Dalam teori paritas suku bunga tertutup (CIP), basis seharusnya mendekati 0 bp. Namun riset Du, Tepper & Verdelhan (2018, Journal of Finance) membuktikan bahwa regulasi neraca bank pasca-GFC membatasi arbitrase dealer sehingga ketika bank non-AS berebut likuiditas Dolar AS, basis EUR/USD jatuh negatif tajam sebelum stres terlihat di bursa saham.

## Dampak Pasar

Basis EUR/USD menembus di bawah −20 bp adalah sinyal kelangkaan Dolar global: mendukung penguatan DXY, menekan EURUSD, dan memperketat likuiditas aset risiko global.

## Referensi

- Du, Tepper & Verdelhan (2018, Journal of Finance — Deviations from Covered Interest Rate Parity)
- BIS Quarterly Review — FX Swaps and Cross-Currency Basis

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
