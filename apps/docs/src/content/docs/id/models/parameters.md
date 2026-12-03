---
title: "Parameter YAML & Provenance Kalibrasi"
description: "Ambang sinyal aktif yang disinkronkan dari params_signals.yaml dan params_block_c.yaml lengkap dengan status provenance empiris."
---

Seluruh ambang operasional `ark-watch` disimpan terpusat di berkas konfigurasi YAML, bukan konstanta tersembunyi di kode. Setiap parameter memiliki status provenance eksplisit (`EMPIRICALLY_VALIDATED`, `LITERATURE_PRIOR`, atau `DAY1_PLACEHOLDER`).

## `config/params_signals.yaml`

| Parameter | Nilai | Status | Rasional | Referensi |
|---|---|---|---|---|
| `cot_crowded_z` | `1.5` | `LITERATURE_PRIOR` | Ambang \|z\| > 1,5 menandai posisi spekulan padat pada jendela 3 tahun (156 pekan), dipakai konsisten di watcher & label CROWDED_LONG/SHORT. | docs/explained/07-block-g-positioning-cot.md · Cheng, Kirilenko & Xiong (2015) |
| `cot_z_window_weeks` | `156` | `LITERATURE_PRIOR` | Jendela rolling 3 tahun (156 rilis mingguan CFTC) menjaga keseimbangan antara signifikansi sampel dan adaptasi rezim. | docs/explained/07-block-g-positioning-cot.md |
| `cot_z_min_weeks` | `60` | `LITERATURE_PRIOR` | Batas minimum ~1+ tahun (60 pekan) sebelum z-score COT diizinkan muncul agar kontrak baru tidak menghasilkan z palsu. | arkwatch/signals/cot_signals.py |
| `surprise_window_years` | `5` | `LITERATURE_PRIOR` | Jendela 5 tahun untuk menghitung σ kejutan historis per indikator makro secara rolling as-of. | arkwatch/qa/surprise.py · D-030 |
| `surprise_min_obs` | `30` | `EMPIRICALLY_VALIDATED` | Indikator dengan < 30 observasi berstatus low_conf permanen dan dilarang masuk agregasi ESI. | arkwatch/qa/surprise.py · docs/explained/09-block-i-calendar-surprise.md |
| `surprise_winsor_sigma` | `4` | `EMPIRICALLY_VALIDATED` | Winsorization ±4σ berbasis MAD (bukan σ sampel biasa) mencegah efek masking dari outlier ekstrem seperti rilis COVID 2020. | arkwatch/qa/surprise.py (MAD robust scale) |
| `surprise_esi_tau_days` | `90` | `LITERATURE_PRIOR` | Konstanta peluruhan eksponensial τ = 90 hari (half-life ≈ 62 hari) agar kejutan makro 1 kuartal terakhir tetap relevan. | docs/explained/09-block-i-calendar-surprise.md §3.4 |
| `regime_risk_on` | `0.3` | `LITERATURE_PRIOR` | Zona tengah ±0,30 (~15% dari rentang ±2) menyaring noise transisi sebelum memberi label RISK-ON. | arkwatch/signals/pillars.py |
| `regime_risk_off` | `-0.3` | `LITERATURE_PRIOR` | Batas simetris bawah −0,30 untuk label RISK-OFF pada Kompas Utama 6-Pilar. | arkwatch/signals/pillars.py |
| `vix_backwardation_ratio` | `1` | `EMPIRICALLY_VALIDATED` | VIX/VXV > 1,0 menandai kurva volatilitas terbalik (stres jangka pendek akut). | arkwatch/qa/watcher.py · CBOE Volatility Term Structure |
| `hy_extreme_pct_low` | `10` | `EMPIRICALLY_VALIDATED` | Persentil ke-10 pada jendela 756 hari (3 tahun, D-032) menandai spread kredit sangat ketat (complacency). | D-032 · FRED:BAMLH0A0HYM2 |
| `hy_extreme_pct_high` | `90` | `EMPIRICALLY_VALIDATED` | Persentil ke-90 pada jendela 756 hari (3 tahun, D-032) menandai pelebaran stres kredit tinggi. | D-032 · FRED:BAMLH0A0HYM2 |
| `funding_extreme_bps` | `5` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `copper_drain_20d_pct` | `-0.15` | `EMPIRICALLY_VALIDATED` | Penurunan stok tembaga fisik ≥ 15% dalam 20 hari menandai pengetatan suplai fisik. | arkwatch/qa/watcher.py (commit 7a2698d) |
| `copper_drain_streak_weeks` | `5` | `LITERATURE_PRIOR` | Alternatif pemicu pengetatan fisik: 5 pekan penurunan stok tembaga berturut-turut. | arkwatch/qa/watcher.py |
| `soma_roll_off_7d_alert_b` | `65` | `EMPIRICALLY_VALIDATED` | Dikalibrasi dari 108 pekan backfill SOMA (2024–2026): $20B berbunyi di 46% pekan (noise), p95 = $62B, sehingga $65B ≈ p98 full-history. | NY Fed SOMA CUSIP Distribution Audit (2026-09-03) |
| `soma_specials_new_par_b` | `10` | `EMPIRICALLY_VALIDATED` | Hanya memicu alarm untuk obligasi BARU mencapai batas kepemilikan Fed 70% dengan total par > $10B (kandidat repo special); 1 event nyata dalam 104 pekan. | NY Fed SOMA 108-Week Audit (2026-09-03) |
| `soma_walcl_gap_alert_b` | `80` | `EMPIRICALLY_VALIDATED` | Tripwire integritas data \|ΔWALCL − ΔSOMA\| > $80B: melampaui seluruh rentang historis 108 pekan (−$75,2B s.d. +$59,4B), mendeteksi harvest rusak tanpa false positive. | NY Fed SOMA vs H.4.1 Integrity Calibration (2026-09-03) |
| `options_pcr_min_obs` | `20` | `DAY1_PLACEHOLDER` | Batas diam awal: trigger PCR opsi emas baru aktif setelah minimal 20 sesi panen harian CME terkumpul. | arkwatch/signals/options.py (PLAN-CME-OPTIONS) |
| `options_wall_min_oi_pct` | `3` | `DAY1_PLACEHOLDER` | Strike dengan porsi ≥ 3% total Open Interest bulan depan ditandai sebagai OI Wall; menunggu re-kalibrasi distribusi multi-kuartal. | arkwatch/signals/options.py |
| `options_pcr_extreme_ratio` | `0.3` | `DAY1_PLACEHOLDER` | Buffer 30% di luar rentang trailing mencegah alert berulang di setiap rekor baru marginal. | arkwatch/qa/watcher.py |
| `ops_explain_min_share` | `0.5` | `DAY1_PLACEHOLDER` | Operasi outright NY Fed dianggap menjelaskan perubahan SOMA mingguan bila menyumbang ≥ 50% pembelian kotor. | arkwatch/signals/soma.py (NY Fed v9) |
| `dealer_stress_z` | `1.5` | `DAY1_PLACEHOLDER` | Diselaraskan dengan konvensi crowded \|z\| ≥ 1,5 sambil menunggu akumulasi histori within-break ≥ 26 observasi. | arkwatch/signals/dealers.py |
| `dealer_stress_4w_pct` | `-3` | `DAY1_PLACEHOLDER` | Ambang penurunan inventaris Primary Dealer UST −3,0%/4w (~−$13B) dikunci pada jangkar penurunan live Agustus 2026 (−5%). | NY Fed Primary Dealer Statistics |
| `fed_ops_resume_quiet_days` | `30` | `DAY1_PLACEHOLDER` | 30 hari (~1 siklus jadwal bulanan NY Fed) tanpa operasi dalam kategori tertentu sebelum dianggap 'resume'. | arkwatch/qa/watcher.py |
| `fd_auction_weak_pct` | `10` | `DAY1_PLACEHOLDER` | Persentil ke-10 bid-to-cover dari histori penuh ~14.000 lelang Treasury (1979+) menandai permintaan lelang lemah. | US Treasury FiscalData Auctions (1979+) |
| `cooldown_hours_default` | `6` | `LITERATURE_PRIOR` | Cooldown alert default 6 jam di rezim tenang untuk mencegah kelelahan notifikasi. | Cheng, Kirilenko & Xiong (2015) |
| `cooldown_hours_stress` | `1` | `LITERATURE_PRIOR` | Cooldown dipercepat menjadi 1 jam saat VIX > 25 atau z-VIX(60d) > 1 karena reposisi institusi melesat saat krisis. | Cheng, Kirilenko & Xiong (2015, RFS) |
| `vix_stress_level` | `25` | `LITERATURE_PRIOR` | Level VIX > 25 mengaktifkan mode pemantauan cepat (stress cadence). | arkwatch/qa/watcher.py |
| `vix_z_stress` | `1` | `LITERATURE_PRIOR` | z-VIX 60 hari > 1,0 menangkap lonjakan volatilitas relatif walau VIX absolut masih di bawah 25. | arkwatch/qa/watcher.py |
| `esi_flip_min_abs` | `0.25` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `gold_ry_div_min_bp` | `5` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `cot_broad_div_min` | `3` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `cot_covering_net_min` | `50000` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `cot_covering_chg_min` | `10000` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `ecb_high_conviction_prob` | `0.85` | `DAY1_PLACEHOLDER` | Probabilitas dominan ≥ 85% dalam 7 hari jelang rapat Governing Council ECB (konvensi high-conviction). | D-006 ESTRWatch · docs/methodology/estrwatch.md |
| `ecb_high_conviction_days` | `7` | `DAY1_PLACEHOLDER` | Jendela 7 hari menjelang rapat kebijakan ECB untuk memicu alert keyakinan tinggi. | D-006 ESTRWatch |
| `net_liq_min_abs_b` | `10` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `gold_ry_div_min_gold_pct` | `0.5` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `playbook_min_tp_distance_pct` | `0.15` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `playbook_suppress_resolved_entry` | `true` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `trigger_watch_enabled` | `true` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `trigger_watch_notify_setup` | `true` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `trigger_watch_notify_touch` | `true` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `trigger_watch_stale_quote_seconds` | `120` | `UNCLASSIFIED` | — | config/params_signals.yaml |
| `trigger_watch_provider_delay_seconds` | `900` | `UNCLASSIFIED` | — | config/params_signals.yaml |

