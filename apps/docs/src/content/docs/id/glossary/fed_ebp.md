---
title: "Federal Reserve Excess Bond Premium (EBP · Gilchrist–Zakrajšek)"
description: "Komponen premi risiko murni pada spread obligasi korporasi AS setelah membuang risiko gagal bayar (default) fundamental perusahaan, plus probabilitas resesi 12-bulan implisit langsung dari Federal Reserve Board sejak 1973."
sidebar:
  label: "fed_ebp"
---

- **Kode Istilah**: `fed_ebp`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Komponen premi risiko murni pada spread obligasi korporasi AS setelah membuang risiko gagal bayar (default) fundamental perusahaan, plus probabilitas resesi 12-bulan implisit langsung dari Federal Reserve Board sejak 1973.

## Formula & Spesifikasi

$$
GZ\_Spread = Expected\_Default\_Risk + EBP \quad \cdot \quad Recession Warning: EBP \ge  +0.50 pp
$$

## Landasan Analitik

Simon Gilchrist & Egon Zakrajšek (2012, American Economic Review) membuktikan bahwa EBP menangkap kapasitas pengambilan risiko sektor perantara keuangan (financial intermediaries) dan memiliki daya prediksi resesi AS 12 bulan ke depan yang melampaui kurva yield maupun spread kredit mentah, dengan riwayat penuh sejak 1973 (tidak terpotong 3 tahun seperti FRED HY OAS).

## Dampak Pasar

EBP naik cepat menembus +0.50 pp adalah alarm keras kontraksi kredit & risk-off bagi saham dan kripto; EBP negatif menandakan pasar kredit sangat longgar.

## Referensi

- Gilchrist & Zakrajšek (2012, American Economic Review 102(4): Credit Spreads and Business Cycle Fluctuations)
- Favara et al. (2016, Federal Reserve FEDS Notes: Recession Risk and the Excess Bond Premium)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
