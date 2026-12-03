---
title: "Federal Reserve Excess Bond Premium (EBP · Gilchrist–Zakrajšek)"
description: "Komponen premi risiko murni pada spread obligasi korporasi AS setelah membuang risiko gagal bayar (default) fundamental perusahaan, plus probabilitas resesi 12-bulan implisit langsung dari Federal Reserve Board sejak 1973."
sidebar:
  label: "fed_ebp"
---

- **Kunci Glosarium**: `fed_ebp`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Komponen premi risiko murni pada spread obligasi korporasi AS setelah membuang risiko gagal bayar (default) fundamental perusahaan, plus probabilitas resesi 12-bulan implisit langsung dari Federal Reserve Board sejak 1973.

## Formula & Spesifikasi

```text
GZ_Spread = Expected_Default_Risk + EBP · Recession Warning: EBP ≥ +0.50 pp
```

## Landasan Analitik

Simon Gilchrist & Egon Zakrajšek (2012, American Economic Review) membuktikan bahwa EBP menangkap kapasitas pengambilan risiko sektor perantara keuangan (financial intermediaries) dan memiliki daya prediksi resesi AS 12 bulan ke depan yang melampaui kurva yield maupun spread kredit mentah, dengan riwayat penuh sejak 1973 (tidak terpotong 3 tahun seperti FRED HY OAS).

## Dampak Pasar

EBP naik cepat menembus +0.50 pp adalah alarm keras kontraksi kredit & risk-off bagi saham dan kripto; EBP negatif menandakan pasar kredit sangat longgar.

## Referensi

- Gilchrist & Zakrajšek (2012, American Economic Review 102(4) — Credit Spreads and Business Cycle Fluctuations)
- Favara et al. (2016, Federal Reserve FEDS Notes — Recession Risk and the Excess Bond Premium)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
