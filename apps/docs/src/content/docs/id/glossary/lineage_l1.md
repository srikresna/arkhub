---
title: "Level L1: Sinyal & Skor Jadi"
description: "Skor Z akhir dan status diskrit (mis. RESTRICTIVE, FALLING, CALM, ACCELERATING) yang dihitung mesin quant dari komposit komponen di level L2."
sidebar:
  label: "lineage_l1"
---

- **Kode Istilah**: `lineage_l1`
- **Domain**: `audit`
- **Tahap Lapis**: `main`

## Definisi

Skor Z akhir dan status diskrit (mis. RESTRICTIVE, FALLING, CALM, ACCELERATING) yang dihitung mesin quant dari komposit komponen di level L2.

## Formula & Spesifikasi

$$
L1 = \Sigma (w_i \quad \cdot \quad s_i \quad \cdot \quad clip(z_i, ±3)) / \Sigma w_i
$$

## Landasan Analitik

Pemisahan arsitektur L1→L4 (Glass-Box Provenance) memastikan setiap skor agregat dapat direkonstruksi ulang 100% dari input komponennya tanpa black-box.

## Dampak Pasar

Positif berarti mendukung aset risiko (RISK-ON), negatif berarti menjadi beban/peringatan (RISK-OFF).

## Model & Istilah Terkait

- **Spesifikasi Model**: [Protokol Anti Look-Ahead (Strict PIT)](/id/backtest/protocol/)
- **Istilah Glosarium Terkait**: [`lineage_l2`](/id/glossary/lineage_l2/) · [`lineage_l3`](/id/glossary/lineage_l3/) · [`lineage_l4`](/id/glossary/lineage_l4/) · [`djks_event_jump`](/id/glossary/djks_event_jump/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)
