---
title: "Armada Bayangan Terkena Sanksi OFAC (Tanker & Tonase Kotor)"
description: "Pelacakan resmi kapal dan kapal tanker yang masuk daftar sanksi SDN Departemen Keuangan AS (OFAC), mencakup jumlah total kapal, jumlah tanker, total tonase kotor (juta GT), perubahan 4 pekan, serta rincian program sanksi dan bendera registrasi."
sidebar:
  label: "ofac_shadow_fleet"
---

- **Kode Istilah**: `ofac_shadow_fleet`
- **Domain**: `etf_flows`
- **Tahap Lapis**: `local`

## Definisi

Pelacakan resmi kapal dan kapal tanker yang masuk daftar sanksi SDN Departemen Keuangan AS (OFAC), mencakup jumlah total kapal, jumlah tanker, total tonase kotor (juta GT), perubahan 4 pekan, serta rincian program sanksi dan bendera registrasi.

## Formula & Spesifikasi

$$
\Delta Vessels\_4w = Total\_Vessels_t - Total\_Vessels_{t-28d} \quad \cdot \quad Tanker\_GT\_M = \Sigma (GrossTonnage\_Tankers) / 10^6
$$

## Landasan Analitik

Penambahan sanksi OFAC terhadap armada tanker pengangkut minyak mentah (program Iran, Rusia, Venezuela) mengurangi pasokan tonase kapal legal secara langsung, memperpanjang rute pelayaran, serta menaikkan tarif angkutan dan premi risiko pasokan energi fisik di pasar minyak mentah global.

## Dampak Pasar

Lonjakan tajam jumlah tanker dan tonase kotor (Δ4w tinggi) mengetatkan logistik pasokan minyak mentah fisik dan mendukung premi risiko bullish pada CL1 dan BZ1.

## Referensi

- US Department of the Treasury Office of Foreign Assets Control (OFAC) SDN Vessel Designations

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`etf_flows`](/id/glossary/etf_flows/) · [`etf_issuers_legend`](/id/glossary/etf_issuers_legend/) · [`sovereign_physical_flows`](/id/glossary/sovereign_physical_flows/) · [`f13_etf_crowding`](/id/glossary/f13_etf_crowding/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_etf)
