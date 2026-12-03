---
title: "Metodologi Kuantitatif Inti"
description: "Rumusan masalah, formula, bukti empiris, implementasi, dan batasan terdokumentasi pada 8 modul kuantitatif inti."
---

## Rezim Inflasi & Persistensi Inti (Neville–Harvey + MCT)

- **ID**: `inflation_regimes` · **Kategori**: `MACRO` · **Status**: `ACTIVE`

**Masalah yang Diselesaikan:** Headline CPI bulanan terlalu mudah terdistorsi fluktuasi harga bensin/pangan sementara, padahal kerugian riil portofolio saham & obligasi terjadi saat inflasi persisten menembus rezim tinggi dan tidak cepat kembali ke 2%.

```text
3m-ann SA = ((1+m1)(1+m2)(1+m3))^4 − 1 | Pillar C = 0.40·−z(|CorePCE−2%|,60m) + 0.35·−z(|MCT−2%|,60m) + 0.25·−z(|DallasTrim−2%|,60m) | Exit REACCEL(high): rate < 0.50 × peak_24m
```

**Bukti Empiris:** Neville et al. (2021, JPM, dataset AS/UK/Jepang 1926–2021, 34 episode): saat inflasi melampaui desil-8 (≥5%), return riil saham AS −7%/th (t=−4,8), 60/40 −6% (t=−6,0), obligasi 10Y −5% (t=−5,5), sedangkan Emas +13%/th (t=3,1) dan Trend-Following +25%/th (hit 8/8). Di bawah median awal (2,6%), kenaikan inflasi justru bersifat 'deflation relief' yang positif bagi saham.

**Implementasi Produksi:** Pilar C menilai stabilitas menggunakan −z(|π − 2%|) (I-071) atas 3 ukuran inti persisten, memisahkan heat_z bertanda bagi Kuadran Dalio, dan memasang overlay CPI 3m-ann (3,0% peringatan dini D-004; 5,0% konfirmasi; aturan keluar 50% puncak 24 bulan).

**Batasan Diketahui:** Hanya terdapat 8 episode inflasi besar di AS sejak 1926; ΔYoY realisasi tidak sepenuhnya memisahkan shock sementara vs permanen; perubahan struktural ekonomi modern (transisi energi, porsi jasa) membuat koefisien historis bersifat prior arah, bukan ramalan pasti.

**Referensi:**
- Neville, Draaisma, Funnell, Harvey & Van Hemert (2021), 'The Best Strategies for Inflationary Times', JPM 47(8)
- Almuzara, Audoly & Melcangi (2023), 'Multivariate Core Trend Inflation', NY Fed Liberty Street Economics
- Dolmas & Koenig, Federal Reserve Bank of Dallas Trimmed Mean PCE
- docs/methodology/inflation-regimes.md · config/params_block_c.yaml

---

## Excess Bond Premium — Saklar Risiko Ekor Kredit (GZ / EBP)

- **ID**: `excess_bond_premium` · **Kategori**: `CREDIT` · **Status**: `ACTIVE`

**Masalah yang Diselesaikan:** Spread obligasi korporasi mentah mencampurkan dua hal berbeda: probabilitas gagal bayar fundamental emiten dan selera risiko (risk appetite) investor kredit. Saat perantara keuangan tertekan, premi risiko melonjak sebelum resesi tampak di data PDB.

```text
GZ_Spread_t = Expected_Default_Risk_t + EBP_t | Guard Aktif jika EBP_t ≥ +0.50 pp (jeda publikasi +45 hari): INDICES −1 (w=18), CRYPTO −1 (w=12), XAUUSD +1 (w=16); normal → 0 (w=0)
```

**Bukti Empiris:** Gilchrist & Zakrajšek (2012, AER) membuktikan komponen EBP jauh lebih unggul memprediksi kontraksi ekonomi dibanding spread biasa maupun kurva yield. Backtest PIT internal 645 bulan (1973–2026) mengonfirmasi sifat non-linier: pada EBP ≥ +0,50 pp (96 bulan), return 1M US500 kolaps ke +0,03% dengan volatilitas nyaris 2× (6,18% vs 3,63%), sementara XAUUSD mencetak return 3× lipat (+1,03%/bulan).

**Implementasi Produksi:** Dipanen langsung dari Federal Reserve Board (FEDBOARD:EBP, GZ_SPREAD, EBP_RECPROB) sejak 1973. Pada I-075 diubah dari sinyal linear harian menjadi filter risiko ekor asimetris tanpa bias bullish konstan saat normal.

**Batasan Diketahui:** Dirilis bulanan dengan jeda alami ~45 hari (sekitar pertengahan bulan berikutnya), sehingga tidak menangkap flash crash intraday dan harus dibaca bersama MOVE/VIX harian.

