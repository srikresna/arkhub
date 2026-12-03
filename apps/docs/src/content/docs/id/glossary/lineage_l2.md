---
title: "Level L2: Resep Seri Data, Bobot & Tanda"
description: "Daftar seri data resmi pembentuk sinyal L1 lengkap dengan perannya (z = masuk rumus, state = penentu label, display = konteks), bobot, tanda (+1 / −1), dan jendela observasi."
sidebar:
  label: "lineage_l2"
---

- **Kode Istilah**: `lineage_l2`
- **Domain**: `audit`
- **Tahap Lapis**: `local`

## Definisi

Daftar seri data resmi pembentuk sinyal L1 lengkap dengan perannya (z = masuk rumus, state = penentu label, display = konteks), bobot, tanda (+1 / −1), dan jendela observasi.

## Formula & Spesifikasi

```text
Contribution_i = (w_i / denominator_w) · sign_i · z_i
```

## Landasan Analitik

Pencatatan eksplisit role, weight, sign, dan denominator_w mencegah kesalahan interpretasi (mis. seri display tidak ikut dihitung) serta menjaga integritas ketika salah satu seri mengalami jeda rilis.

## Dampak Pasar

Memungkinkan kamu melihat secara persis indikator mana yang menjadi penggerak utama perubahan skor pilar hari ini.

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
