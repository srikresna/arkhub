---
title: "Kurva Yield Sovereign G10, Carry Spread & Harga Properti Riil BIS"
description: "Memantau imbal hasil obligasi pemerintah tenor 2Y dan 10Y lintas ekonomi G10 (AS, Jerman, Jepang, Inggris, Australia, Kanada, Swiss, Italia, Prancis), selisih carry 2Y/10Y (termasuk US−AU dan US−CA), serta pertumbuhan tahunan harga properti riil BIS."
sidebar:
  label: "global_sovereign_yields"
---

- **Kode Istilah**: `global_sovereign_yields`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Memantau imbal hasil obligasi pemerintah tenor 2Y dan 10Y lintas ekonomi G10 (AS, Jerman, Jepang, Inggris, Australia, Kanada, Swiss, Italia, Prancis), selisih carry 2Y/10Y (termasuk US−AU dan US−CA), serta pertumbuhan tahunan harga properti riil BIS.

## Formula & Spesifikasi

$$
Spread\_bp = (Yield\_A - Yield\_B) \times  100 \quad \cdot \quad z\_60d = (Spread_t - \mu_{60d}) / \sigma_{60d}
$$

## Landasan Analitik

Perbedaan imbal hasil antar-obligasi negara G10 menggerakkan arus modal carry FX, transmisi kebijakan moneter lintas negara, dan biaya pendanaan global. Menggabungkan spread 2Y (US−AU untuk AUDUSD, US−CA untuk USDCAD) bersama spread 10Y (US−DE, US−JP, US−UK, BTP−Bund, OAT−Bund) serta harga properti riil BIS mengukur kanal suku bunga hingga sektor perumahan lintas siklus.

## Dampak Pasar

Pelebaran spread yield 2Y AS terhadap Australia atau Kanada mendorong pelemahan AUDUSD dan penguatan USDCAD; kontraksi harga properti riil BIS menandakan tekanan transmisi suku bunga ketat pada neraca rumah tangga.

## Referensi

- Clarida & Waldman (2008, NBER: Is Bad News About Inflation Good News for the Exchange Rate?)
- Bank for International Settlements (BIS) Selected Residential Property Prices Statistics

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_rates)