## `config/params_block_c.yaml`

| Parameter | Nilai | Status | Rasional | Referensi |
|---|---|---|---|---|
| `reaccel_low_pct` | `3` | `EMPIRICALLY_VALIDATED` | Keputusan D-004: sweep as-of 261 bulan first-print CPI (2005–2026) memilih 3,0% sebagai batas peringatan dini REACCEL di atas mandat 2% (36 episode, median 3 bulan). | D-004 (commit 3e141bf) · config/params_block_c.yaml |
| `cooling_pct` | `1` | `LITERATURE_PRIOR` | CPI 3m-ann SA < 1,0% menandakan disinflasi material jauh di bawah rata-rata dekade 2010–2019 (~1,8%) dan target 2%. | config/params_block_c.yaml |
| `confirm_pct` | `5` | `LITERATURE_PRIOR` | Ambang konfirmasi rezim inflasi 5,0% berasal langsung dari Neville et al. (2021): desil ke-8 distribusi inflasi AS 1926–2021 di mana return riil saham (−7%), 60/40 (−6%), dan obligasi (−5%) rusak signifikan sementara emas (+13%, t=3,1) dan trend (+25%) unggul. | Neville, Draaisma, Funnell, Harvey & Van Hemert (2021, JPM 47(8)) |
| `confirm_on_3m_ann` | `true` | `LITERATURE_PRIOR` | Mengaktifkan konfirmasi cepat berbasis laju tahunan 3 bulan SA agar tidak tertinggal 9 bulan dibanding YoY. | config/params_block_c.yaml · docs/methodology/inflation-regimes.md |
| `confirm_on_yoy` | `true` | `LITERATURE_PRIOR` | Menjaga kesetaraan langsung dengan definisi YoY pada makalah Neville et al. (2021). | Neville et al. (2021, JPM 47(8)) |
| `min_months` | `3` | `LITERATURE_PRIOR` | Durasi minimum 3 rilis CPI bulanan (skala horizon 3 bulan dari aturan 6 bulan paper) untuk mencegah flip-flop kuadran. | Neville et al. (2021) · config/params_block_c.yaml |
| `peak_window_m` | `24` | `LITERATURE_PRIOR` | Jendela trailing 24 bulan untuk mendeteksi puncak episode inflasi (mengikuti durasi episode paper 7–48 bulan). | Neville et al. (2021, JPM 47(8)) |
| `peak_exit_ratio` | `0.5` | `LITERATURE_PRIOR` | Episode REACCEL(high) baru berakhir setelah inflasi jatuh di bawah 50% dari puncak 24 bulannya, mencegah keluar terlalu cepat saat volatil di level tinggi. | Neville et al. (2021, JPM 47(8)) |
