---
title: "Keputusan Aktif & Arsip Superseded"
description: "Catatan audit keputusan aktif (model, kebijakan data, produk, operasional) beserta arsip item yang dihentikan atau ditolak."
---

## Keputusan Aktif (I-* / D-* / A-* / O-*)

### I-083 — Lapis 1B (Daily Policy & Liquidity Pulse), Lapis 2B (Exact Shapley R² + Fast Daily Bias 1–5D), OFR DVP Repo & Refresh Sesi London–NY

- **Tanggal**: `2026-12-03` · **Kategori**: `MODEL` · **Status**: `PARTIAL` · **Commit**: `local-verified (pending prod deploy)`

**Ringkasan:** Menambahkan fetcher Tier-0 OFR Short-Term Funding Monitor (OFR:REPO_DVP_RATE & OFR:REPO_DVP_VOL), kolom offering_amt/total_accepted lelang Treasury + d5 FedWatch (migrasi v41), dealer fails PDFTR-USTET, builder Lapis 1B (Daily Policy Pulse + Jarociński–Karadi shock 60h & Daily Liquidity Plumbing + conditional 5bd cash-drain), builder Lapis 2B (Exact Shapley R² D=0 + EWMA beta 18h dengan lag-0 DXY & eksklusi own-vol, terpisah dari Fast Daily Bias 1–5D + mesin backtest PIT), refresh periodik sesi London–NY di daemon.py, serta UI Terminal MACRO/IMPACT & glosarium bilingual.

**Rasional:** Menjembatani gap responsivitas harian antara Kompas Utama v2 (bulanan/mingguan, pillars.py tetap terkunci) dan eksekusi swing 1–5 hari tanpa mengembalikan tabel intraday/playbook yang telah dihapus.

**Bukti Verifikasi:** Local unit tests (pytest/ruff/pyright/bun test/tsc/vite build) passed; awaiting server deploy, OFR backfill, and live production PIT calibration run.

### I-078 — Layer Risiko PIT Kripto (RQ-03), Overlay Defensif Logam (RQ-02), Penundaan Recharts & Penolakan HMM (RQ-05)

- **Tanggal**: `2026-12-02` · **Kategori**: `MODEL` · **Status**: `FIXED` · **Commit**: `5a29727 / 17af514 / d44bc7b / 0bc0eaa`

**Ringkasan:** Menerapkan crypto_risk_context (vol 20h √252, target vol 40%, veto Pilar F ≤ −0,5 / G3 < −$150B, HEADWIND = kas/short ≤ 0,25×, sanitasi NaN/Inf/≤0) pada BTCUSD/ETHUSD dan metals_regime_context (DEFLATION ∨ EBP ≥ +0,50, bobot pillars.py utuh, etf_flow/pboc_gold ditahan ≥ 12 bulan) pada XAUUSD/XAGUSD di asset_impact.py & ImpactWorkspace.tsx; mengganti sparkline 30h IMPACT dengan SVG inline bebas-distorsi (label HTML + non-scaling-stroke) sehingga vendor-recharts (430 kB) 100% ditunda dari tab default; menyelesaikan uji PIT OOS RQ-05 3-state GaussianHMM (2010–2026) yang ditolak untuk produksi.

**Rasional:** Memangkas MaxDD kripto dari 85–87% ke 30–45% tanpa merusak Sharpe, menjaga posisi defensif logam mulia tanpa overfit timer G3, menghapus 430 kB Recharts dari beban awal IMPACT, serta menutup antrean riset HMM secara jujur berdasarkan bukti PIT.

**Bukti Verifikasi:** pytest 22/22 passed (+87/87 backtest & lineage), ruff+pyright 0 errors, bun test 23/23 passed, headless Chromium 1440×900 & 390×844 0 console/network errors & 0 vendor-recharts requests on IMPACT, live watch.srikresna.tech & PostgreSQL snapshots verified.

### I-075 — Kalibrasi Empiris Bobot & Guard Asimetris 14 Aset IMPACT

- **Tanggal**: `2026-12-02` · **Kategori**: `MODEL` · **Status**: `FIXED` · **Commit**: `ab6da03`

**Ringkasan:** Menerapkan hasil backtest PIT 1973–2026 ke asset_impact.py: menaikkan driver ber-edge terkonfirmasi (g4_liquidity, vxn_ratio, yield_diff_2y_*, cme_options_pcr, cnn_fg, xccy_basis, broad_usd), menambah fed_fcig 3M impulse di kripto, mengubah fed_ebp & vix_term menjadi guard asimetris, dan mencabut driver noise (macro_regime linear di INDICES/CRYPTO, real_yield & vix_term di CRYPTO).

