---
title: "Pelacak Arus 30 ETF Lintas Aset, Konsentrasi Top-10 & Kalibrasi Bayangan SLV"
description: "Memantau dana kelolaan (AUM), NAB, arus kas harian dan 5-harian pada 30 ETF makro utama lintas kelas aset, bobot konsentrasi 10 saham terbesar pada SPY dan QQQ, serta status kalibrasi bayangan 14 hari seri SLV."
sidebar:
  label: "etf_concentration_flows"
---

- **Kode Istilah**: `etf_concentration_flows`
- **Domain**: `etf_flows`
- **Tahap Lapis**: `local`

## Definisi

Memantau dana kelolaan (AUM), NAB, arus kas harian dan 5-harian pada 30 ETF makro utama lintas kelas aset, bobot konsentrasi 10 saham terbesar pada SPY dan QQQ, serta status kalibrasi bayangan 14 hari seri SLV.

## Formula & Spesifikasi

$$
Flow\_1d\_USD \approx  \Delta Shares\_Outstanding \times  NAV \quad \cdot \quad Top10\_Share = \Sigma _{i=1..10} Weight_i(\%)
$$

## Landasan Analitik

Perubahan jumlah unit beredar (shares outstanding) dikalikan NAV mengukur arus masuk atau keluar pasar primer secara objektif lintas ekuitas, obligasi Treasury, kredit, komoditas, dan kripto. Bobot Top-10 SPY/QQQ mengukur risiko konsentrasi indeks pada segelintir emiten mega-cap, sedangkan kalibrasi bayangan 14 hari SLV memverifikasi deviasi arus terhadap sumber trust fisik sebelum aktivasi penuh.

## Dampak Pasar

Arus masuk 5-harian yang luas ke ETF ekuitas, kredit, dan logam menopang tren risk-on; konsentrasi Top-10 yang sangat tinggi memperbesar sensitivitas ES1/NQ1 terhadap kejutan laba emiten mega-cap.

## Referensi

- ICI & SEC ETF Primary-Market Creation/Redemption Reporting Standards
- S&P 500 & Nasdaq-100 Index Concentration Analytics

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`etf_flows`](/id/glossary/etf_flows/) · [`etf_issuers_legend`](/id/glossary/etf_issuers_legend/) · [`sovereign_physical_flows`](/id/glossary/sovereign_physical_flows/) · [`ofac_shadow_fleet`](/id/glossary/ofac_shadow_fleet/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_etf)