**Referensi:**
- Gilchrist & Zakrajšek (2012), 'Credit Spreads and Business Cycle Fluctuations', American Economic Review 102(4)
- Favara, Gilchrist, Lewis & Zakrajšek (2016), 'Updating the Recession Risk and the Excess Bond Premium', FEDS Notes
- docs/calibration_backtest_2026-12-02.md §6

---

## Financial Conditions Impulse on Growth (Fed FCI-G 3Y)

- **ID**: `fcig_impulse` · **Kategori**: `MACRO` · **Status**: `ACTIVE`

**Masalah yang Diselesaikan:** Indeks kondisi finansial tradisional berbasis PCA tidak menimbang seberapa besar tiap variabel (saham, dolar, bunga KPR, spread korporasi, yield 10Y) benar-benar menggerakkan PDB AS dan berapa lama jeda transmisinya.

```text
FCI-G_t = Σ_{j=1..7} w_j(FRB/US) · Δ_3yr(X_{j,t}) [>0 ketat / headwind PDB, <0 longgar] | Sinyal CRYPTO: Δ3m(FCIG_3YR) ≤ −0.20 pp → +1; ≥ +0.20 pp → −1
```

**Bukti Empiris:** Ajello et al. (2023, Federal Reserve Board) menimbang 7 variabel finansial menggunakan pengali model makro FRB/US (jendela lookback 3 tahun & 1 tahun). Audit PIT I-075 menemukan bahwa memakai level mentah FCI-G < 0 di kripto justru ber-IC negatif (−0,155) karena puncak pengetatan kumulatif 3 tahun terjadi di dasar siklus 2022–2023; memakai impuls 3-bulanan (Δ3m) memulihkan kausalitas ekonomi dengan IC positif di BTCUSD (+0,051) dan ETHUSD (+0,091).

**Implementasi Produksi:** Dipanen resmi dari CSV Federal Reserve Board (FEDBOARD:FCIG_3YR, FCIG_1YR, lag publikasi +20d) dan masuk sebagai driver CRYPTO berbobot 14 di asset_impact.py (syarat minimal ≥ 2 rilis).

**Batasan Diketahui:** Dirilis bulanan; revisi koefisien FRB/US atau perubahan struktural sensitivitas suku bunga rumah tangga dapat menggeser besaran persentase poin.

**Referensi:**
- Ajello, Cavallo, Favara, Peterman, Schindler & Sinha (2023), 'A New Index to Measure U.S. Financial Conditions', FEDS Notes
- docs/calibration_backtest_2026-12-02.md §10

---

## Dekomposisi Kurva Yield, r* & Term Premium (Litterman–Scheinkman + ACM)

- **ID**: `yield_curve_decomposition` · **Kategori**: `RATES` · **Status**: `ACTIVE`

**Masalah yang Diselesaikan:** Melihat satu angka 10Y−2Y saja tidak membedakan apakah kurva menajam karena ekspektasi pemangkasan suku bunga darurat (bull steepener resesif) atau karena kenaikan premi risiko fiskal jangka panjang (bear steepener).

```text
Nominal 10Y = Expected Short Path + ACM Term Premium = Real Yield (DFII10) + Breakeven (T10YIE) | Curvature 2s5s10s = 2·y5 − y2 − y10 | 20Y Kink = y20 − (y10+y30)/2
```

**Bukti Empiris:** Litterman & Scheinkman (1991) membuktikan >98% variasi seluruh kurva obligasi dijelaskan 3 faktor ortogonal: Level, Slope, dan Curvature. Engstrom & Sharpe (2019) menunjukkan spread depan (1Y−3M / 18m−3m) lebih akurat dari 10Y−2Y, sedangkan Adrian–Crump–Moench (2013) memisahkan Term Premium secara bebas-arbitrase.

**Implementasi Produksi:** Tab MACRO memuat kurva par US Treasury penuh 13 tenor (1M s.d. 30Y), spread 1Y−3M, 3M−1M, 2s5s10s butterfly, 20Y kink, serta dekomposisi Fisher & NY Fed ACM10Y + HLW r* di Pilar A & B.

**Batasan Diketahui:** Estimasi r* (HLW) diterbitkan kuartalan dengan jeda panjang (+150 hari) dan rentan revisi historis; model ACM bergantung pada stabilitas struktur kovarians obligasi.

**Referensi:**
- Litterman & Scheinkman (1991), 'Common Factors Affecting Bond Returns', Journal of Fixed Income
- Adrian, Crump & Moench (2013), Journal of Financial Economics 110(1)
- Holston, Laubach & Williams (2017; 2023), NY Fed Staff Report 1063
- Engstrom & Sharpe (2019), Financial Analysts Journal 75(4)

---

## Jalur Suku Bunga Tersirat (FedWatch & ESTRWatch SVD Minimum-Norm)

