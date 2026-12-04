---
title: "Dalio Quadrant (Pertumbuhan × Inflasi)"
description: "Kerangka 4 rezim makro Ray Dalio / Bridgewater yang menyilangkan sumbu Pertumbuhan Riil (Pilar D) dengan sumbu Panas Inflasi Bertanda (Pilar C heat_z): Disinflationary Growth (Goldilocks), Reflation, Stagflation, dan Deflationary Contraction."
sidebar:
  label: "dalio_quadrant"
---

- **Kode Istilah**: `dalio_quadrant`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Kerangka 4 rezim makro Ray Dalio / Bridgewater yang menyilangkan sumbu Pertumbuhan Riil (Pilar D) dengan sumbu Panas Inflasi Bertanda (Pilar C heat_z): Disinflationary Growth (Goldilocks), Reflation, Stagflation, dan Deflationary Contraction.

## Formula & Spesifikasi

$$
X = Pillar D (CFNAI + Sahm + Claims) \quad \cdot \quad Y = signed heat\_z(Core PCE - 2\%, MCT - 2\%, Trim PCE - 2\%)
$$

## Landasan Analitik

Berbeda dari skor stabilitas Pilar C yang memakai deviasi absolut |π − 2%| (karena deflasi dan overheating sama-sama buruk bagi Regime Score), sumbu Y kuadran Dalio memakai heat_z bertanda (+ = inflasi panas di atas 2%, − = disinflasi/deflasi) sehingga kuadran Deflationary Contraction tidak pernah salah terplot ke kuadran atas. Sumbu X memakai komposit 85-indikator CFNAI + Sahm + Claims agar tidak memantul oleh noise mingguan.

## Dampak Pasar

Disinflationary Growth menguntungkan indeks growth (NQ/ES), kripto, dan obligasi; Reflation menguntungkan komoditas (CL/BZ/HG) & emas; Stagflation menekan saham & obligasi sementara emas/energi/cash lebih defensif; Deflationary Contraction menguntungkan Treasury & USD/JPY.

## Referensi

- Bridgewater All Weather Framework
- Ilmanen, Maloney & Ross (2014, JPM 40(3))
- Neville, Draaisma, Funnell, Harvey & Van Hemert (2021, Man AHL / JPM)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/) · [`pillar_c`](/id/glossary/pillar_c/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
