---
title: "Antrean Riset Terbuka & Status Uji Empiris"
description: "Antrean riset terstruktur (RQ-01 hingga RQ-06) yang melacak hipotesis, hasil empiris, pemicu evaluasi ulang, dan kriteria kelulusan statistik."
---

| ID | Prioritas | Status | Aset | Judul |
|---|---|---|---|---|
| **RQ-01** | `HIGH` | `QUEUED_DATA_ACCUMULATION` | DXY, GBPUSD, EURUSD, ES1, NQ1, XAUUSD | Re-kalibrasi Fase 1 + Audit Tanda DXY & GBPUSD |
| **RQ-02** | `HIGH` | `CONDITIONAL_PASS_OVERLAY_IMPLEMENTED` | XAUUSD, XAGUSD | Model Rezim Struktural Khusus XAUUSD & XAGUSD (Pasca-2022) |
| **RQ-03** | `HIGH` | `PASSED_IMPLEMENTED` | BTCUSD, ETHUSD | Kontrol Drawdown Kripto (Layer Risiko PIT √252 · Target Vol 40% · Veto Pilar F + G3) |
| **RQ-04** | `MEDIUM` | `PASSED_IMPLEMENTED` | YM1 | Evaluasi Struktur Driver Khusus YM1 (Dow Jones 30) |
| **RQ-05** | `LOW` | `REJECTED_OOS_FAIL` | ES1, NQ1, XAUUSD, BTCUSD, DXY | Uji Out-of-Sample PIT Sinyal Pembanding HMM (Markov-Switching) |
| **RQ-06** | `MEDIUM` | `PASSED_IMPLEMENTED` | AUDUSD, EURUSD, USDJPY, SPX, GOLD, BTC, COPPER | Uji Empiris PIT & Ablasi Drop-One I-092 (HYG/IEF Total-Return → BTCUSD) |
| **RQ-07** | `MEDIUM` | `PASSED_IMPLEMENTED` | ES1, NQ1, YM1, TLT, XAUUSD, HG1, CL1, BZ1, XLE, DXY, EURUSD, USDJPY, BTCUSD, ETHUSD | Uji Empiris PIT & Ablasi Walk-Forward I-095 (21 Sinyal Institusional · 115 Hipotesis → OFR FSI ke BTCUSD) |
| **RQ-08** | `MEDIUM` | `COMPLETED_DISPLAY_ONLY_HOLD` | ES1, NQ1, YM1, XAUUSD, XAGUSD, HG1, CL1, BZ1, DXY, EURUSD, USDJPY, BTCUSD, ETHUSD | Uji Empiris PIT Walk-Forward I-098 (31 Sinyal Baru & Sistematis · 124 Hipotesis · 2000–2026) |
| **RQ-09** | `HIGH` | `COMPLETED_DISPLAY_ONLY_HOLD` | DXY, EURUSD, USDJPY, GBPUSD, AUDUSD, USDCAD, USDCHF, NZDUSD, EURGBP, EURJPY, EURCHF, EURAUD, EURCAD, EURNZD, GBPJPY, GBPCHF, GBPAUD, GBPCAD, GBPNZD, AUDJPY, AUDCHF, AUDCAD, AUDNZD, CADJPY, CADCHF, CHFJPY, NZDJPY, NZDCHF, NZDCAD | Studi Empiris PIT Walk-Forward G8 FX 29 Instrumen (7 Faktor · 406 Hipotesis · 2000–2026) |

### RQ-01: Re-kalibrasi Fase 1 + Audit Tanda DXY & GBPUSD

- **Prioritas**: `HIGH` · **Status**: `QUEUED_DATA_ACCUMULATION` · **Aset**: `DXY`, `GBPUSD`, `EURUSD`, `ES1`, `NQ1`, `XAUUSD`

**Hipotesis:** Mengukur stabilitas out-of-sample driver Fase 1 (cvol_skew, cme_options_pcr, equity_breadth, finra_short, pboc_gold_flow) dan mengaudit inversi tanda GBPUSD overlap (IC −0,779) serta DXY long-history (−0,19).