- **ID**: `implied_policy_paths` · **Kategori**: `RATES` · **Status**: `ACTIVE`

**Masalah yang Diselesaikan:** Untuk ECB, rapat Governing Council berlangsung 8×/tahun sementara kontrak futures €STR 3-bulanan (CME ESR) hanya 4×/tahun (kuartalan), sehingga satu kontrak mencakup 1–2 rapat sekaligus dan persamaan OLS biasa menjadi singular (kolaps ±362 bp).

```text
A_kj = |{d ∈ [max(s_k, a+1), e_k) : d ≥ t_j}| / N_k | min_δ Σ_k (A_k·δ − b_k)^2 via SVD lstsq (rcond=1e-6, rank 7/11) | E = |δ_j|/0.25 → P(k·25bp)=1−frac(E), P((k+1)·25bp)=frac(E)
```

**Bukti Empiris:** Verifikasi live ESTRWatch (D-006): matriks desain secara struktural rank-7 dari 11 (4 arah nol eksak). Solusi minimum-norm SVD menghasilkan residual RMS 0,68 bp (jauh di bawah gerbang kualitas 3,0 bp) dengan total probabilitas Σ(ease+hold+hike) = 1,0 di setiap rapat.

**Implementasi Produksi:** arkwatch/transforms/fedwatch.py (30-day Fed Funds ZQ futures + QuikStrike cross-check) dan arkwatch/transforms/ecbwatch.py (ESR kuartalan + anchor fixing ECB:ESTR; menolak kontrak bulanan tipis dan kontrak kedaluwarsa).

**Batasan Diketahui:** Rapat yang berbagi satu kuartal memiliki amplifikasi noise 1/|w1−w2| (~1,86×); spread €STR−DFR dibekukan per snapshot (konvensi resmi CME); libur TARGET diabaikan di v1 (<0,5 bp/kuartal).

**Referensi:**
- CME Group FedWatch Tool Methodology (Characteristic/Mantissa 25bp Grid)
- CME Rulebook Ch. 480 (Three-Month €STR Futures Reference Quarter)
- docs/methodology/estrwatch.md · D-006

---

## Likuiditas Bersih AS & Likuiditas Bank Sentral Global G3 (USD-Normalized)

- **ID**: `global_net_liquidity` · **Kategori**: `LIQUIDITY` · **Status**: `ACTIVE`

**Masalah yang Diselesaikan:** Total aset The Fed (WALCL) saja menipu ketika dana masuk ke rekening kas Treasury (TGA) atau terserap fasilitas Reverse Repo (ON RRP) sehingga tidak beredar di sistem perbankan. Selain itu, aset berisiko global seperti kripto merespons likuiditas gabungan Fed + ECB + BoJ dalam dolar AS.

```text
US NetLiq ($M) = WALCL − TGA − (RRP_B × 1000) | G3 USD ($T) = WALCL_USD + ECBASSETSW_EUR × DEXUSEU + (JPNASSETS_JPY / DEXJPUS)
```

**Bukti Empiris:** Pada backtest PIT 1973–2026 (I-074), Pilar E positif untuk DXY (+0,51, p=0,031) & BTCUSD (+0,50), sedangkan G3 USD Liquidity menjadi driver nomor #1 pada kripto dengan IC +0,1693, FDR 0,0005, dan ΔSharpe ablasi +0,117.

**Implementasi Produksi:** Pilar E menghitung Δ13w Net Liquidity (60%) + Δ13w WRESBAL (40%) dengan satuan terpusat ($M) dan unit test konversi; ark_deep_builders.py membangun G3 USD Liquidity secara strict-aligned terhadap kurs H.10 plus pelacakan SOMA maturity roll-off ($65B p98) & 70%-cap repo specials.

**Batasan Diketahui:** JPNASSETS dirilis bulanan dengan lag ~35 hari sehingga komponen BoJ memperbarui lebih lambat daripada WALCL/ECB mingguan; kurs FX dapat memengaruhi total G3 USD walau neraca lokal tidak berubah (valuasi efek kurs).

**Referensi:**
- Federal Reserve H.4.1 & NY Fed SOMA Holdings API
- Lopez-Salido & Vissing-Jorgensen (2023), 'Reserve Demand, Interest Rate Control, and QT'
- docs/explained/05-block-e-liquidity-fiscal.md

---

## Aliran Institusi, Derivatif CME & Dark-Pool (COT, VOI, CVOL, PCR, FINRA)

- **ID**: `institutional_flow_derivatives` · **Kategori**: `FLOW` · **Status**: `ACTIVE`

**Masalah yang Diselesaikan:** Harga penutupan saja tidak memperlihatkan siapa yang membeli (hedger vs spekulan terleverage), apakah Open Interest bertambah atau sekadar short-covering, maupun ke arah mana institusi membayar premi asuransi opsi.

