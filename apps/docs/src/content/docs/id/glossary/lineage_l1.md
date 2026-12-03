---
title: "Level L1 — Sinyal & Skor Jadi"
description: "Skor Z akhir dan status diskrit (mis. RESTRICTIVE, FALLING, CALM, ACCELERATING) yang dihitung mesin quant dari komposit komponen di level L2."
sidebar:
  label: "lineage_l1"
---

- **Kunci Glosarium**: `lineage_l1`
- **Domain**: `audit`
- **Tahap Lapis**: `main`

## Definisi

Skor Z akhir dan status diskrit (mis. RESTRICTIVE, FALLING, CALM, ACCELERATING) yang dihitung mesin quant dari komposit komponen di level L2.

## Formula & Spesifikasi

```text
L1 = Σ(w_i · s_i · clip(z_i, ±3)) / Σw_i
```

## Landasan Analitik

Pemisahan arsitektur L1→L4 (Glass-Box Provenance) memastikan setiap skor agregat dapat direkonstruksi ulang 100% dari input komponennya tanpa black-box.

## Dampak Pasar

Positif berarti mendukung aset risiko (RISK-ON), negatif berarti menjadi beban/peringatan (RISK-OFF).

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
