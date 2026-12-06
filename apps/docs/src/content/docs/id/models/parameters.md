---
title: "Parameter Model & Provenance Kalibrasi"
description: "Ambang sinyal makro dan inflasi aktif lengkap dengan status provenance kalibrasi empiris."
---

Seluruh ambang operasional ΦARK WATCH dikelola secara terpusat dan terdokumentasi. Setiap parameter memiliki status provenance eksplisit (`EMPIRICALLY_VALIDATED`, `LITERATURE_PRIOR`, `OPERATIONAL_GUARD`, atau `DAY1_PLACEHOLDER`).

## Ambang Sinyal & Rezim Utama

| Parameter | Nilai | Status | Rasional | Referensi |
|---|---|---|---|---|
| **Ambang Z-Score Crowded CFTC COT** | `1.5` | `LITERATURE_PRIOR` | Ambang \|z\| > 1,5 menandai posisi spekulan padat pada jendela 3 tahun (156 pekan), dipakai konsisten di watcher & label CROWDED_LONG/SHORT. | kurikulum dasar makro · Cheng, Kirilenko & Xiong (2015) |
| **Jendela Bergulir CFTC COT (Pekan)** | `156` | `LITERATURE_PRIOR` | Jendela rolling 3 tahun (156 rilis mingguan CFTC) menjaga keseimbangan antara signifikansi sampel dan adaptasi rezim. | kurikulum dasar makro |
| **Batas Histori Minimum CFTC COT (Pekan)** | `60` | `LITERATURE_PRIOR` | Batas minimum ~1+ tahun (60 pekan) sebelum z-score COT diizinkan muncul agar kontrak baru tidak menghasilkan z palsu. | model posisi CFTC COT |
| **Jendela Volatilitas Kejutan Ekonomi (Tahun)** | `5` | `LITERATURE_PRIOR` | Jendela 5 tahun untuk menghitung σ kejutan historis per indikator makro secara rolling as-of. | model Economic Surprise Index (ESI) · D-030 |
| **Jumlah Sampel Minimum Kejutan Ekonomi** | `30` | `EMPIRICALLY_VALIDATED` | Indikator dengan < 30 observasi berstatus low_conf permanen dan dilarang masuk agregasi ESI. | model Economic Surprise Index (ESI) · kurikulum dasar makro |
| **Batas Winsorization MAD Kejutan Ekonomi (σ)** | `4` | `EMPIRICALLY_VALIDATED` | Winsorization ±4σ berbasis MAD (bukan σ sampel biasa) mencegah efek masking dari outlier ekstrem seperti rilis COVID 2020. | model Economic Surprise Index (ESI) (MAD robust scale) |
| **Konstanta Peluruhan Economic Surprise Index (Hari)** | `90` | `LITERATURE_PRIOR` | Konstanta peluruhan eksponensial τ = 90 hari (half-life ≈ 62 hari) agar kejutan makro 1 kuartal terakhir tetap relevan. | kurikulum dasar makro §3.4 |
| **Ambang RISK-ON Kompas Utama (≥)** | `0.3` | `LITERATURE_PRIOR` | Zona tengah ±0,30 (~15% dari rentang ±2) menyaring noise transisi sebelum memberi label RISK-ON. | model Kompas 6-Pilar |
| **Ambang RISK-OFF Kompas Utama (≤)** | `-0.3` | `LITERATURE_PRIOR` | Batas simetris bawah −0,30 untuk label RISK-OFF pada Kompas Utama 6-Pilar. | model Kompas 6-Pilar |
| **Rasio Backwardation Struktur Tenor VIX (VIX/VXV)** | `1` | `EMPIRICALLY_VALIDATED` | VIX/VXV > 1,0 menandai kurva volatilitas terbalik (stres jangka pendek akut). | Monitor Stres Pasar & Kesegaran Data · CBOE Volatility Term Structure |
| **Persentil Ketat High-Yield OAS (Complacency)** | `10` | `EMPIRICALLY_VALIDATED` | Persentil ke-10 pada jendela 756 hari (3 tahun, D-032) menandai spread kredit sangat ketat (complacency). | D-032 · FRED:BAMLH0A0HYM2 |
| **Persentil Stres High-Yield OAS** | `90` | `EMPIRICALLY_VALIDATED` | Persentil ke-90 pada jendela 756 hari (3 tahun, D-032) menandai pelebaran stres kredit tinggi. | D-032 · FRED:BAMLH0A0HYM2 |
| **Ambang Ekstrem Funding Rate Perpetual Kripto (bps / 8j)** | `5` | `LITERATURE_PRIOR` | ±5 bps per interval funding 8 jam (~55% disetahunkan) menandai kepadatan leverage ekstrem pada perpetual swap BTC/ETH. | Perpetual Futures Carry & Crowding Microstructure |
| **Ambang Penarikan Stok Fisik Tembaga 20 Hari** | `-0.15` | `EMPIRICALLY_VALIDATED` | Penurunan stok tembaga fisik ≥ 15% dalam 20 hari menandai pengetatan suplai fisik. | Monitor Stres Pasar & Kesegaran Data (rilis terkalibrasi) |
| **Rangkaian Penurunan Mingguan Stok Tembaga** | `5` | `LITERATURE_PRIOR` | Alternatif pemicu pengetatan fisik: 5 pekan penurunan stok tembaga berturut-turut. | Monitor Stres Pasar & Kesegaran Data |
| **Ambang Jatuh Tempo SOMA 7 Hari ($B)** | `65` | `EMPIRICALLY_VALIDATED` | Dikalibrasi dari 108 pekan cakupan historis SOMA (2024–2026): $20B berbunyi di 46% pekan (noise), p95 = $62B, sehingga $65B ≈ p98 full-history. | NY Fed SOMA CUSIP Distribution Audit (2026-09-03) |
| **Ambang Par Repo Specials SOMA Cap 70% ($B)** | `10` | `EMPIRICALLY_VALIDATED` | Hanya memicu alarm untuk obligasi BARU mencapai batas kepemilikan Fed 70% dengan total par > $10B (kandidat repo special); 1 event nyata dalam 104 pekan. | NY Fed SOMA 108-Week Audit (2026-09-03) |
| **Batas Rekonsiliasi SOMA vs H.4.1 ($B)** | `80` | `EMPIRICALLY_VALIDATED` | Tripwire integritas data \|ΔWALCL − ΔSOMA\| > $80B: melampaui seluruh rentang historis 108 pekan (−$75,2B s.d. +$59,4B), mendeteksi harvest rusak tanpa false positive. | NY Fed SOMA vs H.4.1 Integrity Calibration (2026-09-03) |
| **Sesi Histori Minimum PCR Opsi CME** | `20` | `DAY1_PLACEHOLDER` | Batas diam awal: trigger PCR opsi emas baru aktif setelah minimal 20 sesi panen harian CME terkumpul. | model OI & PCR Opsi CME (PLAN-CME-OPTIONS) |
| **Porsi OI Strike Minimum Dinding Opsi CME (%)** | `3` | `DAY1_PLACEHOLDER` | Strike dengan porsi ≥ 3% total Open Interest bulan depan ditandai sebagai OI Wall; menunggu re-kalibrasi distribusi multi-kuartal. | model OI & PCR Opsi CME |
| **Penyangga Rentang Historis PCR Opsi CME** | `0.3` | `DAY1_PLACEHOLDER` | Buffer 30% di luar rentang trailing mencegah alert berulang di setiap rekor baru marginal. | Monitor Stres Pasar & Kesegaran Data |
| **Porsi Minimum Operasi Outright NY Fed atas SOMA** | `0.5` | `DAY1_PLACEHOLDER` | Operasi outright NY Fed dianggap menjelaskan perubahan SOMA mingguan bila menyumbang ≥ 50% pembelian kotor. | monitor operasi SOMA NY Fed (NY Fed v9) |
| **Z-Score Stres Inventori Primary Dealer** | `1.5` | `DAY1_PLACEHOLDER` | Diselaraskan dengan konvensi crowded \|z\| ≥ 1,5 sambil menunggu akumulasi histori within-break ≥ 26 observasi. | model stres Primary Dealer |
| **Ambang Penurunan 4 Pekan UST Primary Dealer (%)** | `-3` | `DAY1_PLACEHOLDER` | Ambang penurunan inventaris Primary Dealer UST −3,0%/4w (~−$13B) dikunci pada jangkar penurunan live Agustus 2026 (−5%). | NY Fed Primary Dealer Statistics |
| **Jendela Hening Aktivasi Ulang Operasi NY Fed (Hari)** | `30` | `DAY1_PLACEHOLDER` | 30 hari (~1 siklus jadwal bulanan NY Fed) tanpa operasi dalam kategori tertentu sebelum dianggap 'resume'. | Monitor Stres Pasar & Kesegaran Data |
| **Persentil Permintaan Lemah Lelang US Treasury** | `10` | `DAY1_PLACEHOLDER` | Persentil ke-10 bid-to-cover dari histori penuh ~14.000 lelang Treasury (1979+) menandai permintaan lelang lemah. | US Treasury FiscalData Auctions (1979+) |
| **Jeda Cooldown Notifikasi Rezim Tenang (Jam)** | `6` | `LITERATURE_PRIOR` | Cooldown alert default 6 jam di rezim tenang untuk mencegah kelelahan notifikasi. | Cheng, Kirilenko & Xiong (2015) |
| **Jeda Cooldown Notifikasi Rezim Stres (Jam)** | `1` | `LITERATURE_PRIOR` | Cooldown dipercepat menjadi 1 jam saat VIX > 25 atau z-VIX(60d) > 1 karena reposisi institusi melesat saat krisis. | Cheng, Kirilenko & Xiong (2015, RFS) |
| **Level Aktivasi Stres Absolut VIX** | `25` | `LITERATURE_PRIOR` | Level VIX > 25 mengaktifkan mode pemantauan cepat (stress cadence). | Monitor Stres Pasar & Kesegaran Data |
| **Z-Score Stres Relatif VIX 60 Hari** | `1` | `LITERATURE_PRIOR` | z-VIX 60 hari > 1,0 menangkap lonjakan volatilitas relatif walau VIX absolut masih di bawah 25. | Monitor Stres Pasar & Kesegaran Data |
| **Besaran Minimum Pembalikan Rezim Economic Surprise Index (σ)** | `0.25` | `OPERATIONAL_GUARD` | Mewajibkan \|ESI\| ≥ 0,25σ setelah pergantian tanda agar fluktuasi kecil di sekitar nol tidak memicu peringatan pembalikan kejutan palsu. | Economic Surprise Index (ESI) Calibration |
| **Gerak Minimum Yield Riil untuk Divergensi Emas (bps)** | `5` | `OPERATIONAL_GUARD` | Mewajibkan pergeseran harian minimal 5 bps pada yield riil TIPS 10Y sebelum menandai sesi divergensi nyata antara emas dan yield riil. | Precious Metals Cross-Asset Divergence Monitor |
| **Jumlah Kontrak Minimum Divergensi Luas CFTC COT** | `3` | `OPERATIONAL_GUARD` | Mewajibkan ekstrem posisi serentak pada minimal 3 pasar futures terpantau sebelum menandai kepadatan posisi lintas aset. | Cross-Asset Positioning Concentration Guard |
| **Posisi Bersih Awal Minimum Short-Covering COT (Kontrak)** | `50000` | `OPERATIONAL_GUARD` | Mewajibkan basis posisi jual bersih material (≥ 50.000 kontrak) sebelum mengklasifikasikan pembelian mingguan sebagai short-covering institusional. | CFTC COT Flow Classification Guard |
| **Perubahan Mingguan Minimum Short-Covering COT (Kontrak)** | `10000` | `OPERATIONAL_GUARD` | Mewajibkan pengurangan posisi jual bersih minimal 10.000 kontrak per pekan untuk menyaring penyesuaian roll rutin dari dinamika squeeze aktif. | CFTC COT Flow Classification Guard |
| **Probabilitas Keyakinan Tinggi Keputusan Suku Bunga ECB** | `0.85` | `DAY1_PLACEHOLDER` | Probabilitas dominan ≥ 85% dalam 7 hari jelang rapat Governing Council ECB (konvensi high-conviction). | D-006 ESTRWatch · referensi metodologi |
| **Jendela Pra-Rapat Keyakinan Tinggi ECB (Hari)** | `7` | `DAY1_PLACEHOLDER` | Jendela 7 hari menjelang rapat kebijakan ECB untuk memicu alert keyakinan tinggi. | D-006 ESTRWatch |
| **Impuls Mingguan Minimum Likuiditas Bersih AS ($B)** | `10` | `OPERATIONAL_GUARD` | Menyaring fluktuasi rutin neraca Fed/TGA di bawah $10B agar peringatan likuiditas hanya menyorot injeksi atau penarikan kas yang material. | US Net Liquidity Plumbing Monitor |
| **Return Harian Minimum Emas untuk Divergensi Yield Riil (%)** | `0.5` | `OPERATIONAL_GUARD` | Mewajibkan pergerakan emas spot minimal 0,50% searah kenaikan yield riil sebelum menandai peristiwa pelepasan korelasi safe-haven/bank sentral. | Precious Metals Cross-Asset Divergence Monitor |
| **Inst Alert Cooldown Hours** | `12` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Basis Lev Z** | `-1.5` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Basis Dvp Sofr Bp** | `8` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Xccy Eur Gbp Bp** | `-25` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Xccy Usdjpy Bp** | `-45` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Xccy Proxy Bp** | `-35` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Repo Dvp Sofr Bp** | `15` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Repo Gcf Tri Bp** | `20` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Repo Fsi Funding** | `1.5` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Stable Peg Warn Bp** | `50` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Stable Peg Crit Bp** | `100` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Deribit Slope Min** | `-5` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Deribit Rr25 Min** | `-10` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Deribit Dvol Max** | `80` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Comex Reg Pct Min** | `15` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Comex Drop 5d Pct** | `-8` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Eia Seasonal Z** | `2` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |
| **Inst Alert Eia Cushing Min Mbbl** | `22` | `OPERATIONAL_GUARD` | Kalibrasi Sinyal Utama | Kalibrasi Sinyal Utama |

