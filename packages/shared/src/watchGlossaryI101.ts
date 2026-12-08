import type { WatchGlossaryEntry } from "./watchGlossaryMacro"

export const WATCH_GLOSSARY_I101: Readonly<Record<string, WatchGlossaryEntry>> = {
  dealer_gex_zero_gamma: {
    key: "dealer_gex_zero_gamma",
    stage: "main",
    domain: "derivatives",
    titleId: "Dealer GEX & Zero-Gamma Flip (Black-76)",
    titleEn: "Dealer GEX & Zero-Gamma Flip (Black-76)",
    plainId: "Estimasi eksposur gamma dolar dealer per pergerakan 1% futures menggunakan model Black-76 pada open interest opsi CME, beserta titik harga Zero-Gamma Flip di mana rezim hedging dealer berubah dari meredam volatilitas (Positive Gamma) menjadi memperbesar pergerakan (Negative Gamma).",
    plainEn: "Estimated dealer dollar gamma exposure per 1% futures move using Black-76 on CME options open interest, together with the Zero-Gamma Flip level where dealer hedging transitions from volatility-dampening (Positive Gamma) to volatility-amplifying (Negative Gamma).",
    formula: "GEX_i(F) = s_i · Γ_B76(F,K_i,T_i,r,σ_i) · OI_i · M · F² · 0.01 · NetGEX(F_flip) = 0",
    foundationId: "Berbeda dari posisi dealer berlabel pelanggan (OPRA/ISEE), OI opsi bursa bersifat unsigned sehingga memakai konvensi standar institusional (s = +1 call, −1 put) sebagai proksi yang harus dibaca dengan kehati-hatian pada komoditas/FX. Pada kontrak kuotasi terbalik (6J/6C/6S), perhitungan GEX dilakukan pada ruang CME asli lalu dipetakan ke spot (1/K) dengan penukaran label dinding Call/Put.",
    foundationEn: "Because exchange OI is unsigned (not customer-tagged OPRA/ISEE dealer inventory), GEX applies the institutional proxy sign convention (s = +1 call, −1 put) with explicit caveats in commodities/FX. For inverse-quoted FX futures (6J/6C/6S), Black-76 GEX is computed in native CME space and mapped to spot (1/K) with inverted Call/Put wall labels.",
    references: [
      "Black (1976), Journal of Financial Economics",
      "Barbon & Buraschi (2021), Gamma Fragility",
      "Ni, Pearson & Poteshman (2005; 2021), Journal of Financial Economics"
    ],
    marketImpactId: "Di atas Zero-Gamma Flip (Positive Gamma), hedging dealer cenderung menekan lonjakan intraday dan menahan harga di dekat Call/Put Wall; di bawahnya (Negative Gamma), breakout mudah mengalami akselerasi.",
    marketImpactEn: "Above Zero-Gamma Flip (Positive Gamma), dealer re-hedging dampens intraday swings and pins price near OI walls; below it (Negative Gamma), directional moves tend to accelerate."
  },
  cta_trend_pivots: {
    key: "cta_trend_pivots",
    stage: "main",
    domain: "derivatives",
    titleId: "CTA Trend-Following Pivots (Multi-Horizon TSMOM)",
    titleEn: "CTA Trend-Following Pivots (Multi-Horizon TSMOM)",
    plainId: "Komposit sinyal tren time-series momentum (20/50/100/200 hari) yang dinormalisasi volatilitas EWMA 60 hari beserta level harga pivot eksak hari berikutnya P*(τ) yang memicu perubahan posisi dana sistematis CTA (Flat, +1, +2, −1, −2).",
    plainEn: "Multi-horizon time-series momentum trend composite (20/50/100/200D) scaled by 60D EWMA volatility, paired with exact next-day pivot prices P*(τ) where systematic CTA models shift positioning (Flat, +1, +2, −1, −2).",
    formula: "s_{h,t} = clip(ln(P_t/P_{t-h}) / (σ_{d,t}√h), −2, +2) · S_t = ¼Σ s_{h,t} · f(P*(τ)) = τ",
    foundationId: "Pendekatan Moskowitz–Ooi–Pedersen (2012) dan Baltas–Kosowski (2013/2020) membagi return multi-horizon dengan volatilitas terkalibrasi agar tidak whipsaw seperti sinyal biner. Dengan menahan σ_{d,t} konstan pada EOD, fungsi komposit S_{t+1}(P) bersifat monoton sehingga level pemicu beli/jual CTA dapat diselesaikan eksak dengan bisection.",
    foundationEn: "Following Moskowitz, Ooi & Pedersen (2012) and Baltas & Kosowski (2013/2020), vol-scaled multi-horizon trend t-stats avoid binary whipsaws. Holding EOD σ_{d,t} fixed makes S_{t+1}(P) monotonic so exact next-day CTA flip levels P*(τ) solve cleanly via bisection.",
    references: [
      "Moskowitz, Ooi & Pedersen (2012), Time Series Momentum, JFE",
      "Baltas & Kosowski (2013; 2020), Demystifying Time-Series Momentum Strategies"
    ],
    marketImpactId: "Penembusan level pivot CTA (terutama ambang Flat τ=0 atau ±1) sering memicu arus mekanis berlapis selama beberapa sesi yang memperkuat tren atau mempercepat stop-run.",
    marketImpactEn: "Breaching CTA pivot thresholds (especially Flat τ=0 or ±1) frequently unleashes multi-session systematic flows that reinforce breakouts or accelerate trend reversals."
  },
  vol_control_deleveraging: {
    key: "vol_control_deleveraging",
    stage: "main",
    domain: "derivatives",
    titleId: "Vol-Control Mechanical Leverage & Deleveraging Trigger",
    titleEn: "Vol-Control Mechanical Leverage & Deleveraging Trigger",
    plainId: "Model leverage mekanis dana target-volatilitas (seperti S&P Risk Control) yang menyesuaikan eksposur berdasarkan maksimum volatilitas terealisasi 10/20/60 hari, beserta ambang kejutan harian eksak |r*_{t+1}| yang memaksa penjualan otomatis.",
    plainEn: "Mechanical target-volatility fund leverage model (S&P Risk Control convention) scaling exposure by max(RV10, RV20, RV60), plus the exact closed-form 1-day shock |r*_{t+1}| that forces mechanical deleveraging.",
    formula: "L_t = min(L_max, σ_target / max(RV10, RV20, RV60)) · |r*_{t+1}| = √max(0, (10/A)σ_trig² − Σ_{i=0..8} r_{t-i}²)",
    foundationId: "Dana vol-control dan risk-parity institusional menggunakan jendela maksimum antara volatilitas cepat (10D/20D) dan lambat (60D) agar merespons lonjakan volatilitas seketika namun menaikkan leverage kembali secara lambat (Moreira & Muir, 2017). Solusi tertutup |r*_{t+1}| memetakan tepat seberapa besar guncangan 1 hari yang memicu suplai mekanis.",
    foundationEn: "Institutional vol-control and risk-parity mandates take the conservative max of fast (10D/20D) and slow (60D) realized volatility, cutting exposure rapidly on shocks while re-levering slowly (Moreira & Muir, 2017). The closed-form trigger |r*_{t+1}| identifies the exact 1-day move that triggers forced supply.",
    references: [
      "Moreira & Muir (2017), Volatility-Managed Portfolios, Journal of Finance 72(4)"
    ],
    marketImpactId: "Ketika leverage mendekati L_max dan |r*_{t+1}| mengecil di bawah 1,5%, satu hari koreksi tajam cukup memicu aksi jual mekanis lanjutan lintas ekuitas dan aset berisiko.",
    marketImpactEn: "When leverage sits near L_max and |r*_{t+1}| compresses below 1.5%, a single sharp down-day can trigger follow-through mechanical selling across risk assets."
  },
  meucci_pca_neff: {
    key: "meucci_pca_neff",
    stage: "main",
    domain: "quant",
    titleId: "Meucci (2009) Correlation PCA & Effective Number of Bets (N_eff)",
    titleEn: "Meucci (2009) Correlation PCA & Effective Number of Bets (N_eff)",
    plainId: "Ukuran jumlah taruhan independen sejati (N_eff Shannon & HHI) dalam portofolio aktif menggunakan dekomposisi PCA matriks korelasi dengan bobot terekspansi volatilitas, sehingga beberapa posisi yang tampak berbeda namun didorong satu faktor makro langsung terdeteksi.",
    plainEn: "True independent bet count (Shannon & Herfindahl N_eff) across an active book via Correlation-matrix PCA with vol-scaled weights, revealing hidden single-factor crowding across nominally distinct positions.",
    formula: "R = D⁻¹ΣD⁻¹ = EΛEᵀ · w_vol = Dw · v_k = (Eᵀw_vol)_k² λ_k · p_k = v_k/Σv · N_eff = exp(−Σ p_k ln p_k)",
    foundationId: "Meucci (2009) membuktikan bahwa diversifikasi bobot nominal menyesatkan ketika korelasi antar-aset tinggi. Menjalankan PCA pada matriks korelasi R dengan eksposur berbobot volatilitas w_vol = Dw menjaga varians portofolio tetap eksak sekaligus mencegah satu aset bervolatilitas ekstrem (seperti BTC) membajak PC1. Penyusutan Ledoit-Wolf diterapkan saat W < 3N atau matriks ill-conditioned.",
    foundationEn: "Meucci (2009) showed that nominal weight diversification misstates true risk when cross-asset correlations cluster. Running PCA on the correlation matrix R with vol-weighted exposure w_vol = Dw preserves exact portfolio variance while preventing high-vol assets (like BTC) from mechanically dominating PC1, regularized with Ledoit-Wolf shrinkage when W < 3N.",
    references: [
      "Meucci (2009), Managing Diversification, Risk",
      "Ledoit & Wolf (2004), Journal of Multivariate Analysis"
    ],
    marketImpactId: "Jika N_eff turun di bawah max(1.5, 0.45·N) atau PC1 menyerap ≥65% varians, portofolio sejatinya hanya memegang satu taruhan makro dan rawan drawdown serentak.",
    marketImpactEn: "When N_eff falls below max(1.5, 0.45·N) or PC1 absorbs ≥65% of variance, the book effectively holds one macro bet and faces synchronized drawdown risk."
  },
  macro_fair_value_z: {
    key: "macro_fair_value_z",
    stage: "main",
    domain: "quant",
    titleId: "Cross-Asset Macro Fair-Value Residual Z (PIT Ridge + ECM Gate)",
    titleEn: "Cross-Asset Macro Fair-Value Residual Z (PIT Ridge + ECM Gate)",
    plainId: "Skor valuasi relatif aset terhadap fundamental makronya menggunakan regresi Ridge bergulir 504 hari bebas lookahead (strict PIT), dilengkapi gerbang Error-Correction Model (ECM) untuk mendeteksi apakah aset benar-benar mean-reverting atau sedang mengalami regime decoupling struktural.",
    plainEn: "Strict point-in-time 504D rolling Ridge valuation residual Z-score against orthogonal macro drivers, guarded by an Error-Correction Model (ECM) half-life and OOS R² gate that flags structural regime decoupling.",
    formula: "e_t = y_t − (β̂₀ + z_tᵀβ̂_{t-1}) · Z_FV = (e_t − ē_{126}) / s_{e,126} · Δe = α + γe_{t-1}",
    foundationId: "Mengikuti kerangka BEER Clark & MacDonald (1998) dan uji kointegrasi Engle–Granger (1987), standarisasi prediktor dan penalti Ridge dilakukan ketat pada jendela [t−W, t−1] agar residual e_t murni out-of-sample. Gerbang ECM menandai kondisi terlepas dari rezim (regime decoupled) bila half-life > 60 hari, t_γ > −2.87 (nilai kritis 5% Dickey–Fuller univariat OOS N=1 MacKinnon 2010 pada T=252, cvBasis = OOS_DF_N1_5PCT), atau R²_OOS ≤ 0, yang krusial untuk mencegah pelabelan keliru saat break struktural seperti pembelian emas bank sentral pasca-2022.",
    foundationEn: "Building on Clark & MacDonald (1998) BEER models and Engle & Granger (1987), predictors are standardized and Ridge-fitted strictly on [t−W, t−1] so e_t is pure out-of-sample. The ECM gate flags a regime-decoupled state whenever half-life > 60D, t_γ > −2.87 (MacKinnon 2010 N=1 constant-only OOS Dickey–Fuller 5% critical value at T=252, cvBasis = OOS_DF_N1_5PCT), or OOS R² ≤ 0, avoiding false rich/cheap calls during structural breaks such as post-2022 central-bank gold demand.",
    references: [
      "Clark & MacDonald (1998), Exchange Rates and Economic Fundamentals (IMF WP 98/67)",
      "Hoerl & Kennard (1970), Ridge Regression, Technometrics",
      "Engle & Granger (1987), Co-Integration and Error Correction, Econometrica"
    ],
    marketImpactId: "Saat masih terkointegrasi, |Z_FV| ≥ 2.0 menandakan dislokasi valuasi makro yang rawan kembali ke rata-rata; saat kondisi regime decoupled aktif, sinyal valuasi tidak boleh dipakai melawan tren struktural.",
    marketImpactEn: "When cointegrated, |Z_FV| ≥ 2.0 highlights macro valuation dislocations prone to mean-reversion; when regime decoupling fires, valuation Z should not be faded against structural trends."
  },
  g7_cb_pricing_matrix: {
    key: "g7_cb_pricing_matrix",
    stage: "main",
    domain: "macro",
    titleId: "G8 Central Bank Pricing Matrix & Divergensi Kebijakan (8 Bank Sentral)",
    titleEn: "G8 Central Bank Pricing Matrix & Policy Divergence (8 Central Banks)",
    plainId: "Matriks terpadu harga pasar ekspektasi suku bunga 8 bank sentral G8 (Fed, ECB, BoE, BoJ, RBA, BoC, SNB, RBNZ) yang membandingkan rapat berikutnya, total bps terharga 12 bulan, suku bunga terminal, dan selisih divergensi kebijakan terhadap The Fed.",
    plainEn: "Unified short-end rate pricing matrix across all 8 G8 central banks (Fed, ECB, BoE, BoJ, RBA, BoC, SNB, RBNZ), comparing next-meeting implied bps, 12-month priced path, terminal rate, and policy divergence versus the Fed.",
    formula: "−ln DF(T_k) = Σ_j (n_{k,j}/B) · f_j · Policy_Div_vs_Fed_bp = Priced_12M_CB − Priced_12M_Fed",
    foundationId: "Setiap bank sentral dibootstrap sesuai konvensi kurva pasar uang aslinya: FedWatch & ECB €STR OIS, BoE SONIA OIS dalam ruang log-DF kontinu (menghindari bias +8–12 bp), BoJ JSDA TRR ACT/365 dengan penanda specialness repo, RBA F1/F17 zero-coupon dengan catatan swap-spread, BoC Valet CORRA/2Y GoC, SNB SARON forward H2–H5 (bukan H6–H8 backward compound), serta RBNZ OCR/BKBM & NZD Swap dalam ruang log-DF kontinu.",
    foundationEn: "Each central bank is bootstrapped in its native money-market convention: FedWatch and ECB €STR OIS, BoE SONIA OIS in continuous log-DF space (avoiding the +8–12bp compounding trap), BoJ JSDA TRR ACT/365 with GC-repo specialness flagging, RBA F1/F17 zero-coupon with swap-spread caveat, BoC Valet CORRA/2Y GoC, SNB forward SARON H2–H5 (excluding backward compound H6–H8), and RBNZ OCR/BKBM & NZD Swap curves in continuous log-DF space.",
    references: [
      "Bank of England Yield Curve & OIS Methodology",
      "ECB €STR Forward Curve Bootstrapping",
      "Reserve Bank of Australia Statistical Tables F1 & F17",
      "Reserve Bank of New Zealand (RBNZ) OCR, BKBM & NZD Swap Curve Statistics"
    ],
    marketImpactId: "Pergeseran divergensi ekspektasi 12M antar 8 bank sentral G8 merupakan pendorong primer tren kurs FX mayor (EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, NZDUSD) beserta seluruh pasangan silang G8.",
    marketImpactEn: "Shifts in 12M priced policy divergence across the 8 G8 central banks are the primary structural driver of major FX trends (EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, NZDUSD) and all G8 crosses."
  },
  biggs_credit_impulse: {
    key: "biggs_credit_impulse",
    stage: "main",
    domain: "macro",
    titleId: "Biggs–Mayer–Pick (2010) Credit Impulse Tiongkok",
    titleEn: "Biggs–Mayer–Pick (2010) China Credit Impulse",
    plainId: "Turunan kedua aliran kredit baru sektor swasta Tiongkok terhadap PDB nominal 4 kuartal (diukur dalam % PDB), membedakan percepatan kredit baru dari sekadar level stok utang/PDB.",
    plainEn: "Second derivative of China private-sector credit flow scaled by 4-quarter nominal GDP (% of GDP), isolating credit acceleration rather than static debt-to-GDP levels.",
    formula: "CI_4Q,t = (C_t − C_{t-4})/Y_t − (C_{t-4} − C_{t-8})/Y_{t-4} · Y_t = 100 · C_XDC,t / R_770,t",
    foundationId: "Biggs, Mayer & Pick (2010, DNB WP 248) menunjukkan bahwa pertumbuhan permintaan riil dan komoditas industri didorong oleh perubahan aliran kredit baru (turunan kedua stok kredit), bukan pertumbuhan stok kredit semata. Dengan menggabungkan BIS WS_TC XDC dan rasio % PDB (770), PDB nominal implisit Y_t direkonstruksi eksak tanpa galat bias pertumbuhan nominal.",
    foundationEn: "Biggs, Mayer & Pick (2010, DNB WP 248) demonstrated that real demand and industrial commodity cycles track the change in new credit flows (the second derivative of credit stock) rather than stock growth alone. Combining BIS WS_TC domestic-currency credit (XDC) with % GDP ratios (770) recovers exact nominal GDP Y_t without growth-wedge distortion.",
    references: [
      "Biggs, Mayer & Pick (2010), Credit and Economic Recovery, DNB Working Paper No. 248",
      "BIS Total Credit Statistics (WS_TC)"
    ],
    marketImpactId: "Pembalikan naik Credit Impulse Tiongkok secara historis mendahului reli tembaga (HG1), AUDUSD, komoditas industri, dan saham emerging markets dengan jeda 6–9 bulan.",
    marketImpactEn: "Inflections higher in China's Credit Impulse historically lead copper (HG1), AUDUSD, industrial commodities, and EM risk assets by 6–9 months."
  },
  ici_weekly_flows: {
    key: "ici_weekly_flows",
    stage: "raw",
    domain: "flow",
    titleId: "ICI Weekly Combined Mutual Fund & ETF Flows",
    titleEn: "ICI Weekly Combined Mutual Fund & ETF Flows",
    plainId: "Estimasi arus dana bersih mingguan gabungan reksa dana dan ETF AS resmi dari Investment Company Institute ($M) yang dipecah ke ekuitas domestik, ekuitas global, obligasi kena pajak, obligasi daerah, hybrid, dan komoditas.",
    plainEn: "Official Investment Company Institute weekly estimated combined US mutual fund and ETF net flows ($M), broken down across domestic equity, world equity, taxable bond, municipal bond, hybrid, and commodity funds.",
    formula: "Net_Flow_Weekly($M) = Est_Weekly_MF_Flow + Est_Weekly_ETF_Issuance",
    foundationId: "Berbeda dari arus ETF harian saja yang sering tersamar oleh rotasi dari mutual fund ke ETF, laporan gabungan mingguan ICI menangkap permintaan riil rumah tangga dan institusi AS secara utuh (diparsing ketat dari blok tabel mingguan agar tidak bercampur baris bulanan).",
    foundationEn: "Unlike ETF-only flow trackers that can conflate mutual-fund-to-ETF conversions with net inflows, ICI's combined weekly report captures net US household and institutional allocation across wrappers (strictly anchored on the weekly section to avoid mixing monthly rows).",
    references: [
      "Investment Company Institute (ICI) Weekly Combined Estimated Long-Term Fund Flows"
    ],
    marketImpactId: "Arus masuk persisten pada Ekuitas Domestik & Obligasi Kena Pajak menopang likuiditas pasif indeks AS, sedangkan penarikan serentak memperingatkan kelelahan permintaan ritel/institusi.",
    marketImpactEn: "Sustained inflows into Domestic Equity and Taxable Bond funds underpin passive US market bids, whereas synchronized outflows warn of allocation exhaustion."
  },
  relative_esi_spread: {
    key: "relative_esi_spread",
    stage: "main",
    domain: "macro",
    titleId: "Relative Economic Surprise Spread (22 Ekonomi Global · 21 Spread vs US)",
    titleEn: "Relative Economic Surprise Spread (22 Global Economies · 21 Spreads vs US)",
    plainId: "Selisih Indeks Kejutan Ekonomi (actual vs konsensus terstandar) Amerika Serikat terhadap 21 ekonomi global lain, mencakup 22 ekonomi (G8, Asia & EM, serta Eropa), untuk mengukur keunggulan momentum data makro relatif. Nilai positif berarti data makro AS lebih kuat dari negara pembanding, sedangkan nilai negatif berarti kejutan data luar negeri lebih unggul.",
    plainEn: "Spread between the US Economic Surprise Index (standardized actual-minus-consensus surprises) and 21 global peer economies across 22 economies in total (G8, Asia/EM, and Europe) to quantify relative macro momentum. Positive values mean US data surprises outperform peers, while negative values indicate stronger foreign data momentum.",
    formula: "Rel_ESI(US, X) = ESI:US − ESI:X · ESI_c = Σ w_k · ((Actual_k − Cons_k) / σ_k)",
    foundationId: "Pasar mata uang dan spread yield lintas negara bereaksi terhadap kejutan data relatif terhadap ekspektasi konsensus, bukan hanya level makro absolut. Mempartisi kalender ekonomi dan standar deviasi kejutan secara ketat per negara pada seluruh 22 ekonomi menjaga kebersihan 21 seri spread ESI:US_MINUS_<CC> tanpa pencampuran skala lintas negara.",
    foundationEn: "FX pairs and sovereign rate differentials reprice on relative data surprises against consensus rather than absolute levels alone. Partitioning surprise statistics strictly by country across all 22 economies preserves clean comparability across all 21 relative spread series (ESI:US_MINUS_<CC>).",
    references: [
      "Scotti (2016), Surprise and Uncertainty Indexes, Journal of Monetary Economics"
    ],
    marketImpactId: "Melebarnya ESI:US − ESI:X mendukung penguatan DXY dan tekanan pada pasangan lawan USD melalui repricing diferensial yield 2Y; penyempitan tajam sering memicu pembalikan USD serta rotasi lintas FX G8 dan EM.",
    marketImpactEn: "Widening ESI:US − ESI:X supports DXY strength and weighs on foreign currency pairs via 2Y yield spread repricing; sharp narrowing often precedes USD reversals and G8/EM FX rotations."
  },
  rv_pair_matrix: {
    key: "rv_pair_matrix",
    stage: "main",
    domain: "quant",
    titleId: "10-Pair Beta/Vol-Neutral Relative Value (RV) Matrix",
    titleEn: "10-Pair Beta/Vol-Neutral Relative Value (RV) Matrix",
    plainId: "Matriks 10 pasangan nilai relatif lintas aset (XAU/XAG, XAU/HG, ES/NQ, SPY/IWM, ETH/BTC, CL/BZ, EUR/GBP, AUD/JPY, 2s10s, 5s30s) yang menyajikan Z-score 252 hari, kecepatan mean-reversion half-life Ornstein-Uhlenbeck (AR(1)), momentum 20D, carry, dan keselarasan kuadran Dalio.",
    plainEn: "Cross-asset 10-pair relative value matrix (XAU/XAG, XAU/HG, ES/NQ, SPY/IWM, ETH/BTC, CL/BZ, EUR/GBP, AUD/JPY, 2s10s, 5s30s) combining 252D Z-scores, 60D AR(1) Ornstein-Uhlenbeck half-life, 20D momentum, carry, and Dalio quadrant affinity.",
    formula: "Spread_t = ln(A_t/B_t) · Z_252 = (S_t − μ_252)/σ_252 · HL = −ln(2)/ln(φ̂_AR1)",
    foundationId: "Transaksi relative value memisahkan tema struktural (seperti rotasi siklikal XAU/HG atau growth vs breadth ES/NQ) dari arah beta pasar global. Mengukur half-life AR(1) membedakan spread yang cepat kembali ke rata-rata dari pasangan yang sedang trending oleh pergeseran kuadran makro.",
    foundationEn: "Relative value spreads isolate structural macro rotations (such as cyclical XAU/HG or breadth SPY/IWM) from broad market beta. Measuring AR(1) OU half-life distinguishes fast mean-reverting dislocations from regime-driven trend spreads.",
    references: [
      "Avellaneda & Lee (2010), Statistical Arbitrage in the US Equities Market, Quantitative Finance"
    ],
    marketImpactId: "Pasangan dengan |Z| ≥ 2.0, half-life pendek (<20D), dan searah dengan afinitas kuadran Dalio menawarkan peluang pair-trade dengan risiko arah makro yang lebih terkendali.",
    marketImpactEn: "Pairs combining |Z| ≥ 2.0, short mean-reversion half-life (<20D), and Dalio quadrant alignment offer higher-precision relative-value trades with muted directional market beta."
  }
}
