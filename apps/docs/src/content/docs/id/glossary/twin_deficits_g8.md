---
title: "Defisit Kembar G8 & Divergensi Fiskal Kedaulatan"
description: "Menggabungkan keseimbangan fiskal pemerintah umum (GGXCNL_NGDP) dan transaksi berjalan eksternal (BCA_NGDPD) bersama kecepatan utang bruto 3 tahun (GGXWDG_NGDP) pada 10 ekonomi utama untuk memantau kerentanan pendanaan eksternal dan divergensi fiskal AS vs G7."
sidebar:
  label: "twin_deficits_g8"
---

- **Kode Istilah**: `twin_deficits_g8`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Menggabungkan keseimbangan fiskal pemerintah umum (`GGXCNL_NGDP`) dan keseimbangan transaksi berjalan eksternal (`BCA_NGDPD`) bersama perubahan stok utang bruto 3 tahun (`GGXWDG_NGDP`) pada 10 ekonomi maju utama (`USA`, `DEU`, `FRA`, `ITA`, `GBR`, `JPN`, `CAN`, `AUS`, `CHE`, `NZL`) untuk menilai tekanan pendanaan negara dan divergensi fiskal AS vs G7 (`DISPLAY_ONLY`).

## Formula & Spesifikasi

$$
\begin{aligned}
\text{TwinBalance}_t &= \text{FiscalBalance}_t + \text{CurrentAccount}_t \\
\Delta \text{Debt}_{3Y,t} &= \text{GrossDebt}_t - \text{GrossDebt}_{t-3}
\end{aligned}
$$

## Landasan Analitik

Corsetti & Müller (2006) membuktikan bahwa ekspansi fiskal persisten pada ekonomi terbuka merambat ke pelebaran defisit transaksi berjalan, kenaikan suku bunga riil jangka panjang, dan premi risiko kedaulatan ketika tabungan swasta tidak mengimbangi pinjaman publik. Membandingkan `TwinBalance` dan akumulasi utang 3 tahun lintas negara G8 dan inti Zona Euro memisahkan mata uang negara surplus yang mendanai diri sendiri (`CHE`, `JPN`, `DEU`) dari peminjam defisit kembar (`USA`, `GBR`, `NZL`).

## Dampak Pasar

Defisit kembar yang dalam disertai akselerasi rasio utang bruto 3 tahun meningkatkan kepekaan pasar terhadap arus modal asing: kurva obligasi tenor panjang cenderung mencuram karena tekanan pasokan lelang, dan nilai tukar menjadi rentan apabila carry suku bunga domestik berhenti mengompensasi investor global.

## Referensi

- Corsetti, G. & Müller, G. J. (2006), Twin Deficits: Squaring Theory, Evidence and Common Sense, Economic Policy 21(48)
- Auerbach, A. J. & Gorodnichenko, Y. (2012), Measuring the Output Responses to Fiscal Policy, AEJ: Economic Policy 4(2)
- International Monetary Fund (IMF), World Economic Outlook DataMapper API (`GGXCNL_NGDP`, `GGXWDG_NGDP`, `BCA_NGDPD`)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kerangka Makro (I-106): Rotasi Sektor, Divergensi Fiskal G8 & Dollar Smile](/id/models/macro-frameworks-i106/)
- **Istilah Glosarium Terkait**: [`imf_fiscal_impulse_capb`](/id/glossary/imf_fiscal_impulse_capb/) · [`acm_term_premium`](/id/glossary/acm_term_premium/) · [`china_credit_impulse`](/id/glossary/china_credit_impulse/) · [`dollar_smile_theory`](/id/glossary/dollar_smile_theory/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_fiscal)