## Ambang Blok Inflasi

| Parameter | Nilai | Status | Rasional | Referensi |
|---|---|---|---|---|
| **Ambang Peringatan Dini Reakselerasi Inflasi (%)** | `3` | `EMPIRICALLY_VALIDATED` | Keputusan D-004: sweep as-of 261 bulan first-print CPI (2005–2026) memilih 3,0% sebagai batas peringatan dini REACCEL di atas mandat 2% (36 episode, median 3 bulan). | D-004 (rilis terkalibrasi) · parameter blok inflasi |
| **Batas Disinflasi Material Inflasi (%)** | `1` | `LITERATURE_PRIOR` | CPI 3m-ann SA < 1,0% menandakan disinflasi material jauh di bawah rata-rata dekade 2010–2019 (~1,8%) dan target 2%. | parameter blok inflasi |
| **Ambang Konfirmasi Rezim Inflasi Tinggi (%)** | `5` | `LITERATURE_PRIOR` | Ambang konfirmasi rezim inflasi 5,0% berasal langsung dari Neville et al. (2021): desil ke-8 distribusi inflasi AS 1926–2021 di mana return riil saham (−7%), 60/40 (−6%), dan obligasi (−5%) rusak signifikan sementara emas (+13%, t=3,1) dan trend (+25%) unggul. | Neville, Draaisma, Funnell, Harvey & Van Hemert (2021, JPM 47(8)) |
| **Konfirmasi Inflasi Tinggi via CPI SA 3B Disetahunkan** | `true` | `LITERATURE_PRIOR` | Mengaktifkan konfirmasi cepat berbasis laju tahunan 3 bulan SA agar tidak tertinggal 9 bulan dibanding YoY. | parameter blok inflasi · referensi metodologi |
| **Konfirmasi Inflasi Tinggi via CPI Utama YoY** | `true` | `LITERATURE_PRIOR` | Menjaga kesetaraan langsung dengan definisi YoY pada makalah Neville et al. (2021). | Neville et al. (2021, JPM 47(8)) |
| **Jumlah Bulan Beruntun Minimum Rezim Inflasi** | `3` | `LITERATURE_PRIOR` | Durasi minimum 3 rilis CPI bulanan (skala horizon 3 bulan dari aturan 6 bulan paper) untuk mencegah flip-flop kuadran. | Neville et al. (2021) · parameter blok inflasi |
| **Jendela Puncak Historis Episode Inflasi (Bulan)** | `24` | `LITERATURE_PRIOR` | Jendela trailing 24 bulan untuk mendeteksi puncak episode inflasi (mengikuti durasi episode paper 7–48 bulan). | Neville et al. (2021, JPM 47(8)) |
| **Rasio Keluar Rezim Inflasi Tinggi vs Puncak** | `0.5` | `LITERATURE_PRIOR` | Episode REACCEL(high) baru berakhir setelah inflasi jatuh di bawah 50% dari puncak 24 bulannya, mencegah keluar terlalu cepat saat volatil di level tinggi. | Neville et al. (2021, JPM 47(8)) |

[Telusuri Seluruh 1.271 Seri Live (1.200+) di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)
