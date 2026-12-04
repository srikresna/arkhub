---
title: "OFR Short-Term Funding Monitor (Trio Repo, MMF & FSI 5 Kategori)"
description: "Rangkaian pemantauan pendanaan grosir dan stres sistemik dari Office of Financial Research (OFR) Departemen Keuangan AS yang mencakup tiga segmen repo tersentralisasi AS (Cleared Bilateral DVP, General Collateral Finance GCF, dan Tri-Party), alokasi aset Money Market Fund (MMF) AS beserta repo tersponsor FICC, dan indeks harian OFR Financial Stress Index (FSI) yang tersusun dari 5 kategori aditif (kredit, valuasi ekuitas, aset aman, pendanaan, dan volatilitas)."
sidebar:
  label: "ofr_stfm_fsi"
---

- **Kode Istilah**: `ofr_stfm_fsi`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Rangkaian pemantauan pendanaan grosir dan stres sistemik dari Office of Financial Research (OFR) Departemen Keuangan AS yang mencakup tiga segmen repo tersentralisasi AS (Cleared Bilateral DVP, General Collateral Finance GCF, dan Tri-Party), alokasi aset Money Market Fund (MMF) AS beserta repo tersponsor FICC, dan indeks harian OFR Financial Stress Index (FSI) yang tersusun dari 5 kategori aditif (kredit, valuasi ekuitas, aset aman, pendanaan, dan volatilitas).

## Formula & Spesifikasi

$$
Spread_{GCF-Tri} = r_{GCF} - r_{TriParty} \quad \cdot \quad Spread_{DVP-SOFR} = r_{DVP} - SOFR \quad \cdot \quad FSI_{Total} = \Sigma _{k=1}^{5} FSI_{k}
$$

## Landasan Analitik

Spread GCF minus Tri-Party mengukur premi intermediasi neraca antar-dealer ketika kapasitas kolateral mengetat (Copeland, Duffie & Yang, 2021). Pelacakan alokasi MMF ke repo tersponsor FICC mengukur elastisitas penyerapan pasokan Treasury non-bank saat penyangga ON RRP menyusut, sedangkan OFR FSI (Monin, 2019) menstandarkan 33 variabel pasar keuangan harian ke dalam 5 kategori aditif berpusat nol (disertai agregat regional AS, negara maju lainnya, dan pasar berkembang).

## Dampak Pasar

Pelebaran spread GCF − Tri-Party atau DVP − SOFR bersamaan dengan FSI positif (> 0) dan penipisan penyangga likuiditas MMF kerap mendahului deleveraging kolateral paksa pada US Treasury, ekuitas, dan kripto.

## Referensi

- Office of Financial Research (OFR), Short-Term Funding Monitor & US Money Market Fund Monitor
- Monin (2019), The OFR Financial Stress Index, Risks 7(1)
- Copeland, Duffie & Yang (2021), Reserves Were Not So Ample After All, NBER Working Paper 29090

## Model & Istilah Terkait

- **Spesifikasi Model**: [Lapis 1B & 2B: Daily Pulse & Shapley R²](/id/models/daily-pulse-shapley/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_plumbing)
