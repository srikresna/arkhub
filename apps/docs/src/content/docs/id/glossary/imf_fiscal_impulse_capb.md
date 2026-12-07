---
title: "Impuls Fiskal IMF & Cyclically Adjusted Primary Balance (CAPB)"
description: "Mengukur stimulus atau konsolidasi fiskal diskresioner tahunan pada 10 ekonomi maju utama menggunakan negatif perubahan Cyclically Adjusted Primary Balance IMF World Economic Outlook (−ΔCAPB), dengan pemisahan PIT ketat antara realisasi historis dan proyeksi tahun depan."
sidebar:
  label: "imf_fiscal_impulse_capb"
---

- **Kode Istilah**: `imf_fiscal_impulse_capb`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Mengukur stimulus atau konsolidasi fiskal diskresioner tahunan pada 10 ekonomi maju utama (`USA`, `DEU`, `FRA`, `ITA`, `GBR`, `JPN`, `CAN`, `AUS`, `CHE`, `NZL`) menggunakan negatif perubahan Cyclically Adjusted Primary Balance IMF World Economic Outlook (`-ΔCAPB`, `GGCBP_G01_PGDP_PT`), dengan pemisahan PIT ketat antara realisasi historis (`<= 2026`) dan proyeksi tahun berikutnya (`2027F`).

## Formula & Spesifikasi

$$
\begin{aligned}
\text{Fiscal Impulse}_t &= -\bigl(\text{CAPB}_t - \text{CAPB}_{t-1}\bigr) \\
\text{IntBurden}_t &= \max\!\left(0,\; \text{PrimaryBalance}_t - \text{FiscalBalance}_t\right)
\end{aligned}
$$

## Landasan Analitik

Defisit anggaran utama berfluktuasi secara otomatis mengikuti siklus bisnis karena penerimaan pajak turun dan belanja transfer naik saat perlambatan. Mengikuti Blanchard (1990) dan IMF Fiscal Monitor, mengeluarkan komponen siklus output dan beban bunga bersih menghasilkan CAPB (`% PDB potensial`). Negatif dari perubahan tahunannya memisahkan dorongan kebijakan aktif: impuls positif (`>= +0,35 pp`) menandakan stimulus `EXPANSIONARY`, sedangkan impuls negatif (`<= -0,35 pp`) menandakan `CONSOLIDATION`. Auerbach & Gorodnichenko (2012) membuktikan multiplier output fiskal bergantung pada fase siklus dan jauh lebih besar saat resesi dibandingkan saat ekonomi penuh.

## Dampak Pasar

Impuls fiskal AS positif yang melebar terhadap rekan G7 (`us_minus_g7_impulse_pp > 0`) di tengah pasar tenaga kerja ketat menopang permintaan nominal, mengangkat yield riil dan ACM term premium, serta membatasi ruang pelonggaran bank sentral; konsolidasi serentak meredakan tekanan pasokan obligasi tenor panjang.

## Referensi

- Blanchard, O. (1990), Suggestions for a New Set of Fiscal Indicators, OECD Economics Department Working Papers No. 79
- Auerbach, A. J. & Gorodnichenko, Y. (2012), Measuring the Output Responses to Fiscal Policy, AEJ: Economic Policy 4(2)
- International Monetary Fund (IMF), World Economic Outlook & Fiscal Monitor DataMapper API (`GGCBP_G01_PGDP_PT`)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kerangka Makro (I-106): Rotasi Sektor, Divergensi Fiskal G8 & Dollar Smile](/id/models/macro-frameworks-i106/)
- **Istilah Glosarium Terkait**: [`twin_deficits_g8`](/id/glossary/twin_deficits_g8/) · [`acm_term_premium`](/id/glossary/acm_term_premium/) · [`net_liquidity`](/id/glossary/net_liquidity/) · [`pillar_e`](/id/glossary/pillar_e/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_fiscal)
