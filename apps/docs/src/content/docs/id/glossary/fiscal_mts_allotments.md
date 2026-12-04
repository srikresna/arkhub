---
title: "Monthly Treasury Statement (MTS) & Alokasi Investor Lelang Treasury"
description: "Pemantauan denyut fiskal US Treasury FiscalData yang menggabungkan penerimaan federal, belanja, defisit anggaran kumulatif, dan beban bunga bersih dari Monthly Treasury Statement (MTS) dengan Alokasi Kelas Investor Lelang Treasury yang memisahkan serapan Asing & Internasional (Indirect), Dana Investasi Domestik (Direct), dan Primary Dealer pada lelang acuan 10Y dan 30Y."
sidebar:
  label: "fiscal_mts_allotments"
---

- **Kode Istilah**: `fiscal_mts_allotments`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Pemantauan denyut fiskal US Treasury FiscalData yang menggabungkan penerimaan federal, belanja, defisit anggaran kumulatif, dan beban bunga bersih dari Monthly Treasury Statement (MTS) dengan Alokasi Kelas Investor Lelang Treasury yang memisahkan serapan Asing & Internasional (Indirect), Dana Investasi Domestik (Direct), dan Primary Dealer pada lelang acuan 10Y dan 30Y.

## Formula & Spesifikasi

$$
Deficit_{12M} = \Sigma _{m=t-11}^{t} (Receipts_{m} - Outlays_{m}) \quad \cdot \quad Share_{Indirect} + Share_{Direct} + Share_{Dealer} = 100\%
$$

## Landasan Analitik

Defisit fiskal menentukan laju struktural pasokan bersih surat utang pemerintah AS, sementara alokasi kelas investor lelang menunjukkan daya serap permintaan marjinal investor akhir pada tingkat imbal hasil berlaku (Fleming, 2007). Kenaikan porsi serapan Primary Dealer yang dibarengi penurunan partisipasi Indirect mengindikasikan kejenuhan permintaan sehingga pasar menuntut term premium lebih tinggi.

## Dampak Pasar

Pelebaran defisit fiskal 12 bulan yang disertai lemahnya alokasi Indirect dan tingginya porsi Dealer mendorong penajaman kurva yield 2s10s/10s30s melalui kenaikan term premium ACM, menekan ekuitas berdurasi panjang dan menopang permintaan emas sebagai lindung nilai fiskal.

## Referensi

- US Department of the Treasury FiscalData, Monthly Treasury Statement (MTS) & Auction Investor Class Allotments
- Fleming (2007), Who Buys Treasury Securities at Auction?, Federal Reserve Bank of New York Current Issues 13(1)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_fiscal)
