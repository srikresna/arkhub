---
title: "Kapasitas Neraca UST Primary Dealer NY Fed & Settlement Fails"
description: "Telemetri mingguan FR 2004 Federal Reserve Bank of New York yang melacak posisi bersih outright US Treasury Primary Dealer (kupon, T-bill, TIPS, dan FRN), volume pembiayaan Treasury bruto, serta kegagalan penyelesaian pengiriman Treasury (settlement fails) untuk mendiagnosis kemacetan intermediasi broker-dealer di bawah batasan neraca Supplementary Leverage Ratio (SLR)."
sidebar:
  label: "primary_dealer_capacity"
---

- **Kode Istilah**: `primary_dealer_capacity`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Telemetri mingguan FR 2004 Federal Reserve Bank of New York yang melacak posisi bersih outright US Treasury Primary Dealer (kupon, T-bill, TIPS, dan FRN), volume pembiayaan Treasury bruto, serta kegagalan penyelesaian pengiriman Treasury (settlement fails) untuk mendiagnosis kemacetan intermediasi broker-dealer di bawah batasan neraca Supplementary Leverage Ratio (SLR).

## Formula & Spesifikasi

$$
z_{Dealer} = (NetUST_{t} - \mu _{156w}) / \sigma _{156w} \quad \cdot \quad FailsRatio = Fails_{UST} / (Financing_{UST} + \varepsilon)
$$

## Landasan Analitik

Di bawah ketentuan rasio modal dan leverage pasca-2008 (Duffie, 2020; He, Nagel & Song, 2022), primary dealer menampung lonjakan penerbitan Treasury di atas neraca yang terbatas sebelum mendistribusikan durasi ke investor akhir. Inventori kupon bersih yang tinggi disertai lonjakan settlement fails menandakan kelangkaan kolateral khusus atau kejenuhan ruang neraca yang mengganggu likuiditas pasar Treasury.

## Dampak Pasar

Kejenuhan inventori dealer (z > +1,5σ) bersamaan dengan lonjakan settlement fails memperbesar risiko tail pada lelang Treasury, melebarkan spread swap, menaikkan volatilitas obligasi MOVE, dan memperketat kondisi keuangan lintas aset risiko.

## Referensi

- Federal Reserve Bank of New York, FR 2004 Primary Dealer Statistics
- Duffie (2020), Still the World's Safe Haven? Redesigning the US Treasury Market After the COVID-19 Crisis, Brookings Hutchins Center
- He, Nagel & Song (2022), Treasury Inconvenience Yields During the COVID-19 Crisis, Journal of Financial Economics 143(1)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Lapis 1B & 2B: Daily Pulse & Shapley R²](/id/models/daily-pulse-shapley/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_fiscal)
