---
title: "Pilar F: Credit Distress, FCI & Vol Stress (15%)"
description: "Mengukur tekanan sistemik pasar keuangan lintas siklus 10 tahun menggunakan Chicago Fed ANFCI (105 variabel), NY Fed Corporate Market Distress Index (CMDI), dan struktur tenor volatilitas VIX/VIX3M."
sidebar:
  label: "pillar_f"
---

- **Kode Istilah**: `pillar_f`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Mengukur tekanan sistemik pasar keuangan lintas siklus 10 tahun menggunakan Chicago Fed ANFCI (105 variabel), NY Fed Corporate Market Distress Index (CMDI), dan struktur tenor volatilitas VIX/VIX3M.

## Formula & Spesifikasi

$$
0.45\cdot -z(ANFCI, 520w) + 0.35\cdot -z(NYFED:CMDI, 520w) + 0.20\cdot -z(VIX/VIX3M, 1260d)
$$

## Landasan Analitik

FRED HY OAS (BAMLH0A0HYM2) terpotong lisensi ke 3 tahun saja (tanpa episode krisis kredit) sehingga gagal mengkalibrasi stres sungguhan. Pilar F v2 menggantinya dengan ANFCI (Brave & Butters, 2011, 45%) yang merangkum 105 indikator finansial dan sudah diortogonalisasi terhadap siklus ekonomi agar tidak double-counting dengan Pilar D; NY Fed CMDI (Boyarchenko et al., rev. 2024, 35%) yang menggabungkan pasar obligasi korporasi primer+sekunder sejak 2005 (mencakup GFC & COVID); serta rasio VIX/VIX3M (20%) untuk mendeteksi backwardation hedging akut. Jendela 10 tahun (520 minggu) memastikan krisis nyata selalu masuk baseline.

## Dampak Pasar

Lonjakan ANFCI/CMDI atau VIX/VIX3M > 1.0 (backwardation) adalah alarm RISK-OFF keras: kurangi leverage, hindari catch falling knife pada ekuitas/kripto, dan waspadai gap lebar.

## Referensi

- Brave & Butters (2011, Chicago Fed Economic Perspectives; 2024 Chicago Fed Insights: ANFCI)
- Boyarchenko, Crump, Kovner & Shachar (2021; rev. Sept 2024, NY Fed Staff Report No. 957: CMDI)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