**Rasional:** 10 aset target utama melonjak serentak pada Sharpe & IC 20d (mis. NQ1 +0,727→+0,889, ETHUSD +0,548→+0,874, EURUSD +0,076→+0,263 MaxDD 31%→16%). Trade-off jujur: YM1 turun dari +0,418 ke +0,254 karena pencabutan bias selalu-long fed_ebp/macro_regime, meski IC peringkatnya naik (+0,014→+0,039).

**Bukti Verifikasi:** 28/28 pytest passed, PIT parity verified, live PostgreSQL assets:impact verified 2026-12-02 07:54 UTC.

### I-074 — Mesin Backtest As-Of Anti Look-Ahead Bias (1973–2026)

- **Tanggal**: `2026-12-02` · **Kategori**: `MODEL` · **Status**: `FIXED` · **Commit**: `ee31100`

**Ringkasan:** Membangun arkwatch/qa/calibration_backtest.py (mode read-only) dengan strict as-of join atas 52.835 observasi first-print ALFRED dan 201.422 observasi ber-PUBLICATION_LAG_DAYS, uji Newey-West HAC, circular block bootstrap 500×, non-overlapping subsample, Benjamini-Hochberg FDR, drop-one ablation, dan uji eksekusi D=0 vs D+1.

**Rasional:** Mencegah keputusan bobot berbasis intuisi atau backtest yang bocor revisi data. Menjadi fondasi bukti kuantitatif seluruh kalibrasi I-075.

**Bukti Verifikasi:** 78/78 unit+E2E tests passed; production DB audited 1973-01-01..2026-12-01 (13,535 business days).

### I-073 — Ekspansi Dataset Institusi Fase 1 & Fase 2 (Tier-0 Bank Sentral)

- **Tanggal**: `2026-12-02` · **Kategori**: `DATA_POLICY` · **Status**: `FIXED` · **Commit**: `dc8b84b`

**Ringkasan:** Menghubungkan seluruh tabel Fase 1 yang sudah dipanen (Breadth, CVOL, CME Options, ESI, Earnings, SOMA, PBoC/TIC, XCCY, Fed Communications) serta menambahkan 21 seri Tier-0 baru (Fed Board EBP & FCI-G, BoE IADB/GLC, BoJ/MOF, ECB 2Y, BIS Credit Gap, CBOE SKEW, MOVE, G3 USD Liquidity).

**Rasional:** Memperdalam jangkauan makro global lintas bank sentral dari sumber resmi gratis dan menggantikan dependensi vendor untuk BoE policy rate.

**Bukti Verifikasi:** 119,713 historical rows landed (21/21 series, 0 empty); live watch.srikresna.tech verified.

### I-072 — Pivot EOD-First, Kompas Utama v2 & Penghapusan Playbook Intraday

- **Tanggal**: `2026-12-01` · **Kategori**: `PRODUCT` · **Status**: `FIXED` · **Commit**: `8531551 / ea349a9`

**Ringkasan:** Menghapus mesin sinyal entry/SL/TP intraday (Playbook & bar 5m), memusatkan produk pada analisis swing trading EOD-first melalui Kompas Utama v2 (A–F + Dalio v2), kurva Treasury 13-tenor, dan Skor Konteks IMPACT 14 aset.

**Rasional:** Forensik I-036/I-037/I-043 membuktikan feed futures intraday FMP mengalami delay struktural ~600 detik dan sinyal entry 5m berisiko tinggi menimbulkan ilusi eksekusi. Nilai unggul sistem berada pada sintesis makro & aliran institusi EOD-first.

**Bukti Verifikasi:** 4 legacy SQLite tables & 2 PostgreSQL tables cleanly dropped; live freshness 17/19 FRESH.

### I-071 — Koreksi Semantik Tanda Pilar C: Deviasi Absolut |π − 2%|

- **Tanggal**: `2026-11-30` · **Kategori**: `MODEL` · **Status**: `FIXED` · **Commit**: `64a2a70`

**Ringkasan:** Mengubah tanda Pilar C dari +zscore(YoY) menjadi −zscore(|π − 2%|) sehingga inflasi yang melonjak jauh di atas 2% (maupun deflasi di bawah 2%) menekan Regime Score ke arah RISK-OFF, bukan mendorong RISK-ON secara keliru.

**Rasional:** Di rezim CPI ≥ 2% identik dengan −zscore(YoY), sementara di krisis deflasi (2009/2020) tetap jujur menilai ketidakstabilan negatif tanpa false positive.

**Bukti Verifikasi:** 33/33 unit tests passed; live C Inflation REACCEL(high) shifted honestly from +0.3896 to −0.3896.

