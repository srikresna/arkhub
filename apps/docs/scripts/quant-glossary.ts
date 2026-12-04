import type { WatchGlossaryEntry } from "../../../packages/shared/src/watchGlossary.ts"

export const QUANT_GLOSSARY: Readonly<Record<string, WatchGlossaryEntry>> = {
  global_liquidity_cycle: {
    key: "global_liquidity_cycle",
    stage: "main",
    domain: "quant",
    titleId: "Global Liquidity Cycle Gauge (GLI 0–100)",
    titleEn: "Global Liquidity Cycle Gauge (GLI 0–100)",
    plainId:
      "Indikator komposit siklus likuiditas global berskala 0–100 yang menggabungkan momentum neraca bank sentral G3 (40%), kesehatan pipa pendanaan repo & kolateral (35%), serta impuls kredit swasta (25%) untuk memetakan empat fase siklus: Rebound, Calm, Speculation, dan Turbulence.",
    plainEn:
      "Composite 0–100 global liquidity cycle gauge combining G3 central bank balance-sheet momentum (40%), money-market repo and collateral plumbing (35%), and private credit impulse (25%) across four phases: Rebound, Calm, Speculation, and Turbulence.",
    formula:
      "GLI = 100 · Φ(0.40·z_CB + 0.35·z_Plumbing + 0.25·z_PrivateCredit) · Phase = f(Level, Δ13w Momentum)",
    foundationId:
      "Terinspirasi dari kerangka siklus likuiditas institusional Michael Howell (CrossBorder Capital). Level GLI saja tidak cukup; arah percepatan 13 minggu menentukan apakah likuiditas sedang pulih dari dasar (Rebound), ekspansi sehat (Calm), memuncak dengan risiko euforia (Speculation), atau menyusut cepat (Turbulence).",
    foundationEn:
      "Grounded in institutional global liquidity cycle analysis (Howell, CrossBorder Capital). Level alone is insufficient; 13-week momentum separates early recovery (Rebound), steady expansion (Calm), late-cycle froth (Speculation), and acute contraction (Turbulence).",
    references: [
      "Howell (2020), Capital Wars: The Rise of Global Liquidity",
      "Bank for International Settlements (BIS) Global Liquidity Indicators"
    ],
    marketImpactId:
      "Fase Rebound dan Calm mendukung eksposur aset berdurasi panjang (ekuitas growth, kripto, logam mulia); fase Speculation menuntut disiplin trailing risk; fase Turbulence mendahului pelebaran spread kredit dan menuntut posisi defensif.",
    marketImpactEn:
      "Rebound and Calm phases provide tailwinds for duration equities, crypto, and precious metals; Speculation favors tighter risk controls; Turbulence historically precedes credit widening and defensive positioning."
  },
  inst_retail_divergence: {
    key: "inst_retail_divergence",
    stage: "main",
    domain: "quant",
    titleId: "Institutional vs Leveraged/Retail Divergence",
    titleEn: "Institutional vs Leveraged/Retail Divergence",
    plainId:
      "Skor divergensi terstandar Z-score yang membandingkan posisi lindung nilai institusi dan aliran ETF spot melawan spekulator berdaya ungkit (Hedge Funds/CTA), sentimen ritel, dan kepadatan derivatif kripto untuk mengidentifikasi titik balik kontrarian.",
    plainEn:
      "Z-scored divergence engine contrasting institutional hedging and spot ETF flows against leveraged speculators (Hedge Funds/CTA), retail sentiment, and crypto crowding to surface contrarian inflection points.",
    formula:
      "DivScore = Score_Institutional(Options OI Skew_z, COT Commercial/AssetMgr, Spot ETF) − Score_SpecRetail(COT Leveraged/MM, Sentiment, Crypto Crowding)",
    foundationId:
      "Skew opsi CME dinormalisasi dengan Z-score terhadap distribusi historis 60–252 hari masing-masing kontrak agar bias struktural (misalnya dominasi put protektif pada indeks ekuitas atau call pada emas) tidak menimbulkan sinyal bias permanen. Pada kontrak keuangan TFF, spekulator berdaya ungkit diberi label jujur sebagai Leveraged Speculators (HF/CTA), sedangkan pada logam mulia Commercial Hedgers menggabungkan posisi Producer dan Swap Dealer.",
    foundationEn:
      "CME options open-interest skew is Z-scored against each contract's own 60–252 day baseline so structural skew bias (such as persistent equity put hedging or gold call skew) never creates permanent directional tilt. Financial futures label TFF leveraged accounts honestly as Leveraged Speculators (HF/CTA), while metals combine Producer and Swap Dealer Commercial Hedgers.",
    references: [
      "Cheng, Kirilenko & Xiong (2015), Convective Risk Flows in Commodity Futures Markets, RFS",
      "CFTC Traders in Financial Futures (TFF) & Disaggregated Commitments of Traders Methodology"
    ],
    marketImpactId:
      "Divergensi positif kuat (akumulasi institusional saat spekulator/ritel pesimistis ekstrem) memberi konteks kontrarian bullish; divergensi negatif kuat menandai risiko distribusi di puncak reli.",
    marketImpactEn:
      "Strong positive divergence (institutional accumulation alongside extreme speculative or retail pessimism) signals bullish contrarian context; strong negative divergence warns of distribution risk near rally peaks."
  },
  market_seasonality: {
    key: "market_seasonality",
    stage: "local",
    domain: "quant",
    titleId: "Market Seasonality Engine (10Y / 15Y / ALL & YTD)",
    titleEn: "Market Seasonality Engine (10Y / 15Y / ALL & YTD)",
    plainId:
      "Peta musiman lintas 14 aset makro menggunakan seri harga tersambung mulus 1973–2026 untuk mengukur tingkat kemenangan bulanan/kuartalan, return median, dan perbandingan lintasan Year-to-Date (YTD) terhadap pita P25–P75 historis.",
    plainEn:
      "Cross-asset seasonality engine across all 14 macro assets built on ratio-stitched 1973–2026 history, reporting 10Y, 15Y, and full-history monthly/quarterly win rates, median returns, and Year-to-Date (YTD) paths against historical P25–P75 bands.",
    formula:
      "WinRate_m = (1/N) · Σ I(r_{y,m} > 0) · YTD_Path(d) vs Median & [P25, P75] across lookback windows",
    foundationId:
      "Seluruh transisi dari seri proksi historis ke kontrak berjangka atau spot aktif disambungkan secara rasio (ratio-stitched) sehingga tidak ada lonjakan harga buatan pada tanggal transisi. Evaluasi memakai median dan pita antar-kuartil P25–P75 agar satu tahun krisis ekstrem tidak mendistorsi ekspektasi musiman.",
    foundationEn:
      "Historical proxy-to-live transitions are ratio-stitched so splice dates never inject artificial return jumps. Using median returns alongside the P25–P75 interquartile envelope prevents single crisis outliers from distorting seasonal norms.",
    references: [
      "Bouman & Jacobsen (2002), The Halloween Indicator, American Economic Review",
      "Keloharju, Linnainmaa & Nyberg (2016), Return Seasonalities, Journal of Finance"
    ],
    marketImpactId:
      "Digunakan sebagai penguat konteks waktu dan penentuan ukuran posisi, bukan sinyal berdiri sendiri; keselarasan antara tren makro IMPACT dan jendela musiman positif meningkatkan keyakinan swing.",
    marketImpactEn:
      "Serves as timing and sizing context rather than a standalone trigger; alignment between active IMPACT macro direction and favorable seasonal windows strengthens swing conviction."
  },
  bsadf_explosiveness: {
    key: "bsadf_explosiveness",
    stage: "main",
    domain: "quant",
    titleId: "PSY (2015) BSADF Explosiveness Monitor",
    titleEn: "PSY (2015) BSADF Explosiveness Monitor",
    plainId:
      "Uji ekonometrika deret waktu Phillips–Shi–Yu (2015) untuk mendeteksi perilaku harga eksplosif (gelembung atau akselerasi parabolik) secara real-time menggunakan nilai kritis Monte Carlo finite-sample pada ambang Pointwise 95% dan Family-Wise GSADF 95%.",
    plainEn:
      "Phillips–Shi–Yu (2015) econometric test detecting explosive price dynamics (bubbles or parabolic accelerations) in real time using finite-sample Monte Carlo critical values for both Pointwise 95% BSADF date-stamping and Family-Wise 95% GSADF significance.",
    formula:
      "BSADF_{r2}(r0) = sup_{r1 ∈ [0, r2 − r0]} ADF_{r1}^{r2} · GSADF(r0) = sup_{r2 ∈ [r0, 1]} BSADF_{r2}(r0)",
    foundationId:
      "Berbeda dari indikator jenuh beli sederhana (seperti RSI), BSADF menguji secara formal apakah koefisien autoregresif harga menembus wilayah eksplosif (akar unit > 1) pada seluruh sub-jendela mundur yang berakhir di hari observasi. Ambang kritis dikalibrasi melalui simulasi Monte Carlo finite-sample sehingga mengendalikan tingkat positif palsu secara ketat.",
    foundationEn:
      "Unlike simple overbought oscillators, BSADF formally tests whether an asset's autoregressive root crosses into mildly explosive territory across all backward-expanding windows ending at each date. Finite-sample Monte Carlo critical values calibrate both date-stamping sensitivity and family-wise false-positive control.",
    references: [
      "Phillips, Shi & Yu (2015), Testing for Multiple Bubbles: Historical Episodes of Exuberance and Collapse in the S&P 500, International Economic Review 56(4)",
      "Bank for International Settlements (BIS) Bulletin No. 105 & Gold Safe-Haven Diagnostics (2025)"
    ],
    marketImpactId:
      "Ketika BSADF emas menembus ambang eksplosif bersamaan dengan korelasi positif emas–ekuitas (≥ +0,30), sistem menaikkan status dari CO_MOVING menjadi EXPLOSIVE_PARADOX yang menandakan kerentanan pembalikan mendadak.",
    marketImpactEn:
      "When gold BSADF crosses its explosive threshold alongside positive gold–equity correlation (≥ +0.30), the regime upgrades from CO_MOVING to EXPLOSIVE_PARADOX, warning of fragile momentum and sharp reversal risk."
  },
  fx_hedge_rebalancing: {
    key: "fx_hedge_rebalancing",
    stage: "main",
    domain: "quant",
    titleId: "BIS Bulletin 105 FX Hedge-Ratio Rebalancing",
    titleEn: "BIS Bulletin 105 FX Hedge-Ratio Rebalancing",
    plainId:
      "Diagnostik aliran valuta asing institusional berbasis BIS Bulletin 105 yang memisahkan pergerakan Dolar AS yang didorong selisih suku bunga (RATE_DRIVEN) dari aksi lindung nilai portofolio asing (HEDGE_REBALANCING) menggunakan keranjang spread 2Y ICE, VIX, dan basis cross-currency EUR/USD eksak.",
    plainEn:
      "Institutional FX flow diagnostic modeled on BIS Bulletin 105 distinguishing traditional interest-rate differential dollar moves (RATE_DRIVEN) from foreign portfolio hedge-ratio rebalancing (HEDGE_REBALANCING) via ICE-weighted 2Y spreads, VIX, and exact CIP EUR/USD cross-currency basis.",
    formula:
      "Spread_2Y_ICE = 0.693·(US2Y−DE2Y) + 0.164·(US2Y−JP2Y) + 0.143·(US2Y−UK2Y) · b_CIP = ((((1 + r_US·τ)·S / F) − 1)/τ − r_EU)·10000",
    foundationId:
      "Riset BIS (2025) menunjukkan bahwa pada episode lonjakan volatilitas ekuitas AS atau pelemahan dolar di tengah spread suku bunga AS yang tetap tinggi, investor institusi non-AS (dana pensiun dan asuransi) menaikkan rasio lindung nilai FX melalui forward jual USD. Perhitungan basis CIP eksak memastikan kelangkaan pendanaan dolar lepas pantai terbaca dengan tanda yang benar.",
    foundationEn:
      "BIS (2025) documented that when US equity volatility rises or the dollar sells off despite wide US rate differentials, non-US institutional investors raise FX hedge ratios by selling USD forward. Exact Covered Interest Parity basis calculation ensures offshore dollar scarcity registers with the right economic sign.",
    references: [
      "BIS Bulletin No. 105 (2025), Dollar Weakness and FX Hedging Flows",
      "Du, Tepper & Verdelhan (2018), Deviations from Covered Interest Rate Parity, Journal of Finance"
    ],
    marketImpactId:
      "Status HEDGE_REBALANCING memperingatkan bahwa pelemahan DXY dapat berlanjut melampaui apa yang disiratkan selisih suku bunga 2Y semata, sementara RATE_DRIVEN menegaskan kembali dominasi carry tradisional.",
    marketImpactEn:
      "A HEDGE_REBALANCING flag warns that USD weakness can persist beyond what 2Y rate differentials imply, whereas RATE_DRIVEN confirms conventional rate-carry transmission."
  },
  lead_lag_correlation: {
    key: "lead_lag_correlation",
    stage: "local",
    domain: "quant",
    titleId: "Lead–Lag Cross-Correlation (±20D · Bartlett & Bonferroni)",
    titleEn: "Lead–Lag Cross-Correlation (±20D · Bartlett & Bonferroni)",
    plainId:
      "Pemindaian korelasi silang antar dua seri makro atau aset pada pergeseran waktu −20 hingga +20 hari bursa dengan penjagaan statistik Bartlett Standard Error dan ambang signifikansi Bonferroni untuk menyaring hubungan kebetulan.",
    plainEn:
      "Cross-correlation scan between two macro series or assets across −20 to +20 business-day lags, safeguarded by Bartlett Standard Error bands and Bonferroni multiple-testing thresholds to filter spurious lead-lag illusions.",
    formula:
      "ρ(k) = Corr(ΔX_t, ΔY_{t+k}) for k ∈ [−20, +20] · SE_Bartlett ≈ 1/√N · Threshold_Bonf = z_{1 − α/(2·41)} / √N",
    foundationId:
      "Memindai 41 lag tanpa koreksi pengujian berganda hampir selalu memunculkan satu puncak korelasi acak. Penerapan kesalahan baku Bartlett dan batas Bonferroni memastikan hanya hubungan pendahulu yang benar-benar signifikan secara statistik pada grid hari bursa yang seragam yang dinyatakan valid.",
    foundationEn:
      "Scanning 41 lags without multiple-testing control almost always produces a spurious peak. Enforcing Bartlett standard errors and Bonferroni significance thresholds on aligned business-day grids isolates genuine lead-lag transmission from noise.",
    references: [
      "Bartlett (1946), On the Theoretical Specification and Sampling Properties of Autocorrelated Time-Series",
      "Box, Jenkins, Reinsel & Ljung (2015), Time Series Analysis: Forecasting and Control"
    ],
    marketImpactId:
      "Membantu menguji secara objektif apakah pergerakan yield, likuiditas, atau dolar benar-benar mendahului harga aset target sebelum menjadikannya acuan timing swing.",
    marketImpactEn:
      "Provides an objective test of whether yields, liquidity, or dollar shifts genuinely lead a target asset before relying on them for swing timing."
  },
  regime_analogues: {
    key: "regime_analogues",
    stage: "main",
    domain: "quant",
    titleId: "Historical Regime Analogues (Mahalanobis, Cosine & RBP)",
    titleEn: "Historical Regime Analogues (Mahalanobis, Cosine & RBP)",
    plainId:
      "Mesin pencari analog rezim makro sepanjang arsip Point-in-Time 1973–2026 yang mengukur kemiripan kondisi 6-Pilar saat ini terhadap sejarah memakai Mahalanobis Distance, Cosine Similarity, dan Relevance-Based Prediction (RBP) beserta kipas return ke depan.",
    plainEn:
      "Historical macro regime matcher across the 1973–2026 Point-in-Time archive measuring similarity to today's 6-Pillar state via Mahalanobis Distance, Cosine Similarity, and Relevance-Based Prediction (RBP), complete with empirical forward return fans.",
    formula:
      "d_M(x, y) = √((x−y)^T Σ^{−1} (x−y)) · cos(x,y) = (x·y)/(‖x‖‖y‖) · r_ij = sim(x_i, x_j) + info(x_i)",
    foundationId:
      "Jarak Mahalanobis memperhitungkan korelasi antar pilar sehingga dua pilar yang bergerak bersama tidak dihitung ganda; Cosine Similarity menangkap keselarasan arah vektor makro; sedangkan Relevance-Based Prediction (Czasonis, Kritzman & Turkington, 2022) memadukan kemiripan dan ketidakterdugaan (informativeness) untuk menghasilkan bobot peramalan probabilistik non-parametrik.",
    foundationEn:
      "Mahalanobis distance accounts for cross-pillar covariance so correlated pillars are not double-counted; Cosine similarity captures directional alignment; and Relevance-Based Prediction (Czasonis, Kritzman & Turkington, 2022) blends similarity and informativeness into a disciplined non-parametric forecast distribution.",
    references: [
      "Czasonis, Kritzman & Turkington (2022), Relevance-Based Prediction: A Transparent and Adaptive Alternative to Machine Learning, Journal of Financial Data Science",
      "Mahalanobis (1936), On the Generalized Distance in Statistics"
    ],
    marketImpactId:
      "Menyajikan distribusi empiris P10–P90 return 20D/60D lintas aset dari episode sejarah terdekat (misalnya 1994, 2000, 2018, 2022) untuk mengkalibrasi ekspektasi risiko dan peluang secara realistis.",
    marketImpactEn:
      "Surfaces empirical P10–P90 forward 20D/60D asset return distributions from the closest historical episodes (such as 1994, 2000, 2018, or 2022) to calibrate risk and reward expectations realistically."
  },
  absorption_ratio: {
    key: "absorption_ratio",
    stage: "main",
    domain: "quant",
    titleId: "Kritzman Absorption Ratio & Turbulence Index",
    titleEn: "Kritzman Absorption Ratio & Turbulence Index",
    plainId:
      "Pengukur kerentanan sistemik pasar lintas 14 aset: Absorption Ratio mengukur porsi varians total yang diserap oleh beberapa faktor utama teratas (tight coupling), sedangkan Turbulence Index mengukur jarak Mahalanobis lintas aset dari norma kovarians historis.",
    plainEn:
      "Cross-asset systemic fragility gauges across all 14 core instruments: the Absorption Ratio measures the share of total market variance absorbed by the top principal components (tight coupling), while the Turbulence Index measures cross-asset Mahalanobis distance from historical covariance norms.",
    formula:
      "AR = (Σ_{i=1..n} σ^2_{E_i}) / (Σ_{j=1..N} σ^2_{A_j}) · Turb_t = (r_t − μ)^T Σ^{−1} (r_t − μ)",
    foundationId:
      "Kritzman, Li, Page & Rigobon (2011) membuktikan bahwa krisis pasar besar umumnya didahului oleh lonjakan Absorption Ratio (pasar menjadi terlalu terhubung sehingga guncangan di satu sektor segera menjalar ke seluruh kelas aset). Sementara itu, Turbulence Index menangkap hari-hari ketika korelasi antar aset pecah sekaligus volatilitas melonjak.",
    foundationEn:
      "Kritzman, Li, Page & Rigobon (2011) demonstrated that major drawdowns are frequently preceded by rising Absorption Ratios as markets become tightly coupled and shocks propagate rapidly across asset classes. The Turbulence Index complements this by capturing acute days of correlation breakdown and elevated cross-asset volatility.",
    references: [
      "Kritzman, Li, Page & Rigobon (2011), Principal Components as a Measure of Systemic Risk, Journal of Portfolio Management 37(4)",
      "Kritzman & Li (2010), Skulls, Financial Turbulence, and Risk Management, Financial Analysts Journal 66(5)"
    ],
    marketImpactId:
      "Lonjakan perubahan terstandar AR (AR Shift > +1σ) atau lonjakan persentil Turbulence > 90% menandakan manfaat diversifikasi sedang menyusut dan menuntut pengurangan leverage lintas portofolio.",
    marketImpactEn:
      "Spikes in standardized AR shift (> +1σ) or Turbulence above the 90th percentile warn that diversification benefits are vanishing and argue for reducing gross portfolio leverage."
  },
  diebold_yilmaz_gfevd: {
    key: "diebold_yilmaz_gfevd",
    stage: "main",
    domain: "quant",
    titleId: "Diebold–Yilmaz 8-Hub GFEVD Spillover (TCI)",
    titleEn: "Diebold–Yilmaz 8-Hub GFEVD Spillover (TCI)",
    plainId:
      "Jaringan transmisi guncangan terarah berbasis Generalized Forecast Error Variance Decomposition (GFEVD) pada 8 simpul makro utama (ES1, DFII10, DXY, XAUUSD, CL1, HY_OAS, BTCUSD, VIX) untuk mengukur Total Connectedness Index (TCI) serta membedakan pengirim guncangan bersih (Net Transmitter) dari penerima (Net Receiver).",
    plainEn:
      "Directional shock-transmission network built on Generalized Forecast Error Variance Decomposition (GFEVD) across 8 macro hubs (ES1, DFII10, DXY, XAUUSD, CL1, HY_OAS, BTCUSD, VIX), quantifying the Total Connectedness Index (TCI) and separating Net Transmitters from Net Receivers.",
    formula:
      "θ_{ij}^g(H) = [σ_{jj}^{−1} Σ_{h=0}^{H−1} (e_i^T A_h Σ e_j)^2] / [Σ_{h=0}^{H−1} (e_i^T A_h Σ A_h^T e_i)] · TCI = (1/N) Σ_{i≠j} θ̃_{ij}^g(H)",
    foundationId:
      "Berbeda dari korelasi biasa yang simetris tanpa arah, kerangka Diebold & Yilmaz (2012) berbasis vektor autoregresif (VAR) dan dekomposisi Koop–Pesaran–Potter tahan terhadap urutan variabel (order-invariant) sehingga dapat melacak sumber asal guncangan makro secara presisi.",
    foundationEn:
      "Unlike symmetric correlations, the Diebold & Yilmaz (2012) vector autoregression and generalized variance decomposition framework is order-invariant and explicitly maps directional shock origin and propagation across markets.",
    references: [
      "Diebold & Yilmaz (2012), Better to Give than to Receive: Predictive Directional Measurement of Volatility Spillovers, International Journal of Forecasting 28(1)",
      "Pesaran & Shin (1998), Generalized Impulse Response Analysis in Linear Multivariate Models, Economics Letters"
    ],
    marketImpactId:
      "Mengidentifikasi simpul dominan hari ini (misalnya apakah yield riil DFII10 atau spread kredit HY_OAS yang menjadi pengirim guncangan utama ke ekuitas, emas, dan kripto) serta memberi peringatan dini saat TCI menembus rezim keterhubungan tinggi.",
    marketImpactEn:
      "Pinpoints today's dominant shock transmitter (such as real yields DFII10 or high-yield spreads driving equities, gold, and crypto) and flags systemic contagion when TCI enters high-connectedness territory."
  },
  event_study_car_fan: {
    key: "event_study_car_fan",
    stage: "main",
    domain: "quant",
    titleId: "Event-Study CAR Fan (t−5 → t+10 · Causal PIT)",
    titleEn: "Event-Study CAR Fan (t−5 → t+10 · Causal PIT)",
    plainId:
      "Analisis studi peristiwa (Event Study) Cumulative Abnormal Return dari 5 hari bursa sebelum hingga 10 hari bursa sesudah rilis makro utama (CPI, NFP, PCE, FOMC, Lelang Treasury) dengan Z-score kejutan ekspansif kausal PIT dan perataan hari kerja AS.",
    plainEn:
      "Event-study Cumulative Abnormal Return (CAR) distribution from 5 business days before through 10 business days after major macro releases (CPI, NFP, PCE, FOMC, Treasury Auctions), built with strictly causal expanding PIT surprise Z-scores and US business-day alignment.",
    formula:
      "CAR_i(t) = Π_{s=t0}^{t} (1 + r_{i,s}) − 1 · z_surprise(t) = (Actual_t − Consensus_t) / σ_{expanding, ≤ t−1}",
    foundationId:
      "Setiap kejutan ekonomi dinormalisasi hanya menggunakan simpangan baku rilis historis yang sudah terjadi sebelum tanggal rilis tersebut (zero look-ahead bias). Grid waktu diselaraskan ke hari bursa AS sehingga rilis Jumat seperti NFP memiliki t+1 tepat pada hari Senin, bukan akhir pekan. Polaritas lelang Treasury dibedakan dari rilis inflasi/tenaga kerja, dan pita P25–P75 hanya ditampilkan bila ukuran sampel bucket memadai.",
    foundationEn:
      "Every macro surprise is standardized strictly using trailing historical volatility available prior to each release (zero look-ahead bias). Dates align onto US business days so Friday releases like NFP map t+1 cleanly to Monday rather than weekend rows. Treasury auction polarity is handled distinctly from inflation/labor prints, and P25–P75 bands require sufficient bucket sample size.",
    references: [
      "MacKinlay (1997), Event Studies in Economics and Finance, Journal of Economic Literature 35(1)",
      "Gürkaynak, Sack & Swanson (2005), Do Actions Speak Louder Than Words? The Response of Asset Prices to Monetary Policy Actions and Statements, IJCB"
    ],
    marketImpactId:
      "Membantu trader memetakan dinamika pra-rilis (t−5..t0) dan pola drift atau pembalikan pasca-kejutan (t+1..t+10) untuk setiap kategori kejutan (Above, Inline, Below) sebelum merancang posisi swing di sekitar katalis makro.",
    marketImpactEn:
      "Maps pre-release drift (t−5..t0) and post-surprise follow-through or mean-reversion (t+1..t+10) across Above, Inline, and Below surprise buckets before structuring swing positions around scheduled macro catalysts."
  }
}