**Hasil Empiris:** SUB-STUDI RQ-01a SELESAI (IMPROVED, 1990–2026 PIT): Audit long-history audit PIT FX RQ-01a menemukan DXY negatif akibat dominasi real_yield (−0,181) sementara GBPUSD tertahan level rate_diff_gbp (−0,154). Penerapan D7_ICE_CARRY_2S10S pada DXY (−real_yield + dxy_yield_diff_2y_basket w=24 + yc_2s10s_flatten_usd w=14) mengangkat 20d Sharpe −0,191 → +0,364 (5d +0,578, IC +0,083, hac_p=0,0053, MaxDD 28,5%→21,3%). Penerapan G6 pada GBPUSD (−rate_diff_gbp + copper_gold_ratio w=14) mengangkat 20d Sharpe +0,264 → +0,397 (D1 +0,393, hac_p=0,0135, MaxDD 16,4%→10,8%, pre +0,496 / post +0,280). Evaluasi driver Fase 1 tetap menunggu overlap ≥ 6–12 bulan (~2027).

**Pemicu Evaluasi:** Minimal 6–12 bulan observasi overlap Fase 1+2 terkumpul (~Maret–September 2027, n_obs 20d ≥ 120).

**Kriteria Kelulusan:** Driver lolos BH-FDR < 0,05 pada jendela ≥ 6 bulan dengan konsistensi tanda pada D=0 dan D+1 serta ΔSharpe ablasi ≥ 0.

**Laporan Studi PIT Lengkap:** [Baca Studi RQ-01](/id/backtest/studies/rq01a-fx-long-history/)

### RQ-02: Model Rezim Struktural Khusus XAUUSD & XAGUSD (Pasca-2022)

- **Prioritas**: `HIGH` · **Status**: `CONDITIONAL_PASS_OVERLAY_IMPLEMENTED` · **Aset**: `XAUUSD`, `XAGUSD`

**Hipotesis:** Sejak 2022, pembelian bank sentral memecah korelasi linear lama emas terhadap TIPS 10Y (raw IC +0,175). Menguji model rezim gabungan Kuadran DEFLATION + EBP ≥ +0,50 + G3 USD Liquidity + pemisahan horizon etf_flow (5d momentum vs 20d mean-reversion).

**Hasil Empiris:** CONDITIONAL PASS (Overlay Konteks Aktif di IMPACT): Audit PIT 3 sub-era (1980–2002 vs 2003–2021 vs 2022–2026) membuktikan Long/Short simetris GAGAL (pasca-2022 60d −0,19 s.d. −0,50) dan cabang timer G3 tidak mengalahkan Buy-and-Hold di 2003–2026; seluruh alpha berlebih berasal dari filter defensif Long-biased DEFLATION ∨ EBP ≥ +0,50 (1980–2026: 20d Sh +0,549 p=0,0156, MaxDD 32,0% vs B&H 70,5%; tervalidasi silang di XAGUSD +0,503..+0,579). Diterapkan sebagai metals_regime_context pada XAUUSD & XAGUSD tanpa mengubah bobot dasar model Kompas 6-Pilar; etf_flow (gld_tonnes n=82) & pboc_gold_flow tetap ditahan hingga sampel ≥ 12 bulan.

**Pemicu Evaluasi:** Re-evaluasi etf_flow & pboc_gold_flow setelah ≥ 12 bulan observasi terkumpul (~Q4 2027).

**Kriteria Kelulusan:** Meningkatkan XAUUSD 20d/60d PIT Sharpe di atas +0,40 dengan Newey-West hac_p < 0,05 tanpa merusak periode 1980–2021.

**Laporan Studi PIT Lengkap:** [Baca Studi RQ-02](/id/backtest/studies/rq02-rq03-metals-crypto/)

### RQ-03: Kontrol Drawdown Kripto (Layer Risiko PIT √252 · Target Vol 40% · Veto Pilar F + G3)

- **Prioritas**: `HIGH` · **Status**: `PASSED_IMPLEMENTED` · **Aset**: `BTCUSD`, `ETHUSD`

**Hipotesis:** Menambahkan layer skala risiko berbasis volatilitas terealisasi 20d dan gerbang defensif Pilar F (Stres Kredit) + G3 Liquidity untuk memangkas MaxDD ekstrem BTCUSD/ETHUSD (82–85%) tanpa merusak Sharpe (+0,80 s.d. +1,24).

