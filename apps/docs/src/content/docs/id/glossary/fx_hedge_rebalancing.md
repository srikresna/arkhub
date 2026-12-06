---
title: "BIS Bulletin 105 FX Hedge-Ratio Rebalancing"
description: "Diagnostik aliran valuta asing institusional berbasis BIS Bulletin 105 yang memisahkan pergerakan Dolar AS yang didorong selisih suku bunga (RATE_DRIVEN) dari aksi lindung nilai portofolio asing (HEDGE_REBALANCING) menggunakan keranjang spread 2Y ICE, VIX, dan basis cross-currency EUR/USD eksak."
sidebar:
  label: "fx_hedge_rebalancing"
---

- **Kode Istilah**: `fx_hedge_rebalancing`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Diagnostik aliran valuta asing institusional berbasis BIS Bulletin 105 yang memisahkan pergerakan Dolar AS yang didorong selisih suku bunga (RATE_DRIVEN) dari aksi lindung nilai portofolio asing (HEDGE_REBALANCING) menggunakan keranjang spread 2Y ICE, VIX, dan basis cross-currency EUR/USD eksak.

## Formula & Spesifikasi

$$
Spread\_2Y\_ICE = 0.693\cdot (US2Y-DE2Y) + 0.164\cdot (US2Y-JP2Y) + 0.143\cdot (US2Y-UK2Y) \quad \cdot \quad b\_CIP = ((((1 + r\_US\cdot \tau )\cdot S / F) - 1)/\tau  - r\_EU)\cdot 10000
$$

## Landasan Analitik

Riset BIS (2025) menunjukkan bahwa pada episode lonjakan volatilitas ekuitas AS atau pelemahan dolar di tengah spread suku bunga AS yang tetap tinggi, investor institusi non-AS (dana pensiun dan asuransi) menaikkan rasio lindung nilai FX melalui forward jual USD. Perhitungan basis CIP eksak memastikan kelangkaan pendanaan dolar lepas pantai terbaca dengan tanda yang benar.

## Dampak Pasar

Status HEDGE_REBALANCING memperingatkan bahwa pelemahan DXY dapat berlanjut melampaui apa yang disiratkan selisih suku bunga 2Y semata, sementara RATE_DRIVEN menegaskan kembali dominasi carry tradisional.

## Referensi

- BIS Bulletin No. 105 (2025), Dollar Weakness and FX Hedging Flows
- Du, Tepper & Verdelhan (2018), Deviations from Covered Interest Rate Parity, Journal of Finance

## Model & Istilah Terkait

- **Spesifikasi Model**: [Diagnostik Struktural (BSADF & BIS-105)](/id/quant/diagnostics-2025/)
- **Istilah Glosarium Terkait**: [`meucci_pca_neff`](/id/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/id/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/id/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/id/glossary/nelson_siegel_fx_curve/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)