### D-032 — Kebijakan Sampel HY OAS 3 Tahun (Batas Lisensi ICE di FRED)

- **Tanggal**: `2026-10-28` · **Kategori**: `DATA_POLICY` · **Status**: `ACTIVE POLICY` · **Commit**: `36be5fb`

**Ringkasan:** Menerima batas lisensi ICE pada FRED:BAMLH0A0HYM2 (riwayat mulai 2023-08-29, z/persentil 756 hari) dan menolak backfill VIX berlebih yang tidak memperpanjang overlap; memakai ANFCI + CMDI (2005+) + FEDBOARD:EBP (1973+) untuk kedalaman stres kredit jangka panjang.

**Rasional:** Menghindari klaim palsu tentang stres kredit dari sampel 3 tahun tanpa krisis (HY OAS 2023–2026 hanya 2,59–4,61%, jauh dari GFC 21,8%).

**Bukti Verifikasi:** Pillar F upgraded to ANFCI + CMDI + VIX/VXV; EBP backfilled to 1973.

### D-004 — Penetapan Ambang Peringatan Dini Inflasi 3,0% (params_block_c.yaml)

- **Tanggal**: `2026-09-29` · **Kategori**: `MODEL` · **Status**: `ACTIVE POLICY` · **Commit**: `3e141bf`

**Ringkasan:** Sweep as-of pada 261 bulan first-print CPI (2005–2026) menguji 2,5% (39 episode), 3,0% (36 episode, median 3 bulan), dan 3,5% (31 episode, median 2 bulan). Owner menetapkan 3,0% sebagai baseline operasional.

**Rasional:** Memberi jeda peringatan dini yang bermakna di atas mandat 2% sebelum menyentuh ambang kerusakan riil 5% Neville–Harvey tanpa terlalu bising.

**Bukti Verifikasi:** 261-month server read-only sweep documented in ISSUE.md D-004.

### D-005 — Ingesti Vintage First-Print ALFRED untuk 9 Seri Makro Kelas A

- **Tanggal**: `2026-10-02` · **Kategori**: `DATA_POLICY` · **Status**: `FIXED` · **Commit**: `ec6e620 / ee977c5`

**Ringkasan:** Mengumpulkan rilis pertama historis (vintage_ts='first' + release_ts resmi, 1990–2026) untuk PAYEMS, UNRATE, CPIAUCSL, CPILFESL, PCEPILFE, INDPRO, RSAFS, ICSA, dan M2SL agar backtest melihat angka persis yang diketahui pasar pada hari rilis.

**Rasional:** Data makro AS sering direvisi berbulan-bulan kemudian; tanpa vintage first-print, backtest makro mengandung look-ahead bias.

**Bukti Verifikasi:** 52,835 first-print observations active in PIT backtest engine.

### D-026 — Deduplikasi Harga Multi-Source (instrument_prices_clean)

- **Tanggal**: `2026-09-27` · **Kategori**: `DATA_POLICY` · **Status**: `FIXED` · **Commit**: `a4222e8`

**Ringkasan:** Menyimpan harga EOD dari FMP, EODHD, dan Yahoo secara paralel untuk cross-validation, lalu mendeterminisasi pembacaan lewat ROW_NUMBER() berbasis prioritas provider serta eksklusi price_quarantine.

**Rasional:** Mencegah penghitungan return ganda sekaligus menjaga kemampuan failover jika satu vendor rusak atau berhenti memperbarui.

**Bukti Verifikasi:** Enforced across asset_impact.py, calibration_backtest.py, and instrument_prices_clean view.

### D-023 — Penjedaian Pengiriman Daily Brief Telegram (Data-First & Terminal-First)

- **Tanggal**: `2026-09-27` · **Kategori**: `PRODUCT` · **Status**: `ACTIVE POLICY` · **Commit**: `AGENTS.md`

**Ringkasan:** Pengiriman Daily Brief otomatis via Telegram dijeda (PAUSED_JOBS) sementara pengumpulan data, watcher anomali, dan publikasi ke web terminal watch.srikresna.tech berjalan penuh.

**Rasional:** Memfokuskan konsumsi analisis pada terminal web interaktif ber-provenance L1→L4 daripada teks ringkasan satu arah.

**Bukti Verifikasi:** Active policy in AGENTS.md and daemon PAUSED_JOBS.

### A-013 — Pemisahan Substrate Analitik Append-Only vs Retensi Payload High-Churn

- **Tanggal**: `2026-10-27` · **Kategori**: `DATA_POLICY` · **Status**: `FIXED` · **Commit**: `3c35a35`

