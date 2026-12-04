---
title: "Keputusan Aktif & Arsip Superseded"
description: "Catatan audit keputusan aktif untuk model, kebijakan data, dan metodologi analitik beserta arsip item yang dihentikan atau ditolak."
---

## Keputusan Metodologi & Kebijakan Data Aktif

### I-083: Lapis 1B (Daily Policy & Liquidity Pulse), Lapis 2B (Exact Shapley R² + Fast Daily Bias 1–5D), OFR DVP Repo & Refresh Sesi London–NY

- **Tanggal**: `2026-12-03` · **Kategori**: `MODEL` · **Status**: `PARTIAL`

**Ringkasan:** Menambahkan umpan data resmi Tier-0 OFR Short-Term Funding Monitor (OFR:REPO_DVP_RATE & OFR:REPO_DVP_VOL), kolom offering_amt/total_accepted lelang Treasury + d5 FedWatch, dealer fails PDFTR-USTET, builder Lapis 1B (Daily Policy Pulse + Jarociński–Karadi shock 60h & Daily Liquidity Plumbing + conditional 5bd cash-drain), builder Lapis 2B (Exact Shapley R² D=0 + EWMA beta 18h dengan lag-0 DXY & eksklusi own-vol, terpisah dari Fast Daily Bias 1–5D + mesin backtest PIT), refresh periodik sesi London–NY di jadwal pembaruan data pasar otomatis, serta UI Terminal MACRO/IMPACT & glosarium bilingual.

**Rasional:** Menjembatani gap responsivitas harian antara Kompas Utama v2 (bulanan/mingguan, model Kompas 6-Pilar tetap terkunci) dan eksekusi swing 1–5 hari tanpa mengembalikan tabel intraday/playbook yang telah dihapus.

**Bukti Verifikasi:** Validasi model dan uji konsistensi lulus; menunggu kelengkapan histori OFR dan verifikasi kalibrasi PIT live.

### I-078: Layer Risiko PIT Kripto (RQ-03), Overlay Defensif Logam (RQ-02), Penundaan verifikasi kualitas & Penolakan HMM (RQ-05)

- **Tanggal**: `2026-12-02` · **Kategori**: `MODEL` · **Status**: `FIXED`

**Ringkasan:** Menerapkan crypto_risk_context (vol 20h √252, target vol 40%, veto Pilar F ≤ −0,5 / G3 < −$150B, HEADWIND = kas/short ≤ 0,25×, penjagaan nilai tidak valid) pada BTCUSD/ETHUSD dan metals_regime_context (DEFLATION ∨ EBP ≥ +0,50, bobot model Kompas 6-Pilar utuh, etf_flow/pboc_gold ditahan ≥ 12 bulan) pada XAUUSD/XAGUSD di model Matriks IMPACT & antarmuka terminal; menyelesaikan uji PIT OOS RQ-05 3-state GaussianHMM (2010–2026) yang ditolak untuk produksi.

**Rasional:** Memangkas MaxDD kripto dari 85–87% ke 30–45% tanpa merusak Sharpe, menjaga posisi defensif logam mulia tanpa overfit timer G3, menghapus 430 kB verifikasi kualitas dari beban awal IMPACT, serta menutup antrean riset HMM secara jujur berdasarkan bukti PIT.

**Bukti Verifikasi:** Seluruh rangkaian validasi backtest PIT dan lineage lulus; snapshot live watch.srikresna.tech terverifikasi.

### I-075: Kalibrasi Empiris Bobot & Guard Asimetris 14 Aset IMPACT

- **Tanggal**: `2026-12-02` · **Kategori**: `MODEL` · **Status**: `FIXED`

**Ringkasan:** Menerapkan hasil backtest PIT 1973–2026 ke model Matriks IMPACT: menaikkan driver ber-edge terkonfirmasi (g4_liquidity, vxn_ratio, yield_diff_2y_*, cme_options_pcr, cnn_fg, xccy_basis, broad_usd), menambah fed_fcig 3M impulse di kripto, mengubah fed_ebp & vix_term menjadi guard asimetris, dan mencabut driver noise (macro_regime linear di INDICES/CRYPTO, real_yield & vix_term di CRYPTO).