```text
COT Z = (Net_t − μ_156w) / σ_156w | VOI 4-Quadrant = sign(ΔPrice) × sign(ΔOI) | CVOL Skew = UpVar − DnVar (dibalik pada JPVL→USDJPY) | FINRA Ratio = ΣShort / ΣTotal
```

**Bukti Empiris:** Hasil PIT I-074 mengonfirmasi nilai tinggi struktur opsi & arus institusi: cme_options_pcr (INDICES IC +0,5128, FDR 0,0032; CRYPTO IC +0,3302, FDR 0,0413), cvol_skew FX (FDR 0,0018), cme_flow CRYPTO (IC +0,2809, FDR 0,0059), dan Spot ETF 5D flow di kripto (IC +0,4379).

**Implementasi Produksi:** Diambil dari CFTC Socrata (13 kontrak, lag +3d), CME settlements/VOI/CVOL/options (diurutkan kronologis per expiry, I-069), FINRA multi-venue aggregation (I-070), Farside/SPDR/SLV ETF, dan SEC EDGAR Form 4 (deduplikasi joint-owner, I-070).

**Batasan Diketahui:** Dataset Fase 1 (CVOL, CME Options, Breadth, FINRA) baru terakumulasi sejak Agustus–Oktober 2026 (~3 bulan overlap), sehingga bukti statistik multi-siklusnya belum matang dan wajib dire-kalibrasi pada Mar–Sep 2027.

**Referensi:**
- Cheng, Kirilenko & Xiong (2015), 'Convective Risk Flows in Commodity Futures Markets', Review of Financial Studies
- CME Group CVOL & VOI Specifications · FINRA Reg SHO · CFTC Disaggregated/TFF
- docs/explained/07-block-g-positioning-cot.md · docs/explained/08-block-h-flows.md

---

## NLP News Intelligence (Aktif) & HMM Regime Detection (Ditolak Pasca-Uji RQ-05)

- **ID**: `nlp_and_hmm` · **Kategori**: `INTEL_EXPERIMENTAL` · **Status**: `PARTIAL_EXPERIMENTAL`

**Masalah yang Diselesaikan:** Berita makro dan komunikasi bank sentral (FOMC, Beige Book, SLOOS) tidak berbentuk angka terstruktur; sementara pada sisi rezim makro, muncul pertanyaan apakah model statistik laten (HMM) dapat menambah nilai prediktif di atas Kompas Utama v2.

```text
NLP Decay = Σ (sign(stance) · magnitude · confidence · exp(−ln(2) · Δt / T_half)) | HMM (Ditolak RQ-05): K=3 DiagGaussianHMM, filtered P(S_t | x_{1:t}), expanding PIT 2010–2026
```

**Bukti Empiris:** Lapisan NLP News Sentiment berjalan aktif di produksi (IC overlap FX +0,3989, FDR 0,0060) dengan pemisahan ketat L1/L2 (evidence_quote wajib). Uji PIT OOS RQ-05 (2010–2026, n=4.238 hari, 204 refit bulanan, strictly filtered P(S_t|x_{1:t}) lintas 3 set fitur) membuktikan 3-state GaussianHMM GAGAL gerbang produksi (0/12 kombinasi mencapai ≥3/5 aset): HMM standalone ber-Sharpe negatif di ES1 (−0,28 s.d. −0,73, p=0,030) & NQ1 (−0,26 s.d. −0,67), overlay menurunkan Sharpe indeks AS, dan agreement vs Kompas hanya 44–61%. Sistem tetap memakai Chauvet–Piger resmi (FMP:RECESSION_PROB) dan gerbang transparan EBP/Pilar F/G3.

**Implementasi Produksi:** arkwatch/signals/sentiment.py memakai half-life ln(2) eksak (I-069) + 6 seri Fed communications tone. Kode audit HMM disimpan read-only di arkwatch/qa/hmm_pit_study.py sebagai bukti empiris negatif dan TIDAK diaktifkan di produksi.

**Batasan Diketahui:** NLP bergantung pada ketersediaan endpoint LLM (degradable, dicatat di fetch_log sejak I-066). Pada HMM, transisi state yang persisten (59–92 hari) membuatnya terlambat masuk krisis cepat (COVID-19 18–19 Mar 2020) dan mem-veto fase pemulihan; selain itu PHILLY:ADS di DB baru memiliki 16 observasi (2026-08+).

**Referensi:**
- Tetlock (2007), 'Giving Content to Investor Sentiment', Journal of Finance 62(3)
- Hamilton (1989), Econometrica 57(2) · Kim & Nelson (1999) · Chauvet & Piger (2008, JMCB)
- docs/methodology/ai-agent-architecture.md · docs/methodology/hmm-regime-detection.md
- docs/research/rq05_hmm_pit_study_2026-12-02.md
