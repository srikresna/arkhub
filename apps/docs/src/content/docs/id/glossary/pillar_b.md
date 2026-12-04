---
title: "Pilar B: Real Yield & Term Premium (20%)"
description: "Mengukur tekanan suku bunga riil 10Y (TIPS / DFII10) dari sisi momentum perubahan 60 hari maupun level strukturalnya, dikombinasikan dengan shock Term Premium 10Y NY Fed (ACM)."
sidebar:
  label: "pillar_b"
---

- **Kode Istilah**: `pillar_b`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Mengukur tekanan suku bunga riil 10Y (TIPS / DFII10) dari sisi momentum perubahan 60 hari maupun level strukturalnya, dikombinasikan dengan shock Term Premium 10Y NY Fed (ACM).

## Formula & Spesifikasi

$$
0.40\cdot -z(\Delta 60d(DFII10), 1260d) + 0.30\cdot -z(DFII10, 1260d) + 0.30\cdot -z(\Delta 60d(ACMTP10), 1260d)
$$

## Landasan Analitik

Memakai level DFII10 5-tahun saja menciptakan bias negatif permanen karena jendela historis masih memuat era ZIRP 2021 (−1%). Riset AQR (Ilmanen et al., 2014) membuktikan bahwa perubahan (shock) real yield jauh lebih kuat menggerakkan return lintas aset daripada level statisnya. Penambahan 30% Δ60d ACM Term Premium (Adrian–Crump–Moench, 2013) memisahkan tekanan fiskal/pasokan obligasi dari ekspektasi suku bunga FOMC.

## Dampak Pasar

Lonjakan real yield dan term premium adalah headwind utama XAUUSD, XAGUSD, NQ1, dan BTCUSD; penurunan momentum real yield menjadi pendorong terkuat emas dan aset growth.

## Referensi

- Ilmanen, Maloney & Ross (2014, AQR / JPM 40(3))
- Adrian, Crump & Moench (2013, Journal of Financial Economics 110(1))
- Erb & Harvey (2013, Financial Analysts Journal)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_c`](/id/glossary/pillar_c/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
