---
title: "Meja Plumbing Treasury, Neraca Dealer & Permukaan Volatilitas"
description: "Meja institusional khusus yang memantau pendanaan repo bilateral DVP/GCF/Tri-Party OFR, inventori UST dan settlement fails Primary Dealer NY Fed, konveksitas ekor CBOE VVIX/COR1M, alokasi lelang Treasury, dan kerentanan basis-trade COT Suku Bunga."
sidebar:
  order: 1
---

**Meja Plumbing Treasury & Permukaan Volatilitas** menyatukan pipa pendanaan dolar AS grosir, kemacetan intermediasi broker-dealer, daya serap lelang obligasi pemerintah AS, serta konveksitas opsi ekuitas dan suku bunga dalam satu ruang kerja interaktif agar risiko deleveraging struktural terdeteksi sebelum aset risiko spot tertekan.

[Buka Meja Plumbing Treasury di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_plumbing)

## 1. Telemetri Inti & Seri Kanonik

| Blok Sinyal | Seri Kanonik | Peran Analitik |
|---|---|---|
| **Trio Repo Tersentralisasi OFR** | `OFR:REPO_DVP_RATE`, `OFR:REPO_GCF_RATE`, `OFR:REPO_TRI_RATE`, `OFR:MMF_REPO_FICC` | Mengukur kepadatan neraca antar-dealer (`GCF − Tri-Party`) dan biaya pendanaan leverage hedge fund (`DVP − SOFR`) |
| **OFR Financial Stress Index** | `OFR:FSI_TOTAL`, `OFR:FSI_CREDIT`, `OFR:FSI_FUNDING`, `OFR:FSI_VOLATILITY` | Komposit stres sistemik harian 33 variabel berpusat nol dalam 5 kategori aditif |
| **Primary Dealer NY Fed (FR 2004)** | `PD:UST_TOTAL_M`, `PD:UST_COUPONS_M`, `PD:UST_BILLS_M`, `PD:FAILS_DELIVER_M`, `PD:FAILS_RECEIVE_M` | Melacak penumpukan kupon dealer di bawah batasan leverage SLR serta kegagalan serah kolateral (jeda resmi 8 hari) |
| **Permukaan Volatilitas & Korelasi** | `CBOE:VVIX`, `CBOE:COR1M`, `CBOE:COR3M`, `CBOE:VIX1D`, `YAHOO:MOVE` | Memisahkan dispersi ekuitas selektif (`COR1M < COR3M`) dari rezim lindung nilai sistemik (`VVIX > 110`, inversi `COR1M`) |
| **Pasokan Fiskal & Lelang** | `FISCAL:MTS_BALANCE_FYTD`, `FISCAL:AUCTION_10Y_INDIRECT_PCT`, `FISCAL:AUCTION_30Y_DEALER_PCT` | Mengevaluasi tekanan penerbitan Treasury struktural dan serapan permintaan akhir pada lelang 10Y/30Y |
| **COT Suku Bunga & Basis-Trade** | `COT:ZT_Z3Y`, `COT:ZF_Z3Y`, `COT:ZN_Z3Y`, `COT:ZB_Z3Y`, `COT:UB_Z3Y` | Mengidentifikasi kepadatan short futures Treasury dana leverage yang rentan terhadap lonjakan repo atau margin MOVE |

## 2. Disiplin Basis-Trade Squeeze & Kalender Akhir Kuartal

Strategi arbitrage cash-futures Treasury berdaya ungkit tinggi bergantung pada kestabilan repo bilateral DVP dan volatilitas obligasi (`MOVE`) yang terkendali. Dua aturan operasional mencegah sinyal palsu di meja ini:

1. **Konfirmasi Konfluensi**: Kerentanan basis-trade sejati menuntut kepadatan simultan pada short futures Treasury Leveraged Funds (`z_3y <= −1,5` di beberapa tenor Treasury) bersamaan dengan pelebaran spread repo `DVP − SOFR` (`>= 15 bp`) atau penumpukan kupon Primary Dealer.
2. **Penanda Window-Dressing Akhir Kuartal & Tanggal Pajak**: Lonjakan sementara `DVP − SOFR` pada jendela pelaporan akhir kuartal (3 hari terakhir / 2 hari pertama tiap kuartal) atau tanggal setoran pajak federal AS (pertengahan April, Juni, September, Desember) diberi penanda kalender eksplisit agar penyesuaian neraca bank rutin tidak keliru dibaca sebagai kelangkaan cadangan struktural.

## 3. Referensi Terkait & Alat Live

- **Glosarium**: [`ofr_stfm_fsi`](/id/glossary/ofr_stfm_fsi/) · [`primary_dealer_capacity`](/id/glossary/primary_dealer_capacity/) · [`vvix_cor_vol`](/id/glossary/vvix_cor_vol/) · [`treasury_basis_trade_squeeze`](/id/glossary/treasury_basis_trade_squeeze/)
- **Workbench Quant**: [Musiman, GLI v2 & Divergensi](/id/quant/seasonality-gli-divergence/) · [Studi Peristiwa, Audit & Stress Lab](/id/quant/events-audit-stress/)
- **Terminal Live**: [Buka Meja Plumbing Treasury ↗](https://watch.srikresna.tech/?page=desk_plumbing)
