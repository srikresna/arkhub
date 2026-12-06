---
title: "CORRA (Canadian Overnight Repo Rate Average · Bank of Canada)"
description: "Suku bunga acuan repo semalam bebas-risiko Kanada yang dihitung Bank of Canada dari transaksi repo Government of Canada (GoC) bertenor satu malam dan menggantikan CDOR sebagai jangkar kurva OIS CAD serta basis XCCY USDCAD."
sidebar:
  label: "corra_canada"
---

- **Kode Istilah**: `corra_canada`
- **Domain**: `macro`
- **Tahap Lapis**: `raw`

## Definisi

Suku bunga acuan repo semalam bebas-risiko Kanada yang dihitung Bank of Canada dari transaksi repo Government of Canada (GoC) bertenor satu malam dan menggantikan CDOR sebagai jangkar kurva OIS CAD serta basis XCCY USDCAD.

## Formula & Spesifikasi

$$
Basis\_CORRA = (CORRA_t - BoC\_Target_t) \times  100 bp
$$

## Landasan Analitik

Bank of Canada mempublikasikan CORRA secara harian melalui Valet API untuk mencerminkan biaya pendanaan repo GoC riil di pasar uang Toronto. Ketika CORRA terus diperdagangkan di atas target suku bunga BoC, hal itu menandakan pengetatan saldo penyelesaian perbankan Kanada dan memengaruhi biaya lindung nilai forward USDCAD.

## Dampak Pasar

Penyempitan selisih CORRA/GoC 2Y terhadap US SOFR/2Y mendukung penguatan CAD (USDCAD turun); tekanan repo CORRA yang melebar juga dapat memperdalam basis XCCY USDCAD negatif.

## Referensi

- Bank of Canada, CORRA Methodology & Valet Statistical API
- Du, Tepper & Verdelhan (2018), Deviations from Covered Interest Rate Parity, Journal of Finance 73(3)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja FX G8 & Bank Sentral (I-102)](/id/desks/g8-fx-central-banks/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