**Hasil Empiris:** PASSED & IMPLEMENTED di IMPACT (`crypto_risk_context`): Forensik PIT (BTC 2010–2026, ETH 2015–2026) membuktikan kaki SHORT simetris ber-Sharpe negatif dan memicu MaxDD 85–87%. Dengan annualisasi konsisten hari kerja √252, target vol 40% (cap 1,0×), veto Long saat Pilar F ≤ −0,5 atau G3 < −$150B, dan HEADWIND = defensif/kas atau short terbatas ≤ 0,25×: BTCUSD MaxDD anjlok 87,3% → 36,2% (5d, Sh +1,999, kalahkan cMDD −13,9 pp) / 30,1% (20d, Sh +1,340, −19,5 pp vs cMDD); ETHUSD asimetris (≤0,25× short) turun ke 29,6% (5d, −7,4 pp vs cMDD) / 35,2% (20d, −3,5 pp vs cMDD), stabil pada D+1 dan tahan biaya transaksi hingga 25 bps. Bobot dasar model Kompas 6-Pilar tetap menggunakan spesifikasi baseline terkalibrasi.

**Pemicu Evaluasi:** Tervalidasi penuh di kerangka backtest PIT (BTC 2010+, ETH 2015+); aktif di snapshot matriks IMPACT.

**Kriteria Kelulusan:** MaxDD turun minimal 30% relatif (< 55%) dengan penurunan Sharpe < 0,10 dan tetap lulus D+1.

**Laporan Studi PIT Lengkap:** [Baca Studi RQ-03](/id/backtest/studies/rq02-rq03-metals-crypto/)

### RQ-04: Evaluasi Struktur Driver Khusus YM1 (Dow Jones 30)

- **Prioritas**: `MEDIUM` · **Status**: `PASSED_IMPLEMENTED` · **Aset**: `YM1`

**Hipotesis:** Pasca-I-075, YM1 mengalami penurunan Sharpe (+0,418→+0,254) walau IC membaik karena tidak memiliki driver opsi/vol seperti NQ1/ES1. Menguji driver siklikal/value (rasio XLI/XLF/breadth/slope 2s10s) khusus karakteristik industri Dow 30.

**Hasil Empiris:** PASSED (1990–2026 PIT, n=9.258 hari): Audit data menemukan DIA/XLI/XLF 0 baris & breadth/FINRA DIA baru berumur 1,5–2,5 bulan, sehingga pengujian difokuskan pada seri makro/siklikal PIT penuh. Baseline I-075 mendapat 20d D0 Sharpe +0,2513 (hac_p=0,1346, FAIL), sementara V3_CYCLICAL_PLUS_PARITY (paritas real_yield 20 + move_vol 12 + cboe_skew 8 + siklikal fed_fcig 14 + copper_gold_ratio 12 + yield_curve_2s10s_impulse Δ20d ±15 bp w=12) lulus 7/7 gerbang RQ-04: 20d D0 Sharpe +0,6230, D1 +0,6203, 5d +0,5816, IC +0,0450, hac_p=0,0000, nonoverlap_p=0,0006, MaxDD 31,6%, Long/Short/Neutral 46,3%/15,0%/38,7%, Pre-2015 +0,7022 & Post-2015 +0,3980. Resmi diterapkan ke model Matriks IMPACT & kerangka backtest PIT (tanpa memakai NFCI/10y3m yang gagal gerbang IC & anti-bias).

**Pemicu Evaluasi:** Tervalidasi penuh di audit PIT YM1 RQ-04 (1990–2026) & live di matriks IMPACT; evaluasi ulang XLI/XLF/breadth bila histori >= 6 bulan.

**Kriteria Kelulusan:** Memulihkan YM1 20d PIT Sharpe > +0,45 dengan hac_p < 0,05 dan IC positif tanpa mengembalikan bias always-long.

**Laporan Studi PIT Lengkap:** [Baca Studi RQ-04](/id/backtest/studies/rq04-ym1-cyclical/)

### RQ-05: Uji Out-of-Sample PIT Sinyal Pembanding HMM (Markov-Switching)

- **Prioritas**: `LOW` · **Status**: `REJECTED_OOS_FAIL` · **Aset**: `ES1`, `NQ1`, `XAUUSD`, `BTCUSD`, `DXY`

**Hipotesis:** Menguji apakah GaussianHMM 3-state (5 fitur makro ADS, CFNAI, T10Y3M, VIX, CMDI, jendela expanding 2005+, probabilitas filtered) menambah nilai prediktif atau konfirmasi di atas Kompas Utama v2 + Kuadran Dalio v2.

