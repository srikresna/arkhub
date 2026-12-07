import type { WatchGlossaryEntry } from "./watchGlossaryMacro"

export const WATCH_GLOSSARY_QUANT_EXTRA: Readonly<Record<string, WatchGlossaryEntry>> = {
  rr25_risk_reversal: {
    key: "rr25_risk_reversal",
    stage: "local",
    domain: "derivatives",
    titleId: "25-Delta Risk Reversal (RR25 Skew)",
    titleEn: "25-Delta Risk Reversal (RR25 Skew)",
    plainId:
      "Mengukur selisih volatilitas tersirat antara opsi call 25-delta dan opsi put 25-delta pada jatuh tempo yang sama untuk membaca arah permintaan lindung nilai pasar opsi. Nilai positif berarti pasar membayar premi lebih mahal untuk eksposur kenaikan harga, sedangkan nilai negatif berarti pelaku pasar memprioritaskan proteksi penurunan.",
    plainEn:
      "Measures the implied volatility spread between 25-delta call options and 25-delta put options at the same maturity to gauge directional options demand. Positive readings mean upside calls trade richer than puts, while negative readings indicate heavier demand for downside crash protection.",
    formula: "RR_{25Δ}(T) = IV_{25Δ,Call}(T) − IV_{25Δ,Put}(T)",
    foundationId:
      "Risk reversal 25-delta adalah standar meja derivatif FX, komoditas, dan kripto untuk meringkas kemiringan distribusi ekspektasi pasar tanpa terganggu perubahan level volatilitas ATM. Pergeseran cepat RR25 lintas tenor (7H, 30H, 90H) menandakan perubahan posisi konveksitas institusional sebelum harga spot menembus kisaran teknis.",
    foundationEn:
      "The 25-delta risk reversal is the standard FX, commodity, and crypto derivatives metric for directional skew independent of at-the-money volatility levels. Rapid shifts across 7D, 30D, and 90D maturities expose institutional convexity repositioning ahead of spot range breaks.",
    references: [
      "Malz (1997), Estimating the Probability Distribution of the Future Exchange Rate from Option Prices, Journal of Derivatives 5(2)",
      "Castagna (2010), FX Options and Smile Risk, Wiley Finance"
    ],
    marketImpactId:
      "RR25 negatif dalam menandakan ketakutan penurunan yang padat dan risiko likuidasi jangka pendek, sedangkan RR25 positif ekstrem menandakan spekulasi beli yang padat dan rawan pembalikan ke rata-rata.",
    marketImpactEn:
      "Deeply negative RR25 signals heavy downside hedging and near-term liquidation risk, while extreme positive RR25 warns of crowded upside call chasing vulnerable to mean reversion."
  },
  soma_wam: {
    key: "soma_wam",
    stage: "local",
    domain: "macro",
    titleId: "Fed SOMA Weighted Average Maturity (WAM)",
    titleEn: "Fed SOMA Weighted Average Maturity (WAM)",
    plainId:
      "Mengukur rata-rata tertimbang sisa jatuh tempo (dalam tahun) seluruh surat utang US Treasury yang dipegang di portofolio System Open Market Account (SOMA) The Fed. Nilai WAM yang lebih tinggi berarti The Fed menyerap lebih banyak risiko durasi jangka panjang, sedangkan WAM yang memendek berarti pasokan durasi lebih banyak harus diserap pasar swasta.",
    plainEn:
      "Measures the par-weighted average remaining maturity in years of US Treasury securities held in the Federal Reserve System Open Market Account (SOMA). Higher WAM means the Fed absorbs more long-end duration risk, whereas a shortening WAM shifts more duration supply onto private investors.",
    formula: "WAM_{SOMA} = (Σ_{i} ParValue_i × RemainingMaturity_i) / Σ_{i} ParValue_i",
    foundationId:
      "Selain total ukuran neraca, komposisi jatuh tempo portofolio SOMA menentukan seberapa besar risiko durasi (ten-year equivalents) yang ditarik dari pasar obligasi swasta (D'Amico et al., 2012; Greenwood & Vayanos, 2014). Ketika The Fed membiarkan obligasi jangka panjang jatuh tempo atau mengarahkan reinvestasi ke T-Bills bertenor pendek, WAM turun dan mendorong kenaikan term premium.",
    foundationEn:
      "Beyond total balance-sheet size, the maturity mix of SOMA governs how much duration risk (ten-year equivalents) is removed from private hands (D'Amico et al., 2012; Greenwood & Vayanos, 2014). Allowing long-term Treasuries to roll off or reinvesting into short-dated bills reduces WAM and puts upward pressure on term premia.",
    references: [
      "Federal Reserve Bank of New York, System Open Market Account (SOMA) Holdings Report",
      "Greenwood & Vayanos (2014), Bond Supply and Excess Bond Returns, Review of Financial Studies 27(3)"
    ],
    marketImpactId:
      "Penurunan WAM SOMA yang berjalan bersama defisit fiskal besar cenderung melebarkan term premium 10Y/30Y dan menajamkan kurva obligasi; perpanjangan WAM (seperti operasi pembelian tenor panjang) meredam kenaikan yield jangka panjang.",
    marketImpactEn:
      "Declining SOMA WAM alongside heavy fiscal deficits tends to widen 10Y/30Y term premia and steepen the curve; extending WAM through long-end purchases caps long-term yield spikes."
  },
  vanna_charm_greeks: {
    key: "vanna_charm_greeks",
    stage: "local",
    domain: "derivatives",
    titleId: "Dealer Vanna & Charm (Greeks Orde Kedua)",
    titleEn: "Dealer Vanna & Charm Flows (Second-Order Greeks)",
    plainId:
      "Mengukur sensitivitas perubahan delta opsi dealer terhadap perubahan volatilitas tersirat (Vanna) dan terhadap berlalunya waktu menuju jatuh tempo (Charm). Saat Vanna dan Charm positif, penurunan volatilitas atau mendekatnya tanggal kedaluwarsa memicu pembelian lindung nilai mekanis oleh dealer, sedangkan saat negatif keduanya memperkuat tekanan jual.",
    plainEn:
      "Measures how option dealers' delta hedges shift in response to implied volatility changes (Vanna) and the passage of time toward expiration (Charm). Positive Vanna and Charm generate mechanical dealer buying as volatility falls or expiry nears, whereas negative exposures amplify selloffs.",
    formula: "Vanna = ∂Delta / ∂σ = ∂Vega / ∂S · Charm = −∂Delta / ∂t",
    foundationId:
      "Dalam kerangka lindung nilai dinamis Black-Scholes dan Black-76, dealer yang menjalankan buku opsi besar harus terus menyeimbangkan delta futures bukan hanya ketika harga bergerak (Gamma), tetapi juga saat volatilitas turun pasca rilis makro (Vanna) dan seiring peluruhan waktu harian (Charm). Arus mekanis ini paling terasa menjelang kedaluwarsa opsi bulanan ketika posisi open interest terkonsentrasi di sekitar strike utama.",
    foundationEn:
      "Under dynamic Black-Scholes and Black-76 hedging, option dealers rebalance underlying futures not only as spot moves (Gamma), but also as implied volatility resets after macro releases (Vanna) and as time decays daily (Charm). These mechanical re-hedging flows peak around monthly expirations when open interest clusters near major strikes.",
    references: [
      "Haug (2007), The Complete Guide to Option Pricing Formulas, McGraw-Hill",
      "Barbon & Buraschi (2021), Gamma Fragility, Swiss Finance Institute Research Paper"
    ],
    marketImpactId:
      "Kompresi volatilitas pasca FOMC/CPI saat dealer berada di zona Vanna positif sering mendorong reli bertahap pada indeks saham; lonjakan volatilitas pada rezim Vanna negatif dapat mempercepat koreksi harian.",
    marketImpactEn:
      "Post-event volatility compression under positive dealer Vanna frequently supports steady equity grinding higher; volatility spikes under negative Vanna accelerate intraday selloffs."
  },
  cvar_expected_shortfall: {
    key: "cvar_expected_shortfall",
    stage: "main",
    domain: "quant",
    titleId: "CVaR 5% / Expected Shortfall (Risiko Ekor)",
    titleEn: "5% CVaR / Expected Shortfall (Tail Risk)",
    plainId:
      "Mengukur rata-rata kerugian pada 5% skenario terburuk dari distribusi imbal hasil historis atau simulasi, melampaui batas Value at Risk (VaR) biasa. Nilai CVaR yang semakin negatif berarti potensi kerugian saat krisis jauh lebih dalam, sedangkan nilai yang kecil menunjukkan profil risiko ekor yang lebih terkendali.",
    plainEn:
      "Measures the average loss across the worst 5% of historical or simulated return outcomes, capturing tail severity beyond standard Value at Risk (VaR). More negative CVaR values signal deeper crisis-period drawdowns, while smaller losses indicate tighter left-tail control.",
    formula: "CVaR_α = E[ R | R ≤ VaR_α ] · α = 5%",
    foundationId:
      "Artzner et al. (1999) dan Rockafellar & Uryasev (2000) membuktikan bahwa VaR tidak bersifat sub-aditif dan mengabaikan seberapa parah kerugian begitu ambang terlampaui. Expected Shortfall (CVaR) merupakan ukuran risiko koheren yang diadopsi dalam standar risiko pasar Basel III untuk mengevaluasi eksposur aset berdistribusi ekor gemuk seperti kripto, komoditas, dan carry FX.",
    foundationEn:
      "Artzner et al. (1999) and Rockafellar & Uryasev (2000) proved that VaR fails sub-additivity and ignores loss severity past the cutoff. Expected Shortfall (CVaR) is a coherent risk measure adopted by Basel III market-risk standards to evaluate fat-tailed exposures across crypto, commodities, and FX carry.",
    references: [
      "Artzner, Delbaen, Eber & Heath (1999), Coherent Measures of Risk, Mathematical Finance 9(3)",
      "Rockafellar & Uryasev (2000), Optimization of Conditional Value-at-Risk, Journal of Risk 2(3)"
    ],
    marketImpactId:
      "CVaR 5% membantu menetapkan ukuran posisi konservatif pada kuadran makro tertentu sehingga satu kejutan pasar tidak melampaui batas toleransi drawdown portofolio.",
    marketImpactEn:
      "5% CVaR guides conservative position sizing within specific macro regimes so a single left-tail shock does not breach portfolio drawdown limits."
  },
  mahalanobis_turbulence: {
    key: "mahalanobis_turbulence",
    stage: "main",
    domain: "quant",
    titleId: "Indeks Turbulensi Finansial Mahalanobis (Kritzman–Li)",
    titleEn: "Mahalanobis Financial Turbulence Index (Kritzman–Li)",
    plainId:
      "Mengukur seberapa tidak biasa pola pergerakan return lintas aset hari ini dibandingkan perilaku volatilitas dan korelasi historisnya. Nilai tinggi (persentil atas) menandakan pasar sedang mengalami guncangan struktural atau patahan korelasi, sedangkan nilai rendah menandakan perilaku lintas aset yang tenang dan normal.",
    plainEn:
      "Measures how statistically unusual today's joint cross-asset returns are relative to historical volatilities and correlations. High readings (upper percentiles) signal structural market shocks or correlation breakdowns, whereas low readings indicate calm, normal cross-asset behavior.",
    formula: "d_t = (r_t − μ)ᵀ Σ⁻¹ (r_t − μ) / N",
    foundationId:
      "Diperkenalkan Kritzman & Li (2010, Financial Analysts Journal), jarak Mahalanobis menangkap dua sumber stres sekaligus: lonjakan volatilitas ekstrem pada masing-masing aset serta konvergensi atau pembalikan arah korelasi antar aset yang tidak lazim. Indeks ini dihitung secara kausal dengan matriks kovarians bergulir untuk menghindari bias masa depan.",
    foundationEn:
      "Introduced by Kritzman & Li (2010, Financial Analysts Journal), Mahalanobis distance captures both extreme individual asset swings and unusual cross-asset correlation breaks simultaneously. Computing it with rolling causal covariance matrices keeps turbulence detection free of look-ahead bias.",
    references: [
      "Kritzman & Li (2010), Skulls, Financial Turbulence, and Risk Management, Financial Analysts Journal 66(5)",
      "Chow, Jacquier, Kritzman & Lowry (1999), Optimal Portfolios in Good Times and Bad, FAJ 55(3)"
    ],
    marketImpactId:
      "Lonjakan indeks turbulensi ke kuartil atas secara historis bertepatan dengan pengurangan likuiditas mendadak sehingga strategi carry dan posisi ber-leverage perlu dipangkas lebih awal.",
    marketImpactEn:
      "Spikes into the upper turbulence quintile historically coincide with sudden liquidity withdrawal, signaling an early reduction in carry and leveraged risk exposures."
  },
  bsadf_bubble_monitor: {
    key: "bsadf_bubble_monitor",
    stage: "main",
    domain: "quant",
    titleId: "Detektor Gelembung Eksplosif BSADF / PSY (2015)",
    titleEn: "BSADF / PSY (2015) Explosive Bubble Monitor",
    plainId:
      "Menguji secara statistik apakah pergerakan harga suatu aset sudah beralih dari tren normal menjadi fase pertumbuhan parabolik yang eksplosif (akar unit lebih dari satu). Ketika statistik BSADF melampaui nilai kritis 95%, risiko pembalikan tajam meningkat tinggi, sedangkan nilai di bawah batas kritis menandakan pergerakan harga yang masih wajar.",
    plainEn:
      "Statistically tests whether an asset's price path has transitioned from a normal trend into an explosive parabolic regime (explosive autoregressive root). Readings above the 95% critical value warn of elevated crash-reversal risk, while readings below the threshold indicate non-explosive price behavior.",
    formula: "BSADF_{r_2}(r_0) = sup_{r_1 ∈ [0, r_2 − r_0]} ADF_{r_1}^{r_2} · Explosive ⇔ BSADF > CV_{95%}",
    foundationId:
      "Phillips, Shi & Yu (2015, International Economic Review) mengembangkan uji Backward Sup Augmented Dickey-Fuller (BSADF) dan Generalized Sup ADF (GSADF) untuk mendeteksi awal dan akhir beberapa episode gelembung harga secara real-time. Metode ini sangat berguna untuk memisahkan reli fundamental sehat dari lonjakan spekulatif ekstrem pada emas, kripto, dan indeks ekuitas.",
    foundationEn:
      "Phillips, Shi & Yu (2015, International Economic Review) developed the Backward Sup ADF (BSADF) and Generalized Sup ADF (GSADF) tests to date-stamp multiple speculative bubble episodes in real time. The test separates fundamental uptrends from fragile parabolic surges across gold, crypto, and equity indices.",
    references: [
      "Phillips, Shi & Yu (2015), Testing for Multiple Bubbles: Historical Episodes of Exuberance and Collapse in the S&P 500, International Economic Review 56(4)"
    ],
    marketImpactId:
      "Aktivasi sinyal eksplosif BSADF (terutama saat berkorelasi positif dengan aset berisiko lain) menuntut trailing stop lebih ketat dan melarang penambahan leverage baru di puncak reli.",
    marketImpactEn:
      "An active BSADF explosiveness flag, especially alongside rising cross-asset correlation, calls for tighter trailing stops and avoiding fresh leveraged entries at extended highs."
  },
  absorption_ratio: {
    key: "absorption_ratio",
    stage: "main",
    domain: "quant",
    titleId: "Absorption Ratio & ΔAR Z-Score (Kritzman et al.)",
    titleEn: "Absorption Ratio & ΔAR Z-Score (Kritzman et al.)",
    plainId:
      "Mengukur porsi total varians pasar lintas aset yang terserap oleh beberapa komponen utama pertama (PCA), guna mendeteksi seberapa erat seluruh aset bergerak serentak. Nilai AR dan lonjakan ΔAR Z tinggi menandakan pasar rapuh dengan manfaat diversifikasi rendah, sedangkan nilai rendah menandakan diversifikasi lintas aset berjalan sehat.",
    plainEn:
      "Measures the fraction of total cross-asset return variance absorbed by the first few principal components to gauge systemic market coupling. High AR levels and rising ΔAR Z-scores signal a fragile, tightly coupled market where diversification breaks down, while low values indicate healthy cross-asset dispersion.",
    formula: "AR = (Σ_{i=1}^{k} λ_i) / (Σ_{j=1}^{N} λ_j) · ΔAR_Z = (AR_{15d} − AR_{1y}) / σ_{1y}(AR)",
    foundationId:
      "Kritzman, Li, Page & Rigobon (2011, Journal of Portfolio Management) menunjukkan bahwa sebagian besar koreksi besar pasar finansial didahului lonjakan standar ΔAR di atas +1,0σ karena guncangan pada satu aset langsung merambat ke seluruh portofolio. Dalam sistem ini, ΔAR Z > +1,0 secara otomatis memangkas batas ukuran posisi maksimum untuk melindungi modal.",
    foundationEn:
      "Kritzman, Li, Page & Rigobon (2011, Journal of Portfolio Management) showed that most major market drawdowns are preceded by standardized ΔAR spikes above +1.0σ as shocks propagate rapidly across tightly linked assets. Within this terminal, ΔAR Z > +1.0 triggers an automatic position-sizing haircut to protect capital.",
    references: [
      "Kritzman, Li, Page & Rigobon (2011), Principal Components as a Measure of Systemic Risk, Journal of Portfolio Management 37(4)"
    ],
    marketImpactId:
      "Ketika ΔAR Z menembus +1,0σ, kurangi ukuran posisi kotor dan hindari membuka beberapa posisi searah yang sejatinya berbagi faktor risiko makro yang sama.",
    marketImpactEn:
      "When ΔAR Z exceeds +1.0σ, reduce gross sizing and avoid stacking nominally distinct positions that share the same systemic macro risk factor."
  },
  diebold_yilmaz_spillover: {
    key: "diebold_yilmaz_spillover",
    stage: "main",
    domain: "quant",
    titleId: "Indeks Spillover Volatilitas Diebold–Yilmaz (FEVD)",
    titleEn: "Diebold–Yilmaz Connectedness & Spillover Index (FEVD)",
    plainId:
      "Mengukur seberapa besar guncangan pada satu aset atau faktor makro menular ke variasi proyeksi aset lain melalui dekomposisi varians kesalahan prediksi model VAR. Indeks spillover total yang tinggi menandakan penularan risiko lintas pasar sedang dominan, sedangkan nilai rendah menandakan pergerakan aset lebih ditentukan katalis masing-masing.",
    plainEn:
      "Quantifies how much of each asset's forecast error variance stems from shocks originating in other markets using generalized VAR variance decomposition. A high total spillover index signals dominant cross-market contagion, while a low reading means assets trade primarily on idiosyncratic drivers.",
    formula: "TotalSpillover = (Σ_{i≠j} θ̃_{ij}(H) / N) × 100% · Net_i = ToOthers_i − FromOthers_i",
    foundationId:
      "Diebold & Yilmaz (2012, International Journal of Forecasting; 2014, Journal of Econometrics) merancang metrik keterhubungan berarah (To, From, dan Net Spillover) yang tahan terhadap urutan variabel menggunakan Generalized Forecast Error Variance Decomposition (Pesaran & Shin, 1998). Metrik Net Spillover mengidentifikasi sumber utama penularan (net transmitter) vs penerima guncangan (net receiver) lintas saham, obligasi, USD, emas, dan kripto.",
    foundationEn:
      "Diebold & Yilmaz (2012, IJF; 2014, Journal of Econometrics) introduced order-invariant directional connectedness metrics (To, From, and Net Spillover) via Generalized Forecast Error Variance Decomposition (Pesaran & Shin, 1998). Net Spillover identifies which markets act as primary shock transmitters versus shock receivers across equities, bonds, USD, gold, and crypto.",
    references: [
      "Diebold & Yilmaz (2012), Better to Give than to Receive: Predictive Directional Measurement of Volatility Spillovers, International Journal of Forecasting 28(1)",
      "Diebold & Yilmaz (2014), On the Network Topology of Variance Decompositions, Journal of Econometrics 182(1)"
    ],
    marketImpactId:
      "Aset atau faktor dengan Net Spillover positif tertinggi (misalnya yield 10Y atau DXY) adalah sumber utama guncangan yang wajib dipantau lebih dahulu sebelum mengeksekusi posisi pada aset penerima.",
    marketImpactEn:
      "The market or factor with the highest positive Net Spillover (such as 10Y yields or DXY) is the primary shock transmitter to monitor before sizing trades in net-receiver assets."
  },
  granger_lead_lag: {
    key: "granger_lead_lag",
    stage: "main",
    domain: "quant",
    titleId: "Uji Kausalitas Lead-Lag Granger & Koreksi FDR",
    titleEn: "Granger Lead-Lag Causality & BH-FDR Testing",
    plainId:
      "Menguji apakah perubahan historis pada suatu seri makro atau aset (lag 1 hingga K hari) secara statistik membantu memprediksi return aset target melampaui riwayat aset itu sendiri. Nilai p-value dan q-value FDR yang rendah (di bawah 0,05) mengonfirmasi hubungan lead-lag yang sah secara statistik, sedangkan nilai tinggi menandakan tidak ada daya prediksi tambahan.",
    plainEn:
      "Tests whether lagged changes in a macro series or reference asset statistically improve predictions of a target asset's returns beyond the target's own history. Low p-values and Benjamini-Hochberg FDR q-values (below 0.05) confirm a statistically significant lead-lag link, whereas high values indicate no incremental predictive power.",
    formula: "y_t = α + Σ_{k=1}^{p} β_k y_{t−k} + Σ_{k=1}^{p} γ_k x_{t−k} + ε_t · H_0: γ_1 = ... = γ_p = 0",
    foundationId:
      "Uji Granger (1969) mengevaluasi kemampuan prediksi berurutan waktu (predictive causality), bukan kausalitas fisik mutlak, dan mensyaratkan seri stasioner (return atau first difference) agar bebas regresi semu. Karena pengujian ratusan pasangan serentak rawan temuan palsu, sistem ini menerapkan koreksi Benjamini-Hochberg False Discovery Rate (BH-FDR) untuk menyaring sinyal lead-lag yang benar-benar konsisten.",
    foundationEn:
      "Granger (1969) tests temporal predictive precedence rather than structural causation and requires stationary inputs (returns or differences) to avoid spurious regression. Because screening dozens of pairs invites false discoveries, the engine pairs Granger F-tests with Benjamini-Hochberg False Discovery Rate (BH-FDR) adjustment.",
    references: [
      "Granger (1969), Investigating Causal Relations by Econometric Models and Cross-Spectral Methods, Econometrica 37(3)",
      "Benjamini & Hochberg (1995), Controlling the False Discovery Rate, Journal of the Royal Statistical Society Series B 57(1)"
    ],
    marketImpactId:
      "Pasangan lead-lag yang lolos uji q-value < 0,05 memberi sinyal peringatan awal arah aset target beberapa hari sebelumnya; pasangan yang gagal uji FDR harus diperlakukan sebagai kebetulan statistik.",
    marketImpactEn:
      "Lead-lag pairs passing q-value < 0.05 offer actionable early directional context for the lagging asset, while pairs failing FDR control should be treated as statistical noise."
  },
  event_study_car: {
    key: "event_study_car",
    stage: "main",
    domain: "quant",
    titleId: "Event Study & Cumulative Abnormal Return (CAR)",
    titleEn: "Event Study & Cumulative Abnormal Return (CAR)",
    plainId:
      "Mengukur rata-rata akumulasi return aset di sekitar tanggal rilis makro besar (misalnya dari H−5 hingga H+10 terhadap CPI, NFP, atau FOMC) setelah membandingkannya terhadap pola normal. Kurva CAR yang konsisten naik atau turun pasca rilis menunjukkan reaksi lanjutan (post-announcement drift), sedangkan kurva mendatar menunjukkan dampak yang langsung selesai di hari rilis.",
    plainEn:
      "Measures average cumulative asset returns across a window around scheduled macro releases (such as D−5 through D+10 around CPI, NFP, or FOMC) relative to normal drift. Persistent post-release upward or downward CAR slopes reveal multi-day drift, whereas flat paths indicate immediate single-day pricing.",
    formula: "CAR(t_1, t_2) = Σ_{τ=t_1}^{t_2} (R_{i,τ} − E[R_{i,τ}])",
    foundationId:
      "Metodologi event study standar (MacKinlay, 1997) mengelompokkan reaksi historis berdasarkan arah kejutan data (kejutan panas vs dingin) dan menampilkan pita kepercayaan agar trader dapat melihat tidak hanya rata-rata, tetapi juga sebaran hasil historisnya. Penyaringan kausal pada tanggal rilis memastikan tidak ada data revisi yang mencemari pengelompokan kejutan.",
    foundationEn:
      "Standard event-study methodology (MacKinlay, 1997) buckets historical episodes by surprise direction (hot versus cool prints) and reports dispersion alongside average paths. Causal release-date alignment prevents revised figures from distorting historical surprise buckets.",
    references: [
      "MacKinlay (1997), Event Studies in Economics and Finance, Journal of Economic Literature 35(1)",
      "Lucca & Moench (2015), The Pre-FOMC Announcement Drift, Journal of Finance 70(1)"
    ],
    marketImpactId:
      "Pola CAR historis membantu menentukan apakah sebaiknya menahan posisi mengikuti drift pasca-rilis selama 3–5 hari atau segera mengambil keuntungan pada hari rilis (D0).",
    marketImpactEn:
      "Historical CAR profiles help determine whether to hold positions through a 3–5 day post-release drift or harvest gains on the announcement day (D0)."
  },
  walk_forward_ic_sharpe: {
    key: "walk_forward_ic_sharpe",
    stage: "main",
    domain: "audit",
    titleId: "Audit Walk-Forward: Information Coefficient (IC) & Sharpe OOS",
    titleEn: "Walk-Forward Audit: Information Coefficient (IC) & OOS Sharpe",
    plainId:
      "Mengukur kinerja murni di luar sampel (out-of-sample) dari skor sinyal terhadap return 20 hari ke depan melalui korelasi peringkat Spearman (IC) dan rasio return-terhadap-risiko (Sharpe). IC dan Sharpe positif konsisten menandakan model masih relevan di rezim terkini, sedangkan penurunan tajam menandakan peluruhan sinyal sehingga bobot posisi otomatis dipangkas.",
    plainEn:
      "Evaluates strict out-of-sample predictive accuracy of signal scores against forward 20-day returns using Spearman rank correlation (IC) and risk-adjusted return (Sharpe). Consistently positive IC and Sharpe confirm live model efficacy, whereas sharp degradation flags signal decay and triggers an automatic sizing haircut.",
    formula: "IC_t = corr_{Spearman}(Score_t, R_{t→t+20}) · Sharpe_{OOS} = (μ_{OOS} / σ_{OOS}) × √(252/20)",
    foundationId:
      "Evaluasi walk-forward menguji aturan model hanya pada data masa depan yang belum pernah dilihat saat kalibrasi, disertai uji koreksi autokorelasi Newey-West (HAC) untuk horizon bertumpuk 20 hari (Bailey et al., 2014; Grinold & Kahn, 2000). Jika status audit bergulir memburuk (decaying atau underperforming), mesin keputusan memangkas skala eksposur menjadi 0,50× secara otomatis.",
    foundationEn:
      "Walk-forward auditing evaluates model rules strictly on unseen forward windows with Newey-West (HAC) standard errors for overlapping 20-day returns (Bailey et al., 2014; Grinold & Kahn, 2000). When rolling audit status degrades into decaying or underperforming territory, the decision engine enforces an automatic 0.50× risk haircut.",
    references: [
      "Grinold & Kahn (2000), Active Portfolio Management, McGraw-Hill",
      "Bailey, Borwein, Lopez de Prado & Zhu (2014), Pseudo-Mathematics and Financial Charlatanism, Notices of the AMS 61(5)"
    ],
    marketImpactId:
      "Aset dengan IC dan Sharpe OOS positif layak mendapat alokasi risiko penuh saat konfluensi terpenuhi; aset dengan status audit melemah harus dibatasi maksimal setengah ukuran sampai akurasi pulih.",
    marketImpactEn:
      "Assets with positive OOS IC and Sharpe warrant full risk allocation on aligned setups; assets with degrading audit status should be capped at half size until predictive accuracy recovers."
  },
  alfred_vintage_revisions: {
    key: "alfred_vintage_revisions",
    stage: "raw",
    domain: "audit",
    titleId: "Data Vintage ALFRED & Jejak Revisi Makro (Point-in-Time)",
    titleEn: "ALFRED Vintage Data & Macro Revision Tracking (Point-in-Time)",
    plainId:
      "Menyimpan versi angka ekonomi tepat seperti yang pertama kali diumumkan ke publik (first-print) dan melacak setiap revisi resmi berikutnya dari St. Louis Fed ALFRED. Revisi yang besar dan berulang menandakan ketidakpastian pengukuran makro tinggi, sedangkan selisih revisi kecil menandakan rilis awal cukup andal.",
    plainEn:
      "Preserves exact economic figures as originally released to the public (first-print) alongside subsequent official revisions from St. Louis Fed ALFRED. Large or persistent revisions signal elevated measurement noise in headline data, whereas small revisions confirm reliable initial releases.",
    formula: "Revision_t = Value(obs_t, vintage_latest) − Value(obs_t, vintage_first)",
    foundationId:
      "Indikator utama AS seperti NFP, PDB, dan Core PCE sering direvisi beberapa bulan setelah tanggal publikasi awal (Croushore & Stark, 2001). Tanpa arsip point-in-time (PIT) ALFRED, backtest makro mengalami bias kebocoran informasi masa depan karena memakai angka hasil revisi yang belum diketahui trader pada hari transaksi.",
    foundationEn:
      "Headline US series such as payrolls, GDP, and Core PCE undergo material revisions months after initial publication (Croushore & Stark, 2001). Without point-in-time (PIT) ALFRED vintages, historical backtests suffer severe look-ahead bias by feeding revised values unavailable on the actual trade date.",
    references: [
      "Croushore & Stark (2001), A Real-Time Data Set for Macroeconomists, Journal of Econometrics 105(1)",
      "Federal Reserve Bank of St. Louis, ArchivaL Federal Reserve Economic Data (ALFRED)"
    ],
    marketImpactId:
      "Revisi turun berturut-turut pada data tenaga kerja atau PDB (meski angka headline terbaru tampak stabil) sering memicu repricing dovish pada yield 2Y karena pasar menyadari perlambatan telah berlangsung lebih awal.",
    marketImpactEn:
      "Consecutive downward revisions to payrolls or GDP, even alongside a steady headline print, often trigger dovish 2Y yield repricing as markets recognize earlier economic softening."
  },
  market_seasonality: {
    key: "market_seasonality",
    stage: "local",
    domain: "quant",
    titleId: "Market Seasonality Engine (10Y / 15Y / ALL & YTD)",
    titleEn: "Market Seasonality Engine (10Y / 15Y / ALL & YTD)",
    plainId:
      "Peta musiman lintas 39 aset makro menggunakan seri harga tersambung rasio 1973-2026 untuk mengukur tingkat kemenangan bulanan dan kuartalan serta return median historis. Lintasan Year-to-Date (YTD) aktif dibandingkan terhadap pita antar-kuartil P25-P75 untuk menilai apakah pergerakan tahun berjalan sejalan dengan pola musiman.",
    plainEn:
      "Cross-asset seasonality map across 39 macro assets built on ratio-stitched 1973-2026 history to report monthly and quarterly win rates and historical median returns. The live Year-to-Date (YTD) trajectory is tracked against the P25-P75 interquartile envelope to evaluate seasonal alignment.",
    formula: "WinRate_m = (1/N) * Σ I(r_{y,m} > 0) · YTD_Path(d) vs Median & [P25, P75]",
    foundationId:
      "Seluruh transisi dari seri proksi historis ke kontrak berjangka atau spot aktif disambungkan secara rasio agar tanggal sambungan tidak menciptakan lonjakan return buatan. Evaluasi memakai median dan pita P25-P75 supaya satu tahun krisis ekstrem tidak mendistorsi norma musiman.",
    foundationEn:
      "Historical proxy-to-live transitions are ratio-stitched so splice dates never inject artificial return jumps. Using median returns alongside the P25-P75 interquartile envelope prevents single crisis outliers from distorting seasonal norms.",
    references: [
      "Bouman & Jacobsen (2002), The Halloween Indicator, American Economic Review 92(5)",
      "Keloharju, Linnainmaa & Nyberg (2016), Return Seasonalities, Journal of Finance 71(4)"
    ],
    marketImpactId:
      "Berfungsi sebagai konteks waktu dan penentuan ukuran posisi daripada sinyal berdiri sendiri; keselarasan antara arah makro aktif dan jendela musiman positif memperkuat keyakinan swing.",
    marketImpactEn:
      "Serves as timing and sizing context rather than a standalone trigger; alignment between active macro direction and favorable seasonal windows strengthens swing conviction."
  },
  sector_rotation_clock: {
    key: "sector_rotation_clock",
    stage: "main",
    domain: "macro",
    titleId: "Rotasi Sektor & Investment Clock (11 Sektor GICS)",
    titleEn: "Sector Rotation & Investment Clock (11 GICS Sectors)",
    plainId:
      "Kerangka ini memetakan kinerja relatif 11 sektor ekuitas GICS terhadap rezim pertumbuhan dan inflasi (kuadran Dalio) menggunakan skor kekuatan relatif bergaya RRG serta rasio sektor siklikal terhadap defensif. Ketika sektor yang diunggulkan rezim aktif memimpin di kuadran Leading atau Improving, pasar saham mengonfirmasi fase siklus ekonomi yang sedang berjalan.",
    plainEn:
      "This framework maps the relative performance of all 11 GICS equity sectors against the active growth and inflation regime (Dalio quadrant) using RRG-style relative strength scores and a cyclical-to-defensive basket ratio. When sectors favored by the active regime lead in the Leading or Improving quadrants, equity markets confirm the prevailing economic phase.",
    formula:
      "RS_Ratio = clamp(100 + 2 * z_60d(Sector / SPY), 90, 110) · RS_Mom = clamp(100 + 2 * z_20d(Δ_20d(RS_Ratio)), 90, 110) · Cyc/Def = mean(XLY,XLI,XLF,XLK,XLB,XLE) / mean(XLP,XLU,XLV)",
    foundationId:
      "Model Investment Clock diperkenalkan Greetham (2004, Merrill Lynch) untuk mengaitkan fase siklus bisnis dengan kepemimpinan sektor saham, obligasi, dan komoditas. Studi empiris Stangl, Jacobsen & Visaltanachoti (2009) menunjukkan rotasi sektor murni hanya menghasilkan kelebihan return 1,1% hingga 2,3% per tahun bahkan dengan informasi sempurna, sehingga tampilan ini bersifat Display Only dan sebaiknya dipadukan dengan momentum relatif aktual serta rasio siklikal terhadap defensif.",
    foundationEn:
      "The Investment Clock was introduced by Greetham (2004, Merrill Lynch) to link business-cycle phases with leadership across equity sectors, bonds, and commodities. Empirical evidence from Stangl, Jacobsen & Visaltanachoti (2009) finds that pure sector-rotation rules add only 1.1% to 2.3% per year even with perfect foresight, so this view is Display Only and should be paired with live relative momentum and the cyclical-to-defensive ratio.",
    references: [
      "Greetham (2004), The Investment Clock, Merrill Lynch Global Asset Allocation",
      "Stangl, Jacobsen & Visaltanachoti (2009), Sector Rotation over Business-Cycles, Managerial Finance 35(11)"
    ],
    marketImpactId:
      "Penguatan rasio siklikal terhadap defensif di kuadran Goldilocks atau Reflation mendukung konfirmasi tren naik indeks luas, sedangkan rotasi kuat ke XLU, XLP, dan XLV menandakan pasar mulai menghargai perlambatan pertumbuhan.",
    marketImpactEn:
      "A rising cyclical-to-defensive ratio during Goldilocks or Reflation confirms broad equity upside, while persistent leadership in XLU, XLP, and XLV signals markets are pricing slower real growth."
  },
  imf_fiscal_impulse_capb: {
    key: "imf_fiscal_impulse_capb",
    stage: "main",
    domain: "macro",
    titleId: "Impuls Fiskal IMF & Saldo Primer Disesuaikan Siklus (CAPB)",
    titleEn: "IMF Fiscal Impulse & Cyclically Adjusted Primary Balance (CAPB)",
    plainId:
      "Saldo Primer Disesuaikan Siklus (CAPB) mengukur defisit atau surplus anggaran pemerintah di luar pembayaran bunga utang setelah menyaring pengaruh otomatis dari naik turunnya siklus ekonomi. Impuls fiskal adalah kebalikan perubahan tahunan CAPB: nilai positif menandakan pemerintah menambah stimulus belanja atau pemangkasan pajak baru, sedangkan nilai negatif menandakan pengetatan anggaran.",
    plainEn:
      "The Cyclically Adjusted Primary Balance (CAPB) measures a government budget balance excluding interest payments after stripping out automatic tax and spending swings caused by the business cycle. Fiscal impulse is the negative annual change in CAPB: positive values indicate fresh discretionary fiscal stimulus, while negative values indicate fiscal consolidation.",
    formula:
      "FiscalImpulse_t = −(CAPB_t − CAPB_{t−1}) [pp potential GDP] · Expansionary ≥ +0.35 pp · Consolidation ≤ −0.35 pp",
    foundationId:
      "Blanchard (1990, OECD) dan kerangka IMF Fiscal Monitor memisahkan komponen siklus otomatis dari keputusan fiskal diskresioner agar analis dapat mengukur dorongan permintaan riil pemerintah secara akurat. Sistem ini memisahkan data aktual historis (hingga tahun berjalan) dari proyeksi IMF WEO tahun depan secara point-in-time sehingga grafik historis tidak tercampur estimasi masa depan.",
    foundationEn:
      "Blanchard (1990, OECD) and the IMF Fiscal Monitor framework separate automatic cyclical budget swings from discretionary fiscal policy so analysts can isolate true government demand stimulus. This terminal strictly separates historical actuals through the current year from next-year IMF WEO projections to preserve point-in-time integrity.",
    references: [
      "Blanchard (1990), Suggestions for a New Set of Fiscal Indicators, OECD Economics Department Working Paper 79",
      "International Monetary Fund (IMF), Fiscal Monitor & World Economic Outlook DataMapper (GGCBP_G01_PGDP_PT)"
    ],
    marketImpactId:
      "Impuls fiskal positif yang besar mendorong permintaan domestik serta pasokan penerbitan obligasi pemerintah, cenderung menaikkan yield riil jangka panjang dan mendukung mata uang terkait selama kredibilitas utang tetap terjaga.",
    marketImpactEn:
      "A large positive fiscal impulse lifts domestic demand and sovereign bond supply, tending to raise long-term real yields and support the domestic currency while debt sustainability remains credible."
  },
  twin_deficits_g8: {
    key: "twin_deficits_g8",
    stage: "main",
    domain: "macro",
    titleId: "Defisit Kembar & Divergensi Fiskal G8",
    titleEn: "G8 Twin Deficits & Fiscal Divergence",
    plainId:
      "Saldo kembar menjumlahkan saldo anggaran fiskal pemerintah dan saldo transaksi berjalan (current account) sebagai persentase PDB untuk menilai ketergantungan suatu negara pada pendanaan modal asing. Perbandingan lintas ekonomi G8 menunjukkan negara mana yang sedang menjalankan ekspansi fiskal agresif dibanding negara yang melakukan konsolidasi anggaran.",
    plainEn:
      "The twin balance sums a country's government fiscal balance and its current account balance as shares of GDP to measure reliance on external capital funding. Comparing G8 economies highlights which countries are running aggressive fiscal expansion versus those tightening public budgets.",
    formula:
      "TwinBalance_i = FiscalBalance_i + CurrentAccount_i (% GDP) · Spread_{US−G7} = Metric_{US} − mean(Metric_{G7 ex-US})",
    foundationId:
      "Corsetti & Muller (2006) membuktikan bahwa transmisi defisit fiskal ke defisit transaksi berjalan bergantung pada keterbukaan perdagangan dan persistensi belanja publik, sementara Auerbach & Gorodnichenko (2012) menunjukkan pengganda fiskal jauh lebih kuat ketika ekonomi memiliki kapasitas menganggur. Divergensi impuls fiskal AS dibanding G7 ex-US menjadi penggerak struktural penting bagi selisih suku bunga jangka menengah dan pasokan obligasi kedaulatan.",
    foundationEn:
      "Corsetti & Muller (2006) show that transmission from fiscal deficits to external current account deficits depends on trade openness and fiscal persistence, while Auerbach & Gorodnichenko (2012) demonstrate that fiscal multipliers vary sharply across economic slack regimes. Divergence between US and G7 ex-US fiscal impulses acts as a medium-term driver of sovereign bond supply and cross-country rate differentials.",
    references: [
      "Corsetti & Muller (2006), Twin Deficits: Squaring Theory, Evidence and Common Sense, Economic Policy 21(48)",
      "Auerbach & Gorodnichenko (2012), Measuring the Output Responses to Fiscal Policy, American Economic Journal: Economic Policy 4(2)"
    ],
    marketImpactId:
      "Ekonomi dengan defisit kembar yang dalam lebih rentan terhadap kenaikan premi risiko obligasi dan pelemahan mata uang saat likuiditas global mengetat, kecuali ditopang selisih suku bunga riil yang tinggi atau status mata uang cadangan.",
    marketImpactEn:
      "Economies with deep twin deficits face greater vulnerability to rising term premia and currency weakness when global liquidity tightens, unless offset by high real rate differentials or reserve-currency status."
  },
  dollar_smile_theory: {
    key: "dollar_smile_theory",
    stage: "main",
    domain: "macro",
    titleId: "Teori Dollar Smile & Faktor Risiko Global USD",
    titleEn: "Dollar Smile Theory & USD Global Risk Factor",
    plainId:
      "Teori Dollar Smile menjelaskan mengapa dolar AS cenderung menguat di dua kondisi ekstrem yang berlawanan: saat krisis pasar global memicu perburuan aset aman (sayap kiri), dan saat pertumbuhan serta suku bunga AS jauh melampaui negara maju lain (sayap kanan). Dolar AS biasanya melemah di bagian tengah kurva ketika pemulihan ekonomi global berlangsung merata tanpa tekanan pendanaan.",
    plainEn:
      "The Dollar Smile theory explains why the US dollar tends to strengthen in two opposite regimes: during global risk-off stress that triggers safe-haven and dollar funding demand (left wing), and during strong US growth and rate outperformance (right wing). The dollar typically weakens in the middle trough when global economic recovery broadens without funding stress.",
    formula:
      "X = mean_Z252(US_2Y_Spread, ESI_Spread, Policy_Spread, CLI_Spread) · Y = mean_Z252(OFR_FSI, VIX, MOVE, HY_OAS, −XCCY_Basis)",
    foundationId:
      "Stephen Jen (2001, 2005) merumuskan pola kurva U dolar AS untuk membedakan penguatan USD akibat kepanikan likuiditas dari penguatan akibat keunggulan pertumbuhan AS. Penelitian Bank for International Settlements oleh Avdjiev, Du, Koch & Shin (2016, 2019, BIS WP 592 & 695) mengonfirmasi peran ganda USD sebagai barometer risiko global melalui penyimpangan Covered Interest Parity (basis XCCY) dan kontraksi kredit lintas batas.",
    foundationEn:
      "Stephen Jen (2001, 2005) formulated the U-shaped dollar curve to distinguish liquidity-stress rallies from growth-exceptionalism rallies. Bank for International Settlements research by Avdjiev, Du, Koch & Shin (2016, 2019, BIS WP 592 & 695) established the dollar as a global risk factor transmitted through Covered Interest Parity deviations (XCCY basis) and cross-border bank credit.",
    references: [
      "Jen (2001, 2005), The Dollar Smile, Morgan Stanley Global Currency Research",
      "Avdjiev, Du, Koch & Shin (2016/2019), The Dollar, Bank Leverage, and Deviations from Covered Interest Parity, BIS Working Paper 592",
      "Avdjiev, Bruno, Koch & Shin (2019), The Dollar Exchange Rate as a Global Risk Factor, BIS Working Paper 695"
    ],
    marketImpactId:
      "Penguatan USD di sayap kiri menekan ekuitas, kripto, dan mata uang komoditas sekaligus meningkatkan volatilitas lintas aset; penguatan USD di sayap kanan masih dapat berjalan bersamaan dengan ketahanan saham AS, sedangkan posisi di dasar kurva (trough) paling kondusif bagi emas, komoditas, dan mata uang non-USD.",
    marketImpactEn:
      "Left-wing USD strength pressures equities, crypto, and commodity FX alongside rising volatility; right-wing USD strength can coexist with resilient US equities, while the middle trough offers the most supportive backdrop for gold, commodities, and non-USD currencies."
  }
}
