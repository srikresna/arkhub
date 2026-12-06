import type { WatchGlossaryEntry } from "./watchGlossaryMacro"

export const WATCH_GLOSSARY_FX_G8: Readonly<Record<string, WatchGlossaryEntry>> = {
  corra_canada: {
    key: "corra_canada",
    stage: "raw",
    domain: "macro",
    titleId: "CORRA (Canadian Overnight Repo Rate Average · Bank of Canada)",
    titleEn: "CORRA (Canadian Overnight Repo Rate Average · Bank of Canada)",
    plainId:
      "Suku bunga acuan repo semalam bebas-risiko Kanada yang dihitung Bank of Canada dari transaksi repo Government of Canada (GoC) bertenor satu malam dan menggantikan CDOR sebagai jangkar kurva OIS CAD serta basis XCCY USDCAD.",
    plainEn:
      "Canada's overnight risk-free repo benchmark administered by the Bank of Canada from general-collateral Government of Canada repo transactions, replacing CDOR as the canonical anchor for CAD OIS pricing and USDCAD XCCY basis.",
    formula: "Basis_CORRA = (CORRA_t − BoC_Target_t) × 100 bp",
    foundationId:
      "Bank of Canada mempublikasikan CORRA secara harian melalui Valet API untuk mencerminkan biaya pendanaan repo GoC riil di pasar uang Toronto. Ketika CORRA terus diperdagangkan di atas target suku bunga BoC, hal itu menandakan pengetatan saldo penyelesaian perbankan Kanada dan memengaruhi biaya lindung nilai forward USDCAD.",
    foundationEn:
      "The Bank of Canada publishes CORRA daily via its Valet API to measure real general-collateral GoC repo funding conditions. Persistent trading of CORRA above the BoC policy target flags tighter Canadian settlement balances and feeds directly into USDCAD forward hedging costs.",
    references: [
      "Bank of Canada, CORRA Methodology & Valet Statistical API",
      "Du, Tepper & Verdelhan (2018), Deviations from Covered Interest Rate Parity, Journal of Finance 73(3)"
    ],
    marketImpactId:
      "Penyempitan selisih CORRA/GoC 2Y terhadap US SOFR/2Y mendukung penguatan CAD (USDCAD turun); tekanan repo CORRA yang melebar juga dapat memperdalam basis XCCY USDCAD negatif.",
    marketImpactEn:
      "Narrowing CORRA/2Y GoC differentials against US SOFR/2Y supports CAD strength (lower USDCAD); persistent CORRA repo tightness also widens negative USDCAD XCCY basis."
  },
  saron_switzerland: {
    key: "saron_switzerland",
    stage: "raw",
    domain: "macro",
    titleId: "SARON (Swiss Average Rate Overnight · SNB)",
    titleEn: "SARON (Swiss Average Rate Overnight · SNB)",
    plainId:
      "Suku bunga repo semalam terselenggara SIX yang menjadi target operasional resmi Swiss National Bank (SNB) serta dasar kurva forward SARON 1M/3M untuk harga kebijakan moneter Swiss dan basis XCCY USDCHF.",
    plainEn:
      "SIX-administered Swiss secured overnight repo rate serving as the Swiss National Bank's official operational policy anchor and the foundation for 1M/3M forward SARON pricing and USDCHF XCCY basis.",
    formula: "Implied_SNB_Path_bp = (Confed_2Y_t − SARON_ON_t) × 100 bp",
    foundationId:
      "SNB mengarahkan suku bunga pasar uang CHF dekat kebijakan resminya melalui operasi likuiditas dan penetapan bunga berjenjang pada giro bank (sight deposits). Berbeda dari seri majemuk mundur (H6–H8), kurva forward SARON menangkap ekspektasi pasar atas pemangkasan atau kenaikan suku bunga SNB mendatang secara bersih.",
    foundationEn:
      "The SNB steers CHF money-market rates near its policy rate through liquidity operations and tiered sight-deposit remuneration. Forward SARON tenors (distinct from backward-compounded series) isolate market expectations for upcoming SNB rate steps cleanly.",
    references: [
      "Swiss National Bank (SNB), Monetary Policy Implementation & Data Portal",
      "SIX Swiss Exchange, SARON Benchmark Methodology"
    ],
    marketImpactId:
      "Imbal hasil SARON yang sangat rendah atau negatif menjadikan CHF mata uang pendanaan carry utama, namun saat stres risiko global melonjak, repatriasi CHF dan penguatan spot USDCHF turun cepat memicu risiko intervensi SNB.",
    marketImpactEn:
      "Low or negative SARON yields establish CHF as a premier carry funding currency, yet global risk-off surges trigger rapid CHF safe-haven repatriation and heighten SNB FX intervention risk."
  },
  aonia_rba: {
    key: "aonia_rba",
    stage: "raw",
    domain: "macro",
    titleId: "AONIA / RBA Interbank Overnight Cash Rate",
    titleEn: "AONIA / RBA Interbank Overnight Cash Rate",
    plainId:
      "Suku bunga kas antarbank semalam Australia (Cash Rate · RBA Statistical Table F1) yang menjadi acuan resmi Reserve Bank of Australia untuk menentukan posisi kebijakan moneter AUD dan selisih carry terhadap G8.",
    plainEn:
      "Australia's interbank overnight cash rate (RBA Statistical Table F1) serving as the Reserve Bank of Australia's operational policy benchmark for AUD monetary stance and G8 carry differentials.",
    formula: "Implied_RBA_Path_bp = (ACGB_2Y_t − RBA_CashTarget_t) × 100 bp",
    foundationId:
      "Reserve Bank of Australia menerbitkan target suku bunga kas, AONIA aktual, serta kurva obligasi pemerintah Australia (ACGB 2Y/10Y) pada tabel F1/F2/F17. Karena Australia sangat bergantung pada ekspor bijih besi dan batu bara ke Asia, ekspektasi jalur AONIA berinteraksi langsung dengan indeks harga komoditas RBA I2.",
    foundationEn:
      "The Reserve Bank of Australia publishes the Cash Rate Target, realized AONIA, and Australian Government Bond (ACGB 2Y/10Y) curves in tables F1, F2, and F17. Given Australia's bulk-commodity export base, AONIA path repricing interacts tightly with the RBA I2 Index of Commodity Prices.",
    references: [
      "Reserve Bank of Australia, Statistical Tables F1, F2 & F17",
      "Chen, Rogoff & Rossi (2010), Can Exchange Rates Forecast Commodity Prices?, Quarterly Journal of Economics 125(3)"
    ],
    marketImpactId:
      "Repricing hawkish pada ACGB 2Y di atas target AONIA ketika harga komoditas bulk RBA kuat menopang AUDUSD dan AUDJPY; sebaliknya pivot dovish RBA melemahkan AUD lintas pasangan silang.",
    marketImpactEn:
      "Hawkish repricing in 2Y ACGB yields above the AONIA target alongside firm RBA bulk commodity prices bolsters AUDUSD and AUDJPY; dovish RBA pivots weigh across AUD crosses."
  },
  snb_sight_deposits: {
    key: "snb_sight_deposits",
    stage: "local",
    domain: "macro",
    titleId: "SNB Weekly Sight Deposits & Z-Score Intervensi 4-Pekan",
    titleEn: "SNB Weekly Sight Deposits & 4-Week Intervention Z-Score",
    plainId:
      "Saldo giro mingguan bank domestik dan luar negeri di Swiss National Bank (SNB:SIGHT_DEPOSITS_TOTAL) yang dihitung perubahan 4 pekannya terhadap distribusi 52 pekan sebagai proksi frekuensi tinggi intervensi penjualan CHF oleh SNB.",
    plainEn:
      "Weekly domestic and foreign bank sight deposits held at the Swiss National Bank (SNB:SIGHT_DEPOSITS_TOTAL), tracked via its 4-week rolling change Z-score over a 52-week lookback as a high-frequency proxy for SNB FX intervention.",
    formula: "Δ4W = Sight(t) − Sight(t−4) · Z_4W = (Δ4W − μ_52W) / σ_52W · Surge ⇔ Z_4W ≥ +2.0",
    foundationId:
      "Ketika SNB menjual franc Swiss untuk membeli valuta asing demi meredam penguatan CHF berlebihan, bank sentral menciptakan likuiditas CHF baru yang langsung muncul sebagai lonjakan saldo sight deposits setiap Senin pagi waktu Zurich. Meski operasi repo/SNB Bills dapat memengaruhi level agregat, lonjakan Z_4W ≥ +2,0σ tetap menjadi alarm institusional tercepat sebelum laporan kuartalan intervensi resmi dirilis.",
    foundationEn:
      "When the SNB sells Swiss francs to purchase foreign currency and cap excessive CHF appreciation, newly created CHF reserves appear directly as jumps in Monday morning weekly sight-deposit balances. Although SNB Bills and repo absorption modulate baseline levels, a 4-week surge Z ≥ +2.0σ remains the fastest institutional early-warning indicator ahead of quarterly official intervention disclosures.",
    references: [
      "Swiss National Bank (SNB), Weekly Sight Deposits Statistical Release",
      "Kugler (2020), Swiss National Bank Foreign Exchange Interventions and Sight Deposits, Swiss Journal of Economics and Statistics"
    ],
    marketImpactId:
      "Lonjakan Z_4W ≥ +2,0σ memberi peringatan bahwa SNB aktif melawan penguatan CHF, sehingga mengejar posisi jual USDCHF/EURCHF berisiko tinggi terkena pembalikan tajam.",
    marketImpactEn:
      "A 4-week Z-score ≥ +2.0σ warns that the SNB is leaning against CHF strength, raising snapback risk for crowded USDCHF or EURCHF short positions."
  },
  fx_terms_of_trade_icp_bcpi: {
    key: "fx_terms_of_trade_icp_bcpi",
    stage: "local",
    domain: "macro",
    titleId: "Terms of Trade FX Komoditas (RBA I2 · BoC BCPI · RBNZ ToT)",
    titleEn: "Commodity FX Terms of Trade (RBA I2 · BoC BCPI · RBNZ ToT)",
    plainId:
      "Indeks resmi nilai tukar perdagangan komoditas ekspor untuk mata uang komoditas G8: RBA Index of Commodity Prices (I2 Bulk & Total USD untuk AUD), Bank of Canada Commodity Price Index (BCPI Total & Energy untuk CAD), dan RBNZ Commodity Terms of Trade (untuk NZD).",
    plainEn:
      "Official export-weighted commodity terms-of-trade indices for G8 commodity currencies: RBA Index of Commodity Prices (I2 Bulk & Total USD for AUD), Bank of Canada Commodity Price Index (BCPI Total & Energy for CAD), and RBNZ Commodity Terms of Trade (for NZD).",
    formula: "ToT_Score = clip(PctChg_90D(ToT) × 6.0, −100, +100)",
    foundationId:
      "Chen, Rogoff & Rossi (2010) menunjukkan hubungan struktural kuat antara harga komoditas ekspor spesifik negara dengan nilai tukar riil mata uang komoditas (AUD, CAD, NZD). Mengukur perubahan 3 bulan dan 12 bulan indeks resmi bank sentral menghindari bias proksi minyak atau emas tunggal yang tidak mewakili komposisi ekspor bijih besi Australia maupun susu Selandia Baru.",
    foundationEn:
      "Chen, Rogoff & Rossi (2010) document tight structural linkages between country-specific export commodity prices and commodity-currency exchange rates (AUD, CAD, NZD). Tracking official central-bank baskets captures iron-ore/coal for Australia, energy/metals for Canada, and dairy/agriculture for New Zealand far more accurately than generic spot proxies.",
    references: [
      "Chen, Rogoff & Rossi (2010), Quarterly Journal of Economics 125(3)",
      "Reserve Bank of Australia Table I2; Bank of Canada BCPI; Reserve Bank of New Zealand Commodity Price Index"
    ],
    marketImpactId:
      "Perbaikan serentak ToT 3 bulan/12 bulan memperkuat nilai wajar AUD, CAD, dan NZD serta memperbesar skor makro pasangan silang seperti AUDJPY dan CADJPY.",
    marketImpactEn:
      "Broadening 3M and 12M terms-of-trade gains lift fair value for AUD, CAD, and NZD and widen positive macro divergence on crosses such as AUDJPY and CADJPY."
  },
  nelson_siegel_fx_curve: {
    key: "nelson_siegel_fx_curve",
    stage: "local",
    domain: "quant",
    titleId: "Kemiringan Kurva & Faktor Nelson–Siegel FX (2s10s & Level Relatif)",
    titleEn: "FX Yield Curve Slope & Nelson–Siegel Factors (2s10s & Relative Level)",
    plainId:
      "Representasi struktur tenor obligasi pemerintah G8 melalui level pendek (2Y) dan kemiringan kurva (10Y − 2Y) relatif lintas negara untuk memisahkan ekspektasi kebijakan jangka dekat dari siklus pertumbuhan makro.",
    plainEn:
      "Cross-country G8 sovereign yield-curve representation combining relative short-end level (2Y) and curve slope (10Y − 2Y) to separate near-term policy pricing from medium-term macro growth cycles.",
    formula: "Slope_2s10s = (Y_10Y − Y_2Y) × 100 bp · Diff_2Y(B/Q) = (Y_2Y,B − Y_2Y,Q) × 100 bp",
    foundationId:
      "Chen & Tsang (2013) membuktikan bahwa faktor Nelson–Siegel relatif (level, slope, curvature) antar kurva imbal hasil dua negara memiliki daya prediksi signifikan terhadap return kurs FX berhorizon 1 hingga 12 bulan karena merangkum arah suku bunga kebijakan sekaligus risiko pertumbuhan masa depan.",
    foundationEn:
      "Chen & Tsang (2013) demonstrate that relative Nelson–Siegel yield-curve factors (level, slope, and curvature) between two sovereign curves forecast excess currency returns over 1-to-12-month horizons by jointly summarizing monetary policy paths and macro growth expectations.",
    references: [
      "Chen & Tsang (2013), What Does the Yield Curve Tell Us About Exchange Rate Predictability?, Review of Economics and Statistics 95(1)",
      "Nelson & Siegel (1987), Parsimonious Modeling of Yield Curves, Journal of Business 60(4)"
    ],
    marketImpactId:
      "Pelebaran spread 2Y yang disertai pendataran kurva relatif lebih kuat pada mata uang dasar menandakan pengetatan kebijakan hawkish relatif yang umumnya menopang tren FX searah.",
    marketImpactEn:
      "Widening 2Y yield differentials paired with relative curve flattening in the base currency signals hawkish policy divergence that typically supports directional FX trends."
  },
  lustig_verdelhan_dol_carry: {
    key: "lustig_verdelhan_dol_carry",
    stage: "main",
    domain: "quant",
    titleId: "Faktor Risiko FX Lustig–Roussanov–Verdelhan (DOL & HML_FX Carry)",
    titleEn: "Lustig–Roussanov–Verdelhan FX Risk Factors (DOL & HML_FX Carry)",
    plainId:
      "Dekomposisi dua faktor utama pasar valuta asing global: faktor Dollar (DOL, rata-rata return USD terhadap seluruh 7 mayor G8) dan faktor Carry (HML_FX, selisih return keranjang mata uang berbunga tertinggi dikurangi mata uang pendanaan berbunga terendah), distandarkan menjadi Z-score bergulir 20 hari.",
    plainEn:
      "Two-factor canonical decomposition of global FX returns: the Dollar factor (DOL, equal-weighted USD return across all 7 G8 majors) and the Carry factor (HML_FX, high-yielding minus low-yielding funding currencies), standardized as rolling 20-day Z-scores.",
    formula: "DOL = (1/7) Σ r(USD,i) · HML_FX = mean(r_High2) − mean(r_Low2)",
    foundationId:
      "Lustig, Roussanov & Verdelhan (2011, Review of Financial Studies) menunjukkan bahwa lebih dari 80% variasi cross-sectional return mata uang global dijelaskan oleh dua faktor risiko sistematis: risiko Dolar agregat (DOL) dan risiko Carry (HML_FX). Memantau kedua Z-score ini membedakan reli USD luas dari rotasi risk-on carry murni.",
    foundationEn:
      "Lustig, Roussanov & Verdelhan (2011, Review of Financial Studies) show that over 80% of cross-sectional currency return variation is explained by two systematic factors: the Dollar factor (DOL) and the Carry factor (HML_FX). Tracking both Z-scores separates broad USD regime shifts from pure risk-on carry rotation.",
    references: [
      "Lustig, Roussanov & Verdelhan (2011), Common Risk Factors in Currency Markets, Review of Financial Studies 24(11)",
      "Menkhoff, Sarno, Schmeling & Schrimpf (2012), Carry Trades and Global Foreign Exchange Volatility, Journal of Finance 67(2)"
    ],
    marketImpactId:
      "Ketika HML_FX Z negatif tajam sementara DOL Z melonjak positif, pasar sedang berada dalam fase likuidasi carry (carry unwind) di mana JPY/CHF/USD menguat tajam melawan AUD/NZD/CAD.",
    marketImpactEn:
      "Sharp negative HML_FX Z-scores alongside positive DOL Z-scores indicate active carry unwinds where funding currencies (JPY, CHF, USD) rally sharply against high-beta carry currencies (AUD, NZD, CAD)."
  },
  fx_carry_crash_gate: {
    key: "fx_carry_crash_gate",
    stage: "main",
    domain: "quant",
    titleId: "Gerbang Proteksi FX Carry-Crash (RQ-09b · Menkhoff–Brunnermeier)",
    titleEn: "FX Carry-Crash Veto Gate (RQ-09b · Menkhoff–Brunnermeier)",
    plainId:
      "Lapisan proteksi risiko ekor khusus pasangan carry G8 (AUD/NZD/CAD vs JPY/CHF/USD serta USDJPY/USDCHF) yang menyalakan bendera peringatan saat stres finansial global melonjak (OFR FSI ≥ +2,0, VIX ≥ 28, MOVE ≥ 120, atau XCCY USD_SHORTAGE).",
    plainEn:
      "Tail-risk protection overlay for G8 carry pairs (AUD/NZD/CAD against JPY/CHF/USD plus USDJPY/USDCHF) that triggers a veto warning whenever global volatility or funding stress spikes (OFR FSI ≥ +2.0, VIX ≥ 28, MOVE ≥ 120, or XCCY USD_SHORTAGE).",
    formula: "CarryVeto = IsCarryPair(sym) ∧ (OFR_FSI ≥ 2.0 ∨ VIX ≥ 28 ∨ MOVE ≥ 120 ∨ XCCY_SHORTAGE)",
    foundationId:
      "Brunnermeier, Nagel & Pedersen (2008) serta Menkhoff et al. (2012) membuktikan bahwa strategi carry FX memiliki kemiringan negatif ekstrem ('naik tangga, jatuh lewat lift'): saat volatilitas lintas aset dan stres pendanaan dolar melonjak, keuntungan carry berbulan-bulan dapat terhapus dalam beberapa hari. Status saat ini DISPLAY_ONLY_PENDING_RQ09 menunggu kalibrasi penuh studi PIT RQ-09b.",
    foundationEn:
      "Brunnermeier, Nagel & Pedersen (2008) and Menkhoff et al. (2012) establish that FX carry returns exhibit severe negative crash skewness ('up the stairs, down the elevator'): surging global volatility and dollar funding stress wipe out months of interest-rate carry within days. Currently flagged DISPLAY_ONLY_PENDING_RQ09 pending full PIT calibration in RQ-09b.",
    references: [
      "Brunnermeier, Nagel & Pedersen (2008), Carry Trades and Currency Crashes, NBER Macroeconomics Annual 23",
      "Menkhoff, Sarno, Schmeling & Schrimpf (2012), Journal of Finance 67(2)"
    ],
    marketImpactId:
      "Saat gerbang Carry-Crash aktif, hindari membuka posisi beli baru pada pasangan carry berbeta tinggi seperti AUDJPY, NZDJPY, atau CADJPY walaupun selisih suku bunga terlihat lebar.",
    marketImpactEn:
      "When the Carry-Crash gate activates, avoid initiating fresh longs on high-beta carry crosses such as AUDJPY, NZDJPY, or CADJPY even when nominal interest differentials remain wide."
  },
  boj_tankan_di: {
    key: "boj_tankan_di",
    stage: "raw",
    domain: "macro",
    titleId: "BoJ Tankan Large Manufacturing Diffusion Index (DI)",
    titleEn: "BoJ Tankan Large Manufacturing Diffusion Index (DI)",
    plainId:
      "Indeks difusi survei bisnis triwulanan resmi Bank of Japan untuk korporasi manufaktur besar Jepang (% responden menyatakan kondisi 'Menguntungkan' dikurangi 'Tidak Menguntungkan'), menjadi jangkar utama kesiapan BoJ menormalisasi suku bunga.",
    plainEn:
      "Bank of Japan's flagship quarterly corporate sentiment diffusion index for large Japanese manufacturers (% 'Favorable' minus % 'Unfavorable' business conditions), serving as a key BoJ benchmark for policy normalization capacity.",
    formula: "Tankan_DI = %Favorable − %Unfavorable (skala −100 s.d. +100)",
    foundationId:
      "Berbeda dari survei swasta kecil, survei Tankan Bank of Japan mencakup ribuan perusahaan Jepang dengan tingkat respons hampir 99% serta memuat asumsi kurs USDJPY perusahaan dan rencana belanja modal. BoJ secara eksplisit memantau ketahanan Tankan DI bersama Tokyo Core CPI untuk menilai apakah kenaikan suku bunga dapat diserap sektor riil.",
    foundationEn:
      "Unlike small private polls, the BoJ Tankan surveys thousands of Japanese enterprises with ~99% response rates alongside corporate USDJPY budget assumptions and capex plans. The BoJ monitors Tankan resilience alongside Tokyo Core CPI to gauge whether the real economy can absorb further policy rate normalization.",
    references: [
      "Bank of Japan (BoJ), Short-Term Economic Survey of Enterprises in Japan (TANKAN)"
    ],
    marketImpactId:
      "Penguatan Tankan DI di atas ekspektasi bersamaan dengan Tokyo Core CPI di atas 2% meningkatkan probabilitas sikap hawkish BoJ dan mendorong penguatan JPY lintas pasangan silang.",
    marketImpactEn:
      "Stronger-than-expected Tankan DI alongside Tokyo Core CPI above 2% raises the odds of hawkish BoJ repricing and supports broad JPY appreciation across crosses."
  },
  fx_cross_asset_regime_shift: {
    key: "fx_cross_asset_regime_shift",
    stage: "main",
    domain: "quant",
    titleId: "Pergeseran Rezim Korelasi FX ↔ Lintas Aset (20D vs 60D · Anti-Epps)",
    titleEn: "FX ↔ Cross-Asset Correlation Regime Shift (20D vs 60D · Anti-Epps)",
    plainId:
      "Detektor anomali keterkaitan 10 simbol FX G8 terhadap 11 aset non-FX (ekuitas AS, logam, energi, kripto, obligasi TLT) menggunakan log-return harian EOD selaras untuk menandai patahan korelasi |r_20D − r_60D| ≥ 0,35.",
    plainEn:
      "Cross-asset linkage anomaly detector tracking 10 G8 FX symbols against 11 non-FX assets (US equities, metals, energy, crypto, TLT) on aligned daily EOD log-returns to flag correlation breaks where |r_20D − r_60D| ≥ 0.35.",
    formula: "Δr = r_20D − r_60D · RegimeShift ⇔ |Δr| ≥ 0.35 (daily EOD log-returns)",
    foundationId:
      "Menghitung korelasi lintas zona waktu dari bar intraday memicu bias Epps (Epps, 1979) akibat perdagangan tidak sinkron antara Tokyo, London, dan New York. Menggunakan log-return penutupan harian (EOD) selaras ditambah EWMA 15 hari mendeteksi perubahan transmisi makro secara akurat—misalnya ketika USDJPY tiba-tiba berbalik berkorelasi negatif terhadap NQ1 atau XAUUSD lepas dari DXY.",
    foundationEn:
      "Computing cross-timezone correlations from intraday bars introduces severe Epps-effect downward bias (Epps, 1979) from non-synchronous Tokyo, London, and New York sessions. Using aligned daily EOD log-returns paired with a 15-day EWMA cleanly detects structural transmission shifts—such as USDJPY decoupling from NQ1 or gold breaking its inverse DXY link.",
    references: [
      "Epps (1979), Comovements in Stock Prices in the Very Short Run, Journal of the American Statistical Association 74(366)",
      "Forbes & Rigobon (2002), No Contagion, Only Interdependence, Journal of Finance 57(5)"
    ],
    marketImpactId:
      "Patahan korelasi |Δr| ≥ 0,35 memperingatkan bahwa hubungan lindung nilai atau konfirmasi makro lama sedang berubah sehingga asumsi diversifikasi portofolio harus segera ditinjau ulang.",
    marketImpactEn:
      "A correlation break of |Δr| ≥ 0.35 warns that established macro confirmation or hedging links are shifting, requiring immediate re-verification of portfolio diversification assumptions."
  },
  global_39_cb_matrix: {
    key: "global_39_cb_matrix",
    stage: "main",
    domain: "macro",
    titleId: "Matriks 39 Bank Sentral Global & Indeks Difusi Siklus Suku Bunga (BIS WS_CBPOL)",
    titleEn: "Global 39-Central-Bank Policy Matrix & Rate-Cycle Diffusion Index (BIS WS_CBPOL)",
    plainId:
      "Pelacak terpadu suku bunga kebijakan resmi 39 bank sentral global—mencakup seluruh 8 bank sentral G8 ditambah 31 bank sentral Asia/ASEAN (termasuk BI, PBOC, RBI, BoK), Eropa non-Euro, Amerika Latin, dan Timur Tengah/Afrika dari dataset BIS WS_CBPOL—lengkap dengan perubahan 3 bulan/12 bulan serta indeks difusi kenaikan vs pemangkasan bersih.",
    plainEn:
      "Unified policy-rate tracker spanning 39 global central banks—all 8 G8 central banks plus 31 Asia/ASEAN (incl. BI, PBOC, RBI, BoK), non-Euro Europe, Latin America, and MEA central banks from BIS WS_CBPOL—tracking 3M/12M rate changes and the net hiking-versus-cutting diffusion index.",
    formula: "Diffusion_3M = ((N_Hiking − N_Cutting) / N_Active) × 100%",
    foundationId:
      "Dataset Bank for International Settlements (BIS WS_CBPOL) menyediakan deret waktu suku bunga kebijakan terstandarisasi untuk 39 otoritas moneter dunia. Menggabungkan sinyal frekuensi harian bank sentral G8 dengan seri bulanan BIS memungkinkan pemantauan sinkronisasi siklus pelonggaran atau pengetatan global—konvensi tanda positif (+) menandakan pengetatan/kenaikan bersih sedangkan negatif (−) menandakan pelonggaran/pemangkasan bersih.",
    foundationEn:
      "The Bank for International Settlements policy-rate dataset (BIS WS_CBPOL) provides standardized policy rates across 39 monetary authorities worldwide. Merging daily G8 central-bank feeds with BIS monthly series tracks global monetary synchronization—where positive (+) diffusion marks net tightening/hikes and negative (−) diffusion marks net easing/cuts.",
    references: [
      "Bank for International Settlements (BIS), Central Bank Policy Rates Statistics (WS_CBPOL)",
      "Rey (2015), Dilemma Not Trilemma: The Global Financial Cycle and Monetary Policy Independence, NBER WP 21162"
    ],
    marketImpactId:
      "Peralihan difusi global ke zona negatif dalam (siklus pemangkasan tersinkronisasi lintas G8 dan EM) mendorong ekspansi likuiditas global yang konstruktif bagi emas, ekuitas siklikal, dan aset berisiko; sebaliknya lonjakan difusi positif menekan valuasi lintas aset.",
    marketImpactEn:
      "Deep negative global diffusion (synchronized rate-cutting cycles across G8 and EM) expands global liquidity tailwinds for gold, cyclical equities, and risk assets; sharp positive diffusion spikes tighten global financial conditions."
  }
}