**Rasional:** 10 aset target utama melonjak serentak pada Sharpe & IC 20d (mis. NQ1 +0,727→+0,889, ETHUSD +0,548→+0,874, EURUSD +0,076→+0,263 MaxDD 31%→16%). Trade-off jujur: YM1 turun dari +0,418 ke +0,254 karena pencabutan bias selalu-long fed_ebp/macro_regime, meski IC peringkatnya naik (+0,014→+0,039).

**Bukti Verifikasi:** Seluruh verifikasi konsistensi kalibrasi PIT lulus, PIT parity verified, live arsip analitik matriks IMPACT verified 2026-12-02 07:54 UTC.

### I-074: Mesin Backtest As-Of Anti Look-Ahead Bias (1973–2026)

- **Tanggal**: `2026-12-02` · **Kategori**: `MODEL` · **Status**: `FIXED`

**Ringkasan:** Membangun kerangka backtest PIT (mode read-only) dengan strict as-of join atas 52.835 observasi first-print ALFRED dan 201.422 observasi ber-jadwal jeda publikasi resmi, uji Newey-West HAC, circular block bootstrap 500×, non-overlapping subsample, Benjamini-Hochberg FDR, drop-one ablation, dan uji eksekusi D=0 vs D+1.

**Rasional:** Mencegah keputusan bobot berbasis intuisi atau backtest yang bocor revisi data. Menjadi fondasi bukti kuantitatif seluruh kalibrasi I-075.

**Bukti Verifikasi:** Seluruh verifikasi PIT lulus; arsip historis terverifikasi audited 1973-01-01..2026-12-01 (13,535 business days).

### I-073: Ekspansi Dataset Institusi Fase 1 & Fase 2 (Tier-0 Bank Sentral)

- **Tanggal**: `2026-12-02` · **Kategori**: `DATA_POLICY` · **Status**: `FIXED`

**Ringkasan:** Menghubungkan seluruh tabel Fase 1 yang sudah dipanen (Breadth, CVOL, CME Options, ESI, Earnings, SOMA, PBoC/TIC, XCCY, Fed Communications) serta menambahkan 21 seri Tier-0 baru (Fed Board EBP & FCI-G, BoE IADB/GLC, BoJ/MOF, ECB 2Y, BIS Credit Gap, CBOE SKEW, MOVE, G3 USD Liquidity).

**Rasional:** Memperdalam jangkauan makro global lintas bank sentral dari sumber resmi gratis dan menggantikan dependensi vendor untuk BoE policy rate.

**Bukti Verifikasi:** 119,713 historical rows landed (21/21 series, 0 empty); live watch.srikresna.tech verified.

### I-072: Pivot EOD-First, Kompas Utama v2 & Penghapusan Playbook Intraday

- **Tanggal**: `2026-12-01` · **Kategori**: `PRODUCT` · **Status**: `FIXED`

**Ringkasan:** Menghapus mesin sinyal entry/SL/TP intraday (Playbook & bar 5m), memusatkan produk pada analisis swing trading EOD-first melalui Kompas Utama v2 (A–F + Dalio v2), kurva Treasury 13-tenor, dan Skor Konteks IMPACT 14 aset.

**Rasional:** Forensik I-036/I-037/I-043 membuktikan feed futures intraday FMP mengalami delay struktural ~600 detik dan sinyal entry 5m berisiko tinggi menimbulkan ilusi eksekusi. Nilai unggul sistem berada pada sintesis makro & aliran institusi EOD-first.

**Bukti Verifikasi:** 4 legacy arsip historis tables & 2 arsip analitik tables cleanly dropped; live freshness 17/19 FRESH.

