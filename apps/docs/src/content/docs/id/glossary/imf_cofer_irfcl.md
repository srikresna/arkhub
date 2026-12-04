---
title: "Porsi Cadangan Devisa IMF COFER & Emas Bank Sentral IRFCL"
description: "Dataset alokasi cadangan devisa kedaulatan International Monetary Fund (IMF) yang menggabungkan laporan kuartalan Currency Composition of Official Foreign Exchange Reserves (COFER, melacak porsi cadangan teralokasi USD, EUR, JPY, GBP, dan CNY) dengan data bulanan International Reserves and Foreign Currency Liquidity (IRFCL) atas kepemilikan emas fisik bank sentral dalam metrik ton di berbagai negara pembeli utama."
sidebar:
  label: "imf_cofer_irfcl"
---

- **Kode Istilah**: `imf_cofer_irfcl`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Dataset alokasi cadangan devisa kedaulatan International Monetary Fund (IMF) yang menggabungkan laporan kuartalan Currency Composition of Official Foreign Exchange Reserves (COFER, melacak porsi cadangan teralokasi USD, EUR, JPY, GBP, dan CNY) dengan data bulanan International Reserves and Foreign Currency Liquidity (IRFCL) atas kepemilikan emas fisik bank sentral dalam metrik ton di berbagai negara pembeli utama.

## Formula & Spesifikasi

$$
Share_{USD} = Reserves_{USD} / Reserves_{Allocated} \quad \cdot \quad \Delta Gold_{12M} = \Sigma _{c} (Gold_{c,t} - Gold_{c,t-12})
$$

## Landasan Analitik

Diversifikasi cadangan bank sentral berlangsung pada horizon struktural multi-tahun yang dipengaruhi risiko sanksi, lindung nilai neraca pembayaran, dan optimalisasi portofolio kedaulatan (Arslanalp, Eichengreen & Simpson-Bell, 2022). Pelacakan porsi mata uang COFER bersama tonase emas fisik IRFCL lintas Tiongkok, India, Polandia, dan bank sentral pasar berkembang lainnya mengukur akumulasi cadangan non-USD secara langsung dari laporan statistik resmi dengan memperhatikan basis valuasi emas per negara (MTM vs historical cost).

## Dampak Pasar

Penurunan bertahap porsi USD pada COFER bersamaan dengan akumulasi emas kedaulatan IRFCL lintas kuartal membentuk permintaan fisik struktural bagi XAUUSD yang mampu melepaskan harga emas dari korelasi tradisional terhadap yield riil AS.

## Referensi

- International Monetary Fund (IMF), Currency Composition of Official Foreign Exchange Reserves (COFER)
- International Monetary Fund (IMF), International Reserves and Foreign Currency Liquidity (IRFCL) SDMX 3.0
- Arslanalp, Eichengreen & Simpson-Bell (2022), The Stealth Erosion of Dollar Dominance and the Rise of Nontraditional Reserve Currencies, IMF Working Paper 22/58

## Model & Istilah Terkait

- **Spesifikasi Model**: [Musiman, Siklus GLI & Divergensi](/id/quant/seasonality-gli-divergence/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_global)