**Hasil Empiris:** REJECTED (FAIL OOS PIT 2010–2026): Audit kedalaman menemukan PHILLY:ADS baru memiliki 16 baris (2026-08-22..2026-11-21). Pengujian 3 varian penuh 2005–2026 (spec_4f_no_ads, surrogate_5f_icsa, tier2_6f_usd; 204 refit bulanan, n=4.238 hari OOS, strictly filtered P(S_t|x_1:t)) membuktikan 0/12 kombinasi lolos gerbang ≥3/5 aset (maks 2/5): HMM standalone ber-Sharpe negatif di ES1 (−0,28 s.d. −0,73, p=0,030) & NQ1 (−0,26 s.d. −0,67, MDD 58–70%), seluruh overlay menurunkan Sharpe Kompas di indeks AS, agreement hanya 44,3%–61,2% (<70%), dan stabilitas refit >0,80 hanya 71,7%–77,0% bulan. Tetap ditolak untuk produksi.

**Pemicu Evaluasi:** Selesai diuji PIT (2010–2026); hanya dibuka ulang jika PHILLY:ADS di-cakupan historis 1960+ dengan rancangan rezim baru.

**Kriteria Kelulusan:** Menghasilkan ΔSharpe OOS positif ≥ +0,10 atau pengurangan MaxDD ≥ 10% di atas Kompas Utama v2 lintas ≥ 3 aset utama.

**Laporan Studi PIT Lengkap:** [Baca Studi RQ-05](/id/backtest/studies/rq05-hmm-regime/)

### RQ-06: Uji Empiris PIT & Ablasi Drop-One I-092 (HYG/IEF Total-Return → BTCUSD)

- **Prioritas**: `MEDIUM` · **Status**: `PASSED_IMPLEMENTED` · **Aset**: `AUDUSD`, `EURUSD`, `USDJPY`, `SPX`, `GOLD`, `BTC`, `COPPER`

**Hipotesis:** Menguji daya prediksi D+1 kausal (2005–2026, Newey-West HAC + Stationary Block Bootstrap + BH-FDR q < 0,10 atas 22 hipotesis) pada AUDUSD 2Y Carry, BTP–Bund 10Y, HQM 40Y IG Spread, rasio total-return HYG/IEF, dan Rotasi Sektor, dilanjutkan uji ablasi drop-one pada kandidat yang lolos.

**Hasil Empiris:** PASSED & IMPLEMENTED di IMPACT BTCUSD (`hyg_ief_ratio`, w=12, bersama `ofr_fsi_total` w=12 pada I-099): Dari 22 hipotesis PIT (2005–2026), hanya HYG_IEF_TR_RATIO → BTC lulus kedua horizon (5d t_HAC +4,13 q_BH 0,0008; 20d t_HAC +2,80 q_BH 0,0555). Uji ablasi gabungan JOINT_W12_W12 bersama OFR_FSI_TOTAL (2011–2026, N=3.991, D+1, 25 bps; r_diskret +0,5085 < 0,70) mengungguli baseline & tiap varian solo di semua metrik: 5d Sh +1,294→+1,549 (+0,255), 20d Sh +0,778→+0,865 (+0,834 pasca 25 bps), MaxDD 85,12%→73,64% (−11,48 pp), Hit 59,2%, IC +0,1677, t_HAC +3,34, Pre-2020 +0,939 & Post-2020 +1,088. Disetujui owner & disinkronkan penuh pada impact/ serta kerangka backtest PIT (model Kompas 6-Pilar tetap utuh).

**Pemicu Evaluasi:** Aktif di produksi BTCUSD IMPACT & kerangka backtest PIT (I-099, 2026-12-05).

**Kriteria Kelulusan:** q_BH < 0,10, |t_HAC| >= 2,0, N >= 120, konsisten arah, dan ΔSharpe ablasi >= 0 terhadap driver kredit eksisting.

### RQ-07: Uji Empiris PIT & Ablasi Walk-Forward I-095 (21 Sinyal Institusional · 115 Hipotesis → OFR FSI ke BTCUSD)

- **Prioritas**: `MEDIUM` · **Status**: `PASSED_IMPLEMENTED` · **Aset**: `ES1`, `NQ1`, `YM1`, `TLT`, `XAUUSD`, `HG1`, `CL1`, `BZ1`, `XLE`, `DXY`, `EURUSD`, `USDJPY`, `BTCUSD`, `ETHUSD`