### I-071: Koreksi Semantik Tanda Pilar C: Deviasi Absolut |π − 2%|

- **Tanggal**: `2026-11-30` · **Kategori**: `MODEL` · **Status**: `FIXED`

**Ringkasan:** Mengubah tanda Pilar C dari +zscore(YoY) menjadi −zscore(|π − 2%|) sehingga inflasi yang melonjak jauh di atas 2% (maupun deflasi di bawah 2%) menekan Regime Score ke arah RISK-OFF, bukan mendorong RISK-ON secara keliru.

**Rasional:** Di rezim CPI ≥ 2% identik dengan −zscore(YoY), sementara di krisis deflasi (2009/2020) tetap jujur menilai ketidakstabilan negatif tanpa false positive.

**Bukti Verifikasi:** Seluruh verifikasi semantik tanda Pilar C lulus; live C Inflation REACCEL(high) shifted honestly from +0.3896 to −0.3896.

### D-032: Kebijakan Sampel HY OAS 3 Tahun (Batas Lisensi ICE di FRED)

- **Tanggal**: `2026-10-28` · **Kategori**: `DATA_POLICY` · **Status**: `ACTIVE POLICY`

**Ringkasan:** Menerima batas lisensi ICE pada FRED:BAMLH0A0HYM2 (riwayat mulai 2023-08-29, z/persentil 756 hari) dan menolak cakupan historis VIX berlebih yang tidak memperpanjang overlap; memakai ANFCI + CMDI (2005+) + FEDBOARD:EBP (1973+) untuk kedalaman stres kredit jangka panjang.

**Rasional:** Menghindari klaim palsu tentang stres kredit dari sampel 3 tahun tanpa krisis (HY OAS 2023–2026 hanya 2,59–4,61%, jauh dari GFC 21,8%).

**Bukti Verifikasi:** Pillar F upgraded to ANFCI + CMDI + VIX/VXV; EBP dilengkapi historisnya to 1973.

### D-004: Penetapan Ambang Peringatan Dini Inflasi 3,0% (parameter model aktif)

- **Tanggal**: `2026-09-29` · **Kategori**: `MODEL` · **Status**: `ACTIVE POLICY`

**Ringkasan:** Sweep as-of pada 261 bulan first-print CPI (2005–2026) menguji 2,5% (39 episode), 3,0% (36 episode, median 3 bulan), dan 3,5% (31 episode, median 2 bulan). Tata Kelola menetapkan 3,0% sebagai baseline operasional.

**Rasional:** Memberi jeda peringatan dini yang bermakna di atas mandat 2% sebelum menyentuh ambang kerusakan riil 5% Neville–Harvey tanpa terlalu bising.

**Bukti Verifikasi:** 261-month audit historis menyeluruh documented in spesifikasi metodologi D-004.

### D-005: Ingesti Vintage First-Print ALFRED untuk 9 Seri Makro Kelas A

- **Tanggal**: `2026-10-02` · **Kategori**: `DATA_POLICY` · **Status**: `FIXED`

**Ringkasan:** Mengumpulkan rilis pertama historis (vintage rilis pertama + waktu rilis resmi resmi, 1990–2026) untuk PAYEMS, UNRATE, CPIAUCSL, CPILFESL, PCEPILFE, INDPRO, RSAFS, ICSA, dan M2SL agar backtest melihat angka persis yang diketahui pasar pada hari rilis.

**Rasional:** Data makro AS sering direvisi berbulan-bulan kemudian; tanpa vintage first-print, backtest makro mengandung look-ahead bias.

**Bukti Verifikasi:** 52,835 first-print observations active in PIT backtest engine.

### D-026: Deduplikasi Harga Multi-Source (seri harga terdeduplikasi)

- **Tanggal**: `2026-09-27` · **Kategori**: `DATA_POLICY` · **Status**: `FIXED`

