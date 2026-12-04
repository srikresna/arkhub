---
title: "Pilar D: Broad Economic Growth & Labor (15%)"
description: "Komposit aktivitas ekonomi riil AS yang memadukan 85 indikator bulanan Chicago Fed CFNAI (MA3), indikator resesi real-time Sahm Rule, dan klaim pengangguran mingguan (ICSA & CCSA)."
sidebar:
  label: "pillar_d"
---

- **Kode Istilah**: `pillar_d`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Komposit aktivitas ekonomi riil AS yang memadukan 85 indikator bulanan Chicago Fed CFNAI (MA3), indikator resesi real-time Sahm Rule, dan klaim pengangguran mingguan (ICSA & CCSA).

## Formula & Spesifikasi

$$
0.45\cdot z(CFNAIMA3, 60m) + 0.20\cdot -z(SAHMREALTIME, 60m) + 0.20\cdot -z(ICSA, 260w) + 0.15\cdot -z(CCSA, 260w)
$$

## Landasan Analitik

Mengandalkan klaim pengangguran saja terlalu sempit dan rentan perubahan struktural pasar kerja. Chicago Fed CFNAI (berbasis Dynamic Factor Model Stock & Watson, 45%) merangkum 85 seri produksi, tenaga kerja, konsumsi/perumahan, dan pesanan/inventori (0 = tren historis; −0.70 = ambang resesi). Sahm Rule (Claudia Sahm, 2019, 20%) mendeteksi awal resesi real-time tanpa menunggu konfirmasi NBER yang telat 6–18 bulan, sementara ICSA/CCSA (35%) memberi pulsa mingguan.

## Dampak Pasar

CFNAI positif & Sahm jauh di bawah 0.50 menopang laba korporasi, indeks saham, tembaga (HG1), dan energi (CL1/BZ1); Sahm ≥ 0.50 atau CFNAI < −0.70 adalah alarm kontraksi siklikal.

## Referensi

- Stock & Watson (1999) / Chicago Fed National Activity Index (CFNAI, 85 indicators)
- Claudia Sahm (2019, Brookings Hamilton Project: Sahm Rule)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
