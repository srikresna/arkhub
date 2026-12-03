---
title: "Jebakan Data & Batasan Operasional"
description: "Daftar jebakan data terdokumentasi, pemotongan lisensi, konvensi kutipan futures terbalik, dan peringatan kematangan sampel."
---

## Pemotongan Lisensi 3 Tahun pada FRED HY OAS (D-032)

:::caution[ID: trap_hy_oas_3y · Tingkat: HIGH]
FRED:BAMLH0A0HYM2 hanya menyimpan 3 tahun terakhir (~2023-08 ke kini) akibat batas lisensi ICE BofA dan tidak memuat episode krisis kredit (GFC/COVID). Sistem menutup celah ini memakai ANFCI + CMDI (2005+) di Pilar F dan FEDBOARD:EBP (1973+) di IMPACT.
:::

## Konvensi Terbalik JPVL CME Futures (JPY/USD) vs Spot USDJPY

:::caution[ID: trap_jpvl_inversion · Tingkat: HIGH]
Kontrak futures Yen CME (6J) dan indeks volatilitasnya (JPVL) dikutip sebagai JPY/USD (kebalikan spot USDJPY). Put skew pada JPVL berarti pasar memproteksi pelemahan Yen (= bullish USDJPY). model Matriks IMPACT membalik tanda JPVL secara eksplisit (terverifikasi secara konsisten).
:::

## Kematangan Sampel Kohort Overlap Fase 1+2 (Baru ~3 Bulan)

:::caution[ID: trap_overlap_maturity · Tingkat: HIGH]
Seri Fase 1 (CVOL, CME Options, Breadth, FINRA Short) baru aktif serentak sejak 2026-09-02 (n=61 hari kerja; 20d n=41, 60d n=1). Sharpe ekstrem (+4 s.d. +7) pada jendela 3 bulan mencerminkan keselarasan satu rezim dan BUKAN bukti multi-dekade.
:::

## Maximum Drawdown Struktural Kripto 82–85% Tanpa Skala Risiko (RQ-03 Aktif)

:::caution[ID: trap_crypto_maxdd · Tingkat: HIGH]
Kalibrasi I-075 menaikkan Sharpe 5d BTCUSD ke +1,24 dan ETHUSD ke +1,19, namun volatilitas bawaan kripto membuat MaxDD tanpa volatility-scaled sizing masih 82–85% (dipicu kaki SHORT simetris). Layer PIT crypto_risk_context (RQ-03: vol 20h √252, target vol 40%, veto Pilar F ≤ −0,5 / G3 < −$150B, HEADWIND = kas/short ≤ 0,25×) kini aktif di IMPACT dan memangkas MaxDD historis ke 30–45%.
:::

## Duplikasi Harian Disengaja pada histori harga instrumen (D-026)

:::note[ID: trap_multi_source_prices · Tingkat: MEDIUM]
Tabel histori harga instrumen sengaja menyimpan baris harian dari FMP, EODHD, dan Yahoo secara paralel untuk cross-validation. Setiap kueri analisis wajib memfilter sumber atau memakai view histori harga bersih.
:::

## Jeda Alami Rilis Bulanan Stok Tembaga LME (M+1)

:::note[ID: trap_lme_delay · Tingkat: MEDIUM]
Berkas stok off-warrant bulanan LME untuk bulan berjalan secara resmi baru diterbitkan pada awal bulan berikutnya (bukan gangguan sumber data). Ambang freshness watcher diberi override khusus (I-065).
:::

## Kompas Utama Risk-On/Off Tidak Searah untuk Emas (XAUUSD)

:::note[ID: trap_xauusd_kompas · Tingkat: MEDIUM]
Backtest 1979–2026 menunjukkan memakai Kompas Utama langsung untuk XAUUSD menghasilkan Sharpe −0,08 karena emas reli baik saat perlambatan ekonomi (Pilar D negatif) maupun saat dolar/likuiditas longgar.
:::