**Ringkasan:** Menyimpan harga EOD dari FMP, EODHD, dan Yahoo secara paralel untuk cross-validation, lalu mendeterminisasi pembacaan lewat urutan prioritas deterministik berbasis prioritas provider serta eksklusi catatan anomali terkarantina.

**Rasional:** Mencegah penghitungan return ganda sekaligus menjaga kemampuan failover jika satu vendor rusak atau berhenti memperbarui.

**Bukti Verifikasi:** Enforced across model Matriks IMPACT, kerangka backtest PIT, and seri harga terdeduplikasi view.

### D-023: Penjedaian Pengiriman Daily Brief Telegram (Data-First & Terminal-First)

- **Tanggal**: `2026-09-27` · **Kategori**: `PRODUCT` · **Status**: `ACTIVE POLICY`

**Ringkasan:** Pengiriman satu arah Daily Brief Telegram lawas tetap dijeda sementara pengumpulan data, pemantauan anomali, publikasi web terminal, serta Aturan Notifikasi Kustom (In-App, Telegram, & Discord) dan hitung mundur acara otomatis berjalan aktif.

**Rasional:** Memusatkan analisis harian pada web terminal provenance L1→L4 interaktif sekaligus mengganti siaran statis dengan Aturan Notifikasi Kustom yang terarah untuk perubahan rezim, penembusan ambang, dan katalis makro terjadwal.

**Bukti Verifikasi:** Active policy in spesifikasi metodologi.

### A-013: Pemisahan Substrate Analitik Append-Only vs Retensi Umpan Mentah Berfrekuensi Tinggi

- **Tanggal**: `2026-10-27` · **Kategori**: `DATA_POLICY` · **Status**: `FIXED`

**Ringkasan:** Mengklarifikasi bahwa observasi historis, arsip harga harian, events, sinyal terhitung, dan intelijen berita pasar bersifat append-only permanen, sedangkan tabel catatan umpan mentah volume tinggi (GDELT, market_news mentah, riwayat pembaruan sumber, orderbook) dipangkas terjadwal dengan opsi arsip arsip historis terkompresi (opsi arsip historis).

**Rasional:** Menjaga auditabilitas angka analitik 100% permanen sekaligus mencegah pembengkakan disk dari puluhan juta baris umpan mentah.

**Bukti Verifikasi:** Documented in spesifikasi metodologi; intelijen berita pasar protected from cascade delete in I-068.

## Arsip Superseded & Ditolak

### I-072-ARCHIVE: Arsip Era Playbook Intraday, AMT Multi-Anchor & LuxAlgo Trackers

- **Tanggal**: `2026-12-01` · **Status**: `ARCHIVED / SUPERSEDED (I-072)`

Dokumen riset era lama (catatan intraday dan multi-anchor terdahulu) dan 4 tabel arsip historis intraday/playbook resmi diarsipkan setelah pivot EOD-first (I-072). Disimpan sebagai sejarah desain agar tidak membingungkan pengguna sistem aktif.

### I-073-QUSN628BIS: Penolakan FRED:QUSN628BIS (Ternyata Indeks Harga Rumah, Bukan Credit Gap)

- **Tanggal**: `2026-12-02` · **Status**: `REJECTED / REPLACED (I-073)`

Verifikasi silang Fase 2 menemukan bahwa kode FRED:QUSN628BIS sebenarnya adalah Residential Property Prices AS, bukan BIS Credit-to-GDP Gap. Seri tersebut ditolak dan sistem langsung memanen CSV resmi Bank for International Settlements (GLOBAL:BIS_CREDIT_GAP_US).

### I-073-EODHD-BOE: Migrasi Suku Bunga BoE: EODHD:POLICY_BOE → GLOBAL:POLICY_BOE (BoE IADB Resmi)

- **Tanggal**: `2026-12-02` · **Status**: `SUPERSEDED (I-073)`

Menggantikan feed vendor pihak ketiga EODHD dengan Bank of England Interactive Statistical Database (IADB) resmi Tier-0 untuk akurasi histori dan eliminasi ketergantungan vendor.