**Ringkasan:** Mengklarifikasi bahwa raw_observations, instrument_prices, events, computed_signals, dan news_intelligence bersifat append-only permanen, sedangkan tabel payload volume tinggi (GDELT, market_news mentah, fetch_log, orderbook) dipangkas terjadwal dengan opsi arsip Parquet (ARKWATCH_COLD_STORE=1).

**Rasional:** Menjaga auditabilitas angka analitik 100% permanen sekaligus mencegah pembengkakan disk dari puluhan juta baris payload mentah.

**Bukti Verifikasi:** Documented in AGENTS.md; news_intelligence protected from cascade delete in I-068.

### D-033 — Isolasi GDELT ke data/gdelt.db dengan Retensi 1 Hari

- **Tanggal**: `2026-11-27` · **Kategori**: `OPERATIONAL` · **Status**: `ACTIVE POLICY` · **Commit**: `60f6c74`

**Ringkasan:** Memisahkan 3 tabel GDELT (~85–88% volume tulis DB) ke berkas SQLite terpisah data/gdelt.db berretensi 1 hari untuk melindungi performa I/O HDD 7200 RPM pada database inti arkwatch.db.

**Rasional:** Menyusutkan arkwatch.db dari 42,75 GiB ke 2,25 GiB dan memangkas durasi purge harian dari >8 jam timeout menjadi 14 detik tanpa lock contention.

**Bukti Verifikasi:** Live verified 2026-11-29: arkwatch.db 2.25 GiB, gdelt.db 1.43 GiB, purge 14s.

### O-008 — Transparansi Operasional: Status Quo DNS IPv6 OKX (~60% Lolos)

- **Tanggal**: `2026-11-29` · **Kategori**: `OPERATIONAL` · **Status**: `ACTIVE POLICY` · **Commit**: `ISSUE.md`

**Ringkasan:** Sekitar 40% request REST okx_market mengalami SSLCertVerificationError karena ISP menginjeksi DNS IPv6 blokir di samping 1.1.1.1 IPv4; WebSocket okx_liquidations 100% stabil dan ~60% polling tetap masuk tiap 5–10 menit.

**Rasional:** Owner menerima status quo tanpa memodifikasi konfigurasi jaringan host; dicatat terbuka agar lonjakan error fetch_log pada okx_market tidak disalahartikan sebagai kerusakan kode.

**Bukti Verifikasi:** Verified via resolvectl & nslookup on production host 2026-11-29.

## Arsip Superseded & Ditolak

### A-014 — Penghapusan qa/horizon_backtest.py & qa/horizon_research.py (Angka Hardcoded)

- **Tanggal**: `2026-10-27` · **Status**: `ARCHIVED / DELETED`

Audit menemukan kedua modul meng-hardcode n_obs/wins fiktif (65/41, 104/64) lalu menjalankan uji binomial atas angka buatan tersebut sehingga klaim 'signifikan pasca-FDR' palsu. Keduanya dihapus total dan digantikan mesin PIT sejati calibration_backtest.py (I-074).

### I-072-ARCHIVE — Arsip Era Playbook Intraday, AMT Multi-Anchor & LuxAlgo Trackers

- **Tanggal**: `2026-12-01` · **Status**: `ARCHIVED / SUPERSEDED (I-072)`

Dokumen riset era lama (amt-multi-anchor-backtest.md, weekly-context/, weekly-scenarios/, luxalgo-market-trackers.md) dan 4 tabel SQLite intraday/playbook resmi diarsipkan setelah pivot EOD-first (I-072). Disimpan sebagai sejarah desain agar tidak membingungkan pengguna sistem aktif.

### I-073-QUSN628BIS — Penolakan FRED:QUSN628BIS (Ternyata Indeks Harga Rumah, Bukan Credit Gap)

- **Tanggal**: `2026-12-02` · **Status**: `REJECTED / REPLACED (I-073)`

Verifikasi silang Fase 2 menemukan bahwa kode FRED:QUSN628BIS sebenarnya adalah Residential Property Prices AS, bukan BIS Credit-to-GDP Gap. Seri tersebut ditolak dan sistem langsung memanen CSV resmi Bank for International Settlements (GLOBAL:BIS_CREDIT_GAP_US).

### I-073-EODHD-BOE — Migrasi Suku Bunga BoE: EODHD:POLICY_BOE → GLOBAL:POLICY_BOE (BoE IADB Resmi)

- **Tanggal**: `2026-12-02` · **Status**: `SUPERSEDED (I-073)`

Menggantikan feed vendor pihak ketiga EODHD dengan Bank of England Interactive Statistical Database (IADB) resmi Tier-0 untuk akurasi histori dan eliminasi ketergantungan vendor.
