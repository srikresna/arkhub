---
title: "BoJ Tankan Large Manufacturing Diffusion Index (DI)"
description: "Indeks difusi survei bisnis triwulanan resmi Bank of Japan untuk korporasi manufaktur besar Jepang (% responden menyatakan kondisi 'Menguntungkan' dikurangi 'Tidak Menguntungkan'), menjadi jangkar utama kesiapan BoJ menormalisasi suku bunga."
sidebar:
  label: "boj_tankan_di"
---

- **Kode Istilah**: `boj_tankan_di`
- **Domain**: `macro`
- **Tahap Lapis**: `raw`

## Definisi

Indeks difusi survei bisnis triwulanan resmi Bank of Japan untuk korporasi manufaktur besar Jepang (% responden menyatakan kondisi 'Menguntungkan' dikurangi 'Tidak Menguntungkan'), menjadi jangkar utama kesiapan BoJ menormalisasi suku bunga.

## Formula & Spesifikasi

$$
Tankan\_DI = \%Favorable - \%Unfavorable (skala -100 s.d. +100)
$$

## Landasan Analitik

Berbeda dari survei swasta kecil, survei Tankan Bank of Japan mencakup ribuan perusahaan Jepang dengan tingkat respons hampir 99% serta memuat asumsi kurs USDJPY perusahaan dan rencana belanja modal. BoJ secara eksplisit memantau ketahanan Tankan DI bersama Tokyo Core CPI untuk menilai apakah kenaikan suku bunga dapat diserap sektor riil.

## Dampak Pasar

Penguatan Tankan DI di atas ekspektasi bersamaan dengan Tokyo Core CPI di atas 2% meningkatkan probabilitas sikap hawkish BoJ dan mendorong penguatan JPY lintas pasangan silang.

## Referensi

- Bank of Japan (BoJ), Short-Term Economic Survey of Enterprises in Japan (TANKAN)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja FX G8 & Bank Sentral (I-102)](/id/desks/g8-fx-central-banks/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