**Hipotesis:** Menguji daya prediksi D+1 kausal (2000–2026, n=6.769 hari kerja AS, Newey-West HAC + Stationary Block Bootstrap + BH-FDR q < 0,10 + stabilitas Pre/Post-2020 + biaya 25 bps atas 21 sinyal / 115 hipotesis dari ekspansi I-095: OFR FSI, DVP–SOFR, CBOE COR1M/VVIX momentum vs level RP, Moody's BAA–AAA, JOLTS Quits, Lelang UST 10Y/30Y, ECB BTP–Bund, BIS GLI +90D, MoF JP 4W, TIC Official, EIA 5Y seasonal, 20T COT ZN/UB/SR3/VX/NG, CoinMetrics 7D EMA Netflow, Fiat Stablecoin 30D, dan Deribit VRP30).

**Hasil Empiris:** PASSED & IMPLEMENTED di IMPACT BTCUSD (`ofr_fsi_total`, w=12, bersama `hyg_ief_ratio` w=12 pada I-099): Dari 21 sinyal / 115 hipotesis PIT (2000–2026), 113 gagal gerbang FDR/OOS (tetap diagnostik Desk/Alert), sedangkan OFR_FSI_TOTAL → BTCUSD lolos seluruh gerbang Tahap 1 & Tahap 2 (r vs credit_oas +0,424, r vs HYG/IEF +0,5085 < 0,70). Uji gabungan JOINT_W12_W12 (2011–2026, N=3.991, D+1, 25 bps) mengangkat 5d Sh +1,294→+1,549, 20d Sh +0,778→+0,865 (+0,834 pasca 25 bps), MaxDD 85,12%→73,64%, dan memperkuat kedua era (Pre-2020 +0,939, Post-2020 +1,088). Aktif penuh di impact/ & kerangka backtest PIT (model Kompas 6-Pilar tetap utuh).

**Pemicu Evaluasi:** Aktif di produksi BTCUSD IMPACT & kerangka backtest PIT (I-099, 2026-12-05).

**Kriteria Kelulusan:** N >= 120, |t_HAC| >= 2,0, q_BH < 0,10, p_boot < 0,10, arah ekonomi konsisten, Pre/Post-2020 positif, |r_collinear| < 0,70, dan tahan biaya 25 bps.

### RQ-08: Uji Empiris PIT Walk-Forward I-098 (31 Sinyal Baru & Sistematis · 124 Hipotesis · 2000–2026)

- **Prioritas**: `MEDIUM` · **Status**: `COMPLETED_DISPLAY_ONLY_HOLD` · **Aset**: `ES1`, `NQ1`, `YM1`, `XAUUSD`, `XAGUSD`, `HG1`, `CL1`, `BZ1`, `DXY`, `EURUSD`, `USDJPY`, `BTCUSD`, `ETHUSD`

**Hipotesis:** Menguji daya prediksi kausal D+1 dengan z-score ekspansi Welford ketat (2000–2026, n=6.751 hari bursa AS, Newey-West HAC + Stationary Block Bootstrap + BH-FDR q < 0,10 + stabilitas Pre/Post-2020 + biaya 25 bps) atas 31 sinyal baru/sistematis I-098: Vol-Control Roll-off, CTA Breakout Convexity, GSR, Metals/Energy Basis-Momentum, BIS China Credit Impulse, FINRA Margin Debt YoY, Shiller ECY, CBOE DSPX/VXD/COR1M, DIY Constituent DIX, CoinMetrics Puell/Hash Ribbons/Exchange Supply %, ETH/BTC, Fed CB Swaps SWPT, TIC Equity Net, DTWEX AFE−EM, Regime-Conditional Surprise, dan DJKS Event Jump.

**Hasil Empiris:** STUDI PIT LIVE SELESAI (0 PROMOTE_CANDIDATE · 108 DISPLAY_ONLY · 16 INSUFFICIENT_HISTORY_SHADOW): Tidak ada satu pun dari 124 hipotesis yang lulus seluruh gerbang promosi sekaligus. Sinyal dengan t-stat mentah positif (CTA_BREAKOUT_CONV_BTCUSD 5d IC +0,137 Sh0 +0,54 Sh25 +0,25 t_HAC +2,48 p_boot 0,016 namun q_BH 0,1045; CBOE_DSPX ES1/NQ1 t_HAC +2,09..+2,39 namun q_BH 0,1664 & Pre20 negatif; BIS_CN_CREDIT_IMPULSE → DXY t_HAC +2,02 namun q_BH 0,1381) maupun arah negatif tajam (CM_EXCHANGE_SUPPLY_PCT BTC/ETH t_HAC −3,25 q_BH 0,0156; VOL_CTRL_ROLLOFF_5D_BTCUSD t_HAC −3,03) ditahan ketat pada displayOnly=true; 16 hipotesis BASIS_MOM_* & DIY_CONSTITUENT_DIX otomatis masuk mode shadow (<120 hari). Seluruh bobot model Kompas 6-Pilar dan publishers/impact/ tetap 100% utuh bebas overfitting.

**Pemicu Evaluasi:** Re-evaluasi otomatis setelah 16 hipotesis shadow (BASIS_MOM_* & DIY_CONSTITUENT_DIX) mengumpulkan >= 120 hari bursa (~Q3 2027).

**Kriteria Kelulusan:** N >= 120, |t_HAC| >= 2,0, q_BH < 0,10, p_boot < 0,10, arah ekonomi konsisten, Pre/Post-2020 positif, tahan biaya 25 bps, dan ablasi Stage-2 |r| < 0,70 dengan ΔSh20 > 0,02.

### RQ-09: Studi Empiris PIT Walk-Forward G8 FX 29 Instrumen (7 Faktor · 406 Hipotesis · 2000–2026)

- **Prioritas**: `HIGH` · **Status**: `COMPLETED_DISPLAY_ONLY_HOLD` · **Aset**: `DXY`, `EURUSD`, `USDJPY`, `GBPUSD`, `AUDUSD`, `USDCAD`, `USDCHF`, `NZDUSD`, `EURGBP`, `EURJPY`, `EURCHF`, `EURAUD`, `EURCAD`, `EURNZD`, `GBPJPY`, `GBPCHF`, `GBPAUD`, `GBPCAD`, `GBPNZD`, `AUDJPY`, `AUDCHF`, `AUDCAD`, `AUDNZD`, `CADJPY`, `CADCHF`, `CHFJPY`, `NZDJPY`, `NZDCHF`, `NZDCAD`

**Hipotesis:** Menguji daya prediksi kausal D+1 dengan z-score ekspansi Welford ketat (2000–2026, n=6.751 hari kerja AS, Newey-West HAC, Circular Block Bootstrap 500×, BH-FDR q < 0,05, biaya 25 bps, dan stabilitas Pre/Post-2015) atas 7 faktor G8 FX (yield_2y_diff, slope_2s10s_diff, tot_commodity, reer_ppp, cot_spec_z, xccy_basis, carry_crash_gate) lintas DXY + 7 FX Major + 21 G8 Cross-Pair pada horizon 5H dan 20H.

**Hasil Empiris:** STUDI PIT LIVE SELESAI (0 PROMOTE_CANDIDATE · 14 DISPLAY_ONLY · 210 INSUFFICIENT_HISTORY_SHADOW · 182 REJECTED): Di bawah biaya 25 bps dan koreksi BH-FDR q < 0,05 atas 406 hipotesis faktor tunggal, 0 faktor tunggal lulus promosi bobot otomatis. Performa gross D0 tertinggi pada 20H (NZDCHF reer_ppp Sh D0 +0,468 / D1 net +0,177 / t_HAC +1,04 / Era True; AUDCAD reer_ppp +0,278; GBPUSD yield_2y_diff +0,258; EURAUD slope_2s10s_diff +0,248) seluruhnya ditandai transparan sebagai DISPLAY_ONLY_RQ09_V2 (audit lanjutan strict-PIT 27 tahun RQ-09v2 selesai dengan 0/25 memenuhi DSR > 0.95 & q < 0.05). Sebanyak 210 hipotesis dengan jendela pendek (terutama xccy_basis & sebagian yield/COT cross baru) ditahan dalam mode shadow (<252 hari), dan seluruh bobot terkalibrasi model Kompas 6-Pilar serta 14 aset IMPACT lama dijaga 100% utuh bebas overfitting.

**Pemicu Evaluasi:** Re-evaluasi gabungan multi-faktor (komposit scorecard + RQ-09b carry veto) serta re-uji seri shadow setelah >= 252 hari bursa terkumpul (~Q4 2027).

**Kriteria Kelulusan:** N >= 252, Sharpe D1 pasca biaya 25 bps > +0,25, t_HAC >= 2,0, q_BH < 0,05, p_boot < 0,05, dan konsisten Pre/Post-2015.
