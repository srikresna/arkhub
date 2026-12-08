export type WatchGlossaryStage = "raw" | "local" | "main"

export interface WatchGlossaryEntry {
  readonly key: string
  readonly stage: WatchGlossaryStage
  readonly domain: string
  readonly titleId: string
  readonly titleEn: string
  readonly plainId: string
  readonly plainEn: string
  readonly formula?: string
  readonly foundationId: string
  readonly foundationEn: string
  readonly references?: readonly string[]
  readonly marketImpactId: string
  readonly marketImpactEn: string
}

export const WATCH_GLOSSARY_MACRO: Readonly<Record<string, WatchGlossaryEntry>> = {
  regime_score: {
    key: "regime_score",
    stage: "main",
    domain: "macro",
    titleId: "Regime Score (−2 s.d. +2)",
    titleEn: "Regime Score (−2 to +2)",
    plainId: "Kompas komposit 6 pilar makro AS yang menstandarkan kebijakan moneter, real yield, inflasi persisten, pertumbuhan riil, likuiditas bersih, dan stres kredit ke satu skala −2 s.d. +2.",
    plainEn: "Composite US macro compass standardizing policy stance, real yields, underlying inflation, real growth, net liquidity, and credit stress onto a −2 to +2 scale.",
    formula: "clip(Σ(W_k · z_k) / ΣW_k, −2, +2) · W = {A:20%, B:20%, C:15%, D:15%, E:15%, F:15%} · clip(z_i, ±3σ)",
    foundationId: "Setiap pilar adalah rata-rata tertimbang beberapa faktor ortogonal dengan winsorization ±3σ agar satu outlier tidak membajak skor. Konvensi tanda diseragamkan: +z = akomodatif/ekspansif (Risk-On), −z = restriktif/stres (Risk-Off). Bobot lebih tinggi pada Pilar A & B (40% total) mengikuti temuan empiris AQR & Fed FCI-G bahwa biaya uang & kurva mendahului siklus pertumbuhan dan kredit.",
    foundationEn: "Each pillar aggregates orthogonal factors winsorized at ±3σ to prevent single-outlier dominance. Signs are unified (+z = accommodative/Risk-On, −z = restrictive/Risk-Off). Higher weight on Policy & Real Yields (40% combined) reflects AQR and Fed FCI-G evidence that discount rates lead growth and credit cycles.",
    references: [
      "Ilmanen, Maloney & Ross (2014, AQR / JPM)",
      "Ajello et al. (2023, Federal Reserve FCI-G)"
    ],
    marketImpactId: "Skor > +0.5 mendukung eksposur aset risiko (indeks, kripto, komoditas siklikal); skor < −0.5 menuntut pengurangan ukuran posisi, disiplin proteksi, dan prioritas aset defensif.",
    marketImpactEn: "Scores above +0.5 favor risk-on exposure; scores below −0.5 call for tighter risk budgets, smaller sizing, and defensive tilts."
  },
  dalio_quadrant: {
    key: "dalio_quadrant",
    stage: "main",
    domain: "macro",
    titleId: "Dalio Quadrant (Pertumbuhan × Inflasi)",
    titleEn: "Dalio Quadrant (Growth × Inflation)",
    plainId: "Kerangka 4 rezim makro Ray Dalio / Bridgewater yang menyilangkan sumbu Pertumbuhan Riil (Pilar D) dengan sumbu Panas Inflasi Bertanda (Pilar C heat_z): Disinflationary Growth (Goldilocks), Reflation, Stagflation, dan Deflationary Contraction.",
    plainEn: "Bridgewater / Ray Dalio 4-regime map crossing Real Growth (Pillar D) against signed Inflation Heat (Pillar C heat_z): Disinflationary Growth (Goldilocks), Reflation, Stagflation, and Deflationary Contraction.",
    formula: "X = Pillar D (CFNAI + Sahm + Claims) · Y = signed heat_z(Core PCE − 2%, MCT − 2%, Trim PCE − 2%)",
    foundationId: "Berbeda dari skor stabilitas Pilar C yang memakai deviasi absolut |π − 2%| (karena deflasi dan overheating sama-sama buruk bagi Regime Score), sumbu Y kuadran Dalio memakai heat_z bertanda (+ = inflasi panas di atas 2%, − = disinflasi/deflasi) sehingga kuadran Deflationary Contraction tidak pernah salah terplot ke kuadran atas. Sumbu X memakai komposit 85-indikator CFNAI + Sahm + Claims agar tidak memantul oleh noise mingguan.",
    foundationEn: "Unlike Pillar C's stability score which uses |π − 2%| (since both overheating and deflation hurt risk stability), the Dalio Y-axis uses signed heat_z (+ = hot inflation above 2%, − = disinflation/deflation) so Deflationary Contraction is never misplotted in the upper half. The X-axis uses the 85-indicator CFNAI + Sahm + Claims composite to avoid weekly noise flips.",
    references: [
      "Bridgewater All Weather Framework",
      "Ilmanen, Maloney & Ross (2014, JPM 40(3))",
      "Neville, Draaisma, Funnell, Harvey & Van Hemert (2021, Man AHL / JPM)"
    ],
    marketImpactId: "Disinflationary Growth menguntungkan indeks growth (NQ/ES), kripto, dan obligasi; Reflation menguntungkan komoditas (CL/BZ/HG) & emas; Stagflation menekan saham & obligasi sementara emas/energi/cash lebih defensif; Deflationary Contraction menguntungkan Treasury & USD/JPY.",
    marketImpactEn: "Disinflationary Growth favors growth equities/crypto/bonds; Reflation favors commodities and gold; Stagflation hurts stocks and bonds while gold/energy/cash hold up; Deflationary Contraction favors sovereign duration and safe-haven FX."
  },
  pillar_a: {
    key: "pillar_a",
    stage: "local",
    domain: "macro",
    titleId: "Pilar A: Monetary Policy & Curve Stance (20%)",
    titleEn: "Pillar A: Monetary Policy & Curve Stance (20%)",
    plainId: "Mengukur seberapa restriktif suku bunga riil The Fed dibanding suku bunga natural (r*), tekanan repricing pasar pada yield 2Y, dan kemiringan kurva perbankan 10Y−3M.",
    plainEn: "Measures how restrictive real Fed policy is relative to the natural rate (r*), market-implied 2Y policy repricing shocks, and the 10Y−3M banking curve slope.",
    formula: "0.45·−z((DFF − EXPINF_1Y) − HLW_RSTAR, 1260d) + 0.35·−z(Δ60d(DGS2), 1260d) + 0.20·z(T10Y3M, 1260d)",
    foundationId: "Memakai kurva 10Y−3M saja rawan sinyal Risk-On palsu saat bull-steepening tepat sebelum resesi. Oleh karena itu 45% bobot mengukur jarak suku bunga riil jangka pendek terhadap r* Holston–Laubach–Williams (2023), 35% menangkap shock ekspektasi FOMC via Δ60d yield 2Y sesuai riset Engstrom–Sharpe (2019) bahwa segmen <2 tahun bebas distorsi term premium, dan 20% mempertahankan kurva 10Y−3M Estrella–Mishkin (1998).",
    foundationEn: "Relying solely on 10Y−3M risks false Risk-On reads during pre-recession bull-steepening. Weighting 45% on the Holston–Laubach–Williams (2023) real policy gap (r − r*), 35% on 60-day 2Y repricing shocks following Engstrom & Sharpe (2019), and 20% on Estrella & Mishkin (1998) 10Y−3M slope captures both restrictiveness and forward repricing.",
    references: [
      "Holston, Laubach & Williams (2017; 2023, NY Fed Staff Report No. 1063)",
      "Engstrom & Sharpe (2019, FAJ 75(4); 2022 FEDS Notes)",
      "Estrella & Mishkin (1998, Review of Economics and Statistics)"
    ],
    marketImpactId: "Gap (r − r*) tinggi dan lonjakan cepat DGS2 menekan saham durasi, emas, dan kripto serta menopang USD; pivot dovish pada 2Y dan kurva normal membuka ruang reli aset risiko.",
    marketImpactEn: "Restrictive (r − r*) gaps and spiking 2Y yields pressure duration equities, gold, and crypto while supporting USD; dovish 2Y repricing opens risk-asset tailwinds."
  },
  pillar_b: {
    key: "pillar_b",
    stage: "local",
    domain: "macro",
    titleId: "Pilar B: Real Yield & Term Premium (20%)",
    titleEn: "Pillar B: Real Yield & Term Premium (20%)",
    plainId: "Mengukur tekanan suku bunga riil 10Y (TIPS / DFII10) dari sisi momentum perubahan 60 hari maupun level strukturalnya, dikombinasikan dengan shock Term Premium 10Y NY Fed (ACM).",
    plainEn: "Tracks 10Y TIPS real-yield pressure across both 60-day rate-of-change and structural level, combined with NY Fed ACM 10Y Term Premium shocks.",
    formula: "0.40·−z(Δ60d(DFII10), 1260d) + 0.30·−z(DFII10, 1260d) + 0.30·−z(Δ60d(ACMTP10), 1260d)",
    foundationId: "Memakai level DFII10 5-tahun saja menciptakan bias negatif permanen karena jendela historis masih memuat era ZIRP 2021 (−1%). Riset AQR (Ilmanen et al., 2014) membuktikan bahwa perubahan (shock) real yield jauh lebih kuat menggerakkan return lintas aset daripada level statisnya. Penambahan 30% Δ60d ACM Term Premium (Adrian–Crump–Moench, 2013) memisahkan tekanan fiskal/pasokan obligasi dari ekspektasi suku bunga FOMC.",
    foundationEn: "A pure 5-year DFII10 level z-score suffers permanent negative bias when the window includes ZIRP (−1%). AQR research (Ilmanen et al., 2014) shows real-yield changes drive cross-asset returns far more than static levels. Adding 30% 60-day ACM Term Premium shock (Adrian, Crump & Moench, 2013) isolates fiscal/duration risk premia from policy expectations.",
    references: [
      "Ilmanen, Maloney & Ross (2014, AQR / JPM 40(3))",
      "Adrian, Crump & Moench (2013, Journal of Financial Economics 110(1))",
      "Erb & Harvey (2013, Financial Analysts Journal)"
    ],
    marketImpactId: "Lonjakan real yield dan term premium adalah headwind utama XAUUSD, XAGUSD, NQ1, dan BTCUSD; penurunan momentum real yield menjadi pendorong terkuat emas dan aset growth.",
    marketImpactEn: "Surging real yields and term premia are the #1 headwind for gold, silver, Nasdaq, and BTC; falling real-yield momentum is gold's strongest tailwind."
  },
  pillar_c: {
    key: "pillar_c",
    stage: "local",
    domain: "macro",
    titleId: "Pilar C: Underlying Inflation Persistence (15%)",
    titleEn: "Pillar C: Underlying Inflation Persistence (15%)",
    plainId: "Mengukur deviasi inflasi inti persisten terhadap mandat 2% The Fed menggunakan 3 ukuran institusional (Core PCE, NY Fed MCT, Dallas Trimmed Mean PCE) ditambah overlay konfirmasi CPI Neville–Harvey.",
    plainEn: "Measures persistent underlying inflation deviation from the Fed's 2% mandate across Core PCE, NY Fed MCT, and Dallas Trimmed Mean PCE, paired with the Neville–Harvey CPI confirmation band.",
    formula: "0.40·−z(|CorePCE_YoY − 2%|, 60m) + 0.35·−z(|NYFED:MCT − 2%|, 60m) + 0.25·−z(|DallasTrim − 2%|, 60m)",
    foundationId: "Headline CPI terlalu bising oleh fluktuasi bensin/pangan. FOMC menargetkan Core PCE (40%), sementara NY Fed Multivariate Core Trend (Almuzara et al., 2023, 35%) memakai model faktor dinamis Bayesian untuk memisahkan inflasi persisten dari shock sementara, dan Dallas Fed Trimmed Mean PCE (Dolmas & Koenig, 25%) memangkas ekor ekstrem harga. Tanda absolut |π − 2%| memastikan baik overheating maupun deflasi sama-sama menekan skor stabilitas, sedangkan overlay CPI 3m-ann ≥ 5% menandai rezim shock Neville–Harvey (2021).",
    foundationEn: "Headline CPI is distorted by energy/food volatility. Combining Core PCE (40%, official FOMC target), NY Fed Multivariate Core Trend (Almuzara et al., 2023, 35%, Bayesian dynamic factor filter), and Dallas Fed Trimmed Mean PCE (25%, tail-trimmed predictor) isolates true persistence. Absolute deviation |π − 2%| penalizes both overheating and deflation, while CPI 3m-ann flags Neville–Harvey (2021) inflation surges.",
    references: [
      "Almuzara, Audoly & Melcangi (2023, NY Fed Multivariate Core Trend)",
      "Neville, Draaisma, Funnell, Harvey & Van Hemert (2021, Man AHL / JPM 47(8))",
      "Dolmas & Koenig (Federal Reserve Bank of Dallas Trimmed Mean PCE)"
    ],
    marketImpactId: "Inflasi persisten yang menjauh ke atas dari 2% memaksa kebijakan hawkish dan menekan ekuitas/obligasi sekaligus (komoditas & trend-following unggul); pendinginan teratur menuju 2% mendukung Goldilocks.",
    marketImpactEn: "Persistent inflation drifting above 2% forces hawkish tightening and hurts stocks/bonds simultaneously (favoring commodities and trend); steady convergence to 2% supports Goldilocks."
  },
  pillar_d: {
    key: "pillar_d",
    stage: "local",
    domain: "macro",
    titleId: "Pilar D: Broad Economic Growth & Labor (15%)",
    titleEn: "Pillar D: Broad Economic Growth & Labor (15%)",
    plainId: "Komposit aktivitas ekonomi riil AS yang memadukan 85 indikator bulanan Chicago Fed CFNAI (MA3), indikator resesi real-time Sahm Rule, dan klaim pengangguran mingguan (ICSA & CCSA).",
    plainEn: "Broad US real-economy composite combining the 85-indicator Chicago Fed CFNAI (3M avg), the real-time Sahm Rule recession indicator, and weekly jobless claims (ICSA/CCSA).",
    formula: "0.45·z(CFNAIMA3, 60m) + 0.20·−z(SAHMREALTIME, 60m) + 0.20·−z(ICSA, 260w) + 0.15·−z(CCSA, 260w)",
    foundationId: "Mengandalkan klaim pengangguran saja terlalu sempit dan rentan perubahan struktural pasar kerja. Chicago Fed CFNAI (berbasis Dynamic Factor Model Stock & Watson, 45%) merangkum 85 seri produksi, tenaga kerja, konsumsi/perumahan, dan pesanan/inventori (0 = tren historis; −0.70 = ambang resesi). Sahm Rule (Claudia Sahm, 2019, 20%) mendeteksi awal resesi real-time tanpa menunggu konfirmasi NBER yang telat 6–18 bulan, sementara ICSA/CCSA (35%) memberi pulsa mingguan.",
    foundationEn: "Jobless claims alone miss industrial and consumption turns. Chicago Fed CFNAI-MA3 (Stock & Watson dynamic factor model, 45%) aggregates 85 indicators across production, employment, consumption/housing, and orders/inventories. The Sahm Rule (Sahm, 2019, 20%) catches recession onset in real time ahead of lagged NBER dating, while weekly ICSA/CCSA (35%) provide high-frequency updates.",
    references: [
      "Stock & Watson (1999) / Chicago Fed National Activity Index (CFNAI, 85 indicators)",
      "Claudia Sahm (2019, Brookings Hamilton Project: Sahm Rule)"
    ],
    marketImpactId: "CFNAI positif & Sahm jauh di bawah 0.50 menopang laba korporasi, indeks saham, tembaga (HG1), dan energi (CL1/BZ1); Sahm ≥ 0.50 atau CFNAI < −0.70 adalah alarm kontraksi siklikal.",
    marketImpactEn: "Positive CFNAI and dormant Sahm readings support earnings, equities, copper, and crude oil; Sahm ≥ 0.50 or CFNAI < −0.70 signals cyclical contraction."
  },
  pillar_e: {
    key: "pillar_e",
    stage: "local",
    domain: "macro",
    titleId: "Pilar E: Net Liquidity & Reserve Impulse (15%)",
    titleEn: "Pillar E: Net Liquidity & Reserve Impulse (15%)",
    plainId: "Mengukur aliran likuiditas dolar riil 13-mingguan dari Fed Net Liquidity (WALCL − TGA − ON RRP) bersama perubahan cadangan bank di The Fed (WRESBAL).",
    plainEn: "Tracks 13-week dollar liquidity impulse via Fed Net Liquidity (WALCL − TGA − ON RRP) alongside actual commercial bank reserve balances (WRESBAL).",
    formula: "0.60·z(Δ13w(WALCL − TGA − RRP×1000), 260w) + 0.40·z(Δ13w(WRESBAL), 260w)",
    foundationId: "Neraca bruto The Fed (WALCL) saja menyesatkan karena kenaikan saldo kas pemerintah (TGA) dan fasilitas ON RRP menyedot likuiditas pasar 1-banding-1 meski neraca The Fed diam. Riset Federal Reserve Board oleh Lopez-Salido & Vissing-Jorgensen (2023/2025) membuktikan cadangan bank (WRESBAL) dan fluktuasi TGA menentukan kelangkaan likuiditas serta lonjakan spread pasar uang (seperti Sept 2019). Horizon aliran 13 minggu (1 kuartal) menyaring noise tanggal pajak jangka pendek.",
    foundationEn: "Gross Fed assets (WALCL) miss dollar-for-dollar liquidity drains from Treasury General Account (TGA) rebuilds and ON RRP take-up. Federal Reserve research by Lopez-Salido & Vissing-Jorgensen (2023/2025) demonstrates that bank reserve supply (WRESBAL) and TGA swings govern reserve scarcity and funding-rate spikes. A 13-week (1-quarter) flow horizon smooths tax-date noise.",
    references: [
      "Lopez-Salido & Vissing-Jorgensen (2023/2025, Federal Reserve Board / NBER, SSRN 4371999)",
      "Vissing-Jorgensen (2025, FRBSF: Fluctuations in the Treasury General Account)"
    ],
    marketImpactId: "Impuls positif Net Liquidity & Reserves menjadi pendorong likuiditas utama bagi BTCUSD, ETHUSD, dan saham beta tinggi; penyusutan berkelanjutan (QT + TGA rebuild) mempersempit ruang reli risiko.",
    marketImpactEn: "Positive Net Liquidity and Reserve impulses support BTC, ETH, and high-beta equities; sustained drains (QT + TGA rebuilds) cap risk-asset upside."
  },
  pillar_f: {
    key: "pillar_f",
    stage: "local",
    domain: "macro",
    titleId: "Pilar F: Credit Distress, FCI & Vol Stress (15%)",
    titleEn: "Pillar F: Credit Distress, FCI & Vol Stress (15%)",
    plainId: "Mengukur tekanan sistemik pasar keuangan lintas siklus 10 tahun menggunakan Chicago Fed ANFCI (105 variabel), NY Fed Corporate Market Distress Index (CMDI), dan struktur tenor volatilitas VIX/VIX3M.",
    plainEn: "Measures cross-cycle systemic financial stress over a 10-year window using Chicago Fed ANFCI (105 variables), NY Fed Corporate Market Distress Index (CMDI), and VIX/VIX3M volatility term structure.",
    formula: "0.45·−z(ANFCI, 520w) + 0.35·−z(NYFED:CMDI, 520w) + 0.20·−z(VIX/VIX3M, 1260d)",
    foundationId: "FRED HY OAS (BAMLH0A0HYM2) terpotong lisensi ke 3 tahun saja (tanpa episode krisis kredit) sehingga gagal mengkalibrasi stres sungguhan. Pilar F v2 menggantinya dengan ANFCI (Brave & Butters, 2011, 45%) yang merangkum 105 indikator finansial dan sudah diortogonalisasi terhadap siklus ekonomi agar tidak double-counting dengan Pilar D; NY Fed CMDI (Boyarchenko et al., rev. 2024, 35%) yang menggabungkan pasar obligasi korporasi primer+sekunder sejak 2005 (mencakup GFC & COVID); serta rasio VIX/VIX3M (20%) untuk mendeteksi backwardation hedging akut. Jendela 10 tahun (520 minggu) memastikan krisis nyata selalu masuk baseline.",
    foundationEn: "FRED HY OAS is license-truncated to 3 years without a credit crisis, distorting stress calibration. Pillar F v2 replaces it with Chicago Fed ANFCI (Brave & Butters, 2011, 45%, 105 financial variables orthogonalized to macro growth to avoid double-counting Pillar D), NY Fed CMDI (Boyarchenko et al., 2024, 35%, primary+secondary bond market functioning since 2005 including GFC & COVID), and VIX/VIX3M term structure (20%) for acute hedging backwardation.",
    references: [
      "Brave & Butters (2011, Chicago Fed Economic Perspectives; 2024 Chicago Fed Insights: ANFCI)",
      "Boyarchenko, Crump, Kovner & Shachar (2021; rev. Sept 2024, NY Fed Staff Report No. 957: CMDI)"
    ],
    marketImpactId: "Lonjakan ANFCI/CMDI atau VIX/VIX3M > 1.0 (backwardation) adalah sinyal Risk-Off kuat: kurangi leverage, hindari masuk melawan tren turun tajam pada ekuitas/kripto, dan waspadai gap lebar.",
    marketImpactEn: "Spiking ANFCI/CMDI or VIX/VIX3M > 1.0 (backwardation) is a strong Risk-Off signal: cut leverage, avoid buying into sharp selloffs, and expect wider gap risk."
  },
  yield_curve: {
    key: "yield_curve",
    stage: "local",
    domain: "macro",
    titleId: "Kurva Yield Treasury AS (Spektrum Penuh O/N s.d. 30Y)",
    titleEn: "US Treasury Yield Curve (Full O/N to 30Y Spectrum)",
    plainId: "Struktur imbal hasil obligasi pemerintah AS dari tenor sangat pendek (EFFR, 1.5M, 3M) hingga jangka panjang (2Y, 7Y, 10Y, 20Y, 30Y), beserta dekomposisinya menjadi Real Yield (TIPS), Breakeven Inflasi, dan ACM Term Premium.",
    plainEn: "Full US Treasury term structure from overnight/bills (EFFR, 1.5M, 3M) through belly and long end (2Y, 7Y, 10Y, 20Y, 30Y), decomposed into Real Yields (TIPS), Breakeven Inflation, and ACM Term Premia.",
    formula: "Nominal(t) ≈ Real_TIPS(t) + Breakeven(t) = Expected_Rate_Path(t) + ACM_Term_Premium(t)",
    foundationId: "Setiap segmen kurva membaca mekanisme berbeda: ujung depan (EFFR, 1.5M–3M, 2Y) merefleksikan kebijakan FOMC 0–24 bulan ke depan (Engstrom & Sharpe, 2019), tenor menengah kurva (5Y–10Y) menjadi tingkat diskonto utama korporasi, KPR, saham, dan emas, sementara ujung panjang (20Y–30Y) menangkap risiko fiskal, pasokan lelang, dan inflasi jangka panjang (Adrian–Crump–Moench, 2013). Mesin quant menggunakan 2Y & 10Y−3M di Pilar A dan 10Y TIPS & ACM 10Y di Pilar B karena ketiganya memiliki korelasi empiris lintas-siklus terkuat, sementara seluruh tenor ditampilkan penuh agar distorsi di segmen mana pun langsung terlihat.",
    foundationEn: "Each curve segment encodes a distinct transmission channel: front-end (EFFR, 1.5M–3M, 2Y) prices 0–24m FOMC policy (Engstrom & Sharpe, 2019), the belly (5Y–10Y) anchors global discount rates for equities, mortgages, and gold, and the long end (20Y–30Y) prices fiscal supply and duration risk (Adrian–Crump–Moench, 2013). The engine weights 2Y & 10Y−3M in Pillar A and 10Y TIPS & ACM 10Y in Pillar B for highest cross-cycle signal power while exposing every tenor transparently.",
    references: [
      "Fisher (1930) Nominal-Real Decomposition",
      "Engstrom & Sharpe (2019, Financial Analysts Journal 75(4))",
      "Adrian, Crump & Moench (2013, JFE: NY Fed ACM Term Premia)"
    ],
    marketImpactId: "Bear steepening (tenor 10Y–30Y naik lebih cepat dari 2Y) menekan durasi, emas, dan saham growth; bull steepening cepat pasca-inversi sering menandai transisi resesi dan repricing dovish agresif.",
    marketImpactEn: "Bear steepening (10Y–30Y rising faster than 2Y) pressures duration, gold, and growth stocks; rapid post-inversion bull steepening often signals recession transition and aggressive dovish repricing."
  },
  fisher_identity: {
    key: "fisher_identity",
    stage: "main",
    domain: "macro",
    titleId: "Fisher Identity (DGS10 ≈ DFII10 + T10YIE)",
    titleEn: "Fisher Identity (DGS10 ≈ DFII10 + T10YIE)",
    plainId: "Uji konsistensi matematis yang memverifikasi bahwa Yield Nominal 10Y (FRED:DGS10) sama dengan penjumlahan Yield Riil 10Y TIPS (FRED:DFII10) ditambah Breakeven Inflasi 10Y (FRED:T10YIE), dengan selisih residual kecil dari premi likuiditas TIPS dan efek tanggal observasi.",
    plainEn: "Mathematical identity check verifying that 10Y Nominal Treasury Yield (FRED:DGS10) equals 10Y TIPS Real Yield (FRED:DFII10) plus 10Y Breakeven Inflation (FRED:T10YIE), up to a small residual from TIPS liquidity premia and observation date lag.",
    formula: "Δ = DGS10 − (DFII10 + T10YIE) · Valid gate: |Δ| ≤ 0.25 pp",
    foundationId: "Sesuai persamaan Irving Fisher (1930), imbal hasil obligasi nominal selalu tersusun dari kompensasi bunga riil ditambah kompensasi ekspektasi inflasi. Pengecekan otomatis ini memastikan tidak ada korupsi unit, salah skala, atau sinkronisasi rusak di antara ketiga seri Treasury FRED sebelum dipakai oleh Pilar A, Pilar B, dan model valuasi emas/ekuitas. Residual non-nol kecil (±1–15 bp) mencerminkan perbedaan tanggal rilis harian atau premi likuiditas pasar TIPS (D'Amico, Kim & Wei, 2018).",
    foundationEn: "Under Irving Fisher's (1930) decomposition, nominal bond yields equal real return plus inflation compensation. Automating this gate detects unit corruption, scale drift, or desync across FRED Treasury series before they enter Pillars A/B. Small residuals (±1–15 bp) reflect TIPS liquidity premia or 1-day publication lags (D'Amico, Kim & Wei, 2018).",
    references: [
      "Irving Fisher (1930, The Theory of Interest)",
      "D'Amico, Kim & Wei (2018, JFQA: Tips from TIPS: Inflation Risk & Liquidity Premia)"
    ],
    marketImpactId: "Kenaikan DGS10 yang didominasi DFII10 (real yield naik) bersifat negatif keras untuk XAUUSD, NQ1, dan BTC; kenaikan DGS10 yang didominasi T10YIE (breakeven naik sementara real yield datar) jauh lebih suportif bagi emas dan komoditas.",
    marketImpactEn: "A DGS10 rise driven by DFII10 (real yield) is a sharp headwind for Gold, Nasdaq, and BTC; a rise driven by T10YIE (breakeven) with flat real yields is far more supportive for gold and commodities."
  },
  curve_slope: {
    key: "curve_slope",
    stage: "main",
    domain: "macro",
    titleId: "Yield Curve Slope (10Y−3M & 2s10s)",
    titleEn: "Yield Curve Slope (10Y−3M & 2s10s)",
    plainId: "Kemiringan kurva imbal hasil obligasi pemerintah AS yang membandingkan tenor panjang (10Y) terhadap tenor pendek (3M untuk intermediasi perbankan dan 2Y untuk siklus kebijakan FOMC).",
    plainEn: "US Treasury yield curve slope comparing long-term 10Y yields against short-term 3M (bank maturity transformation) and 2Y (FOMC policy path) yields.",
    formula: "Slope_10Y3M = FRED:T10Y3M · Slope_2s10s = DGS10 − DGS2 · Inverted if < 0.00%",
    foundationId: "Estrella & Mishkin (1998) membuktikan spread 10Y−3M merupakan prediktor resesi 4-kuartal paling akurat secara historis karena ketika suku bunga pendanaan jangka pendek (3M) melebihi imbal hasil kredit jangka panjang (10Y), margin intermediasi bank menyempit dan kredit melambat. Spread 2s10s melengkapinya dengan membaca ekspektasi pasar apakah suku bunga 2 tahun ke depan terlalu restriktif terhadap pertumbuhan jangka panjang. Keduanya ditampilkan berdampingan bersama seluruh tenor 1.5M–30Y agar transisi un-inversion tidak disalahartikan sebagai sinyal Risk-On prematur.",
    foundationEn: "Estrella & Mishkin (1998) established 10Y−3M as the strongest 4-quarter recession predictor because negative slopes compress bank maturity-transformation margins and slow credit creation. Pairing 2s10s adds forward FOMC path sensitivity, preventing premature Risk-On reads during pre-recession bull steepening.",
    references: [
      "Estrella & Mishkin (1998, Review of Economics and Statistics 80(1))",
      "Engstrom & Sharpe (2019, Financial Analysts Journal 75(4))"
    ],
    marketImpactId: "Inversi dalam (< 0%) menandakan pengetatan moneter yang menekan kredit; un-inversion cepat yang dipicu jatuhnya yield 2Y/3M biasanya terjadi menjelang pelonggaran darurat dan lonjakan volatilitas ekuitas.",
    marketImpactEn: "Deep inversion (< 0%) signals restrictive policy squeezing credit; rapid un-inversion driven by plunging 2Y/3M yields typically accompanies late-cycle volatility and defensive rotations."
  },
  sahm_rule: {
    key: "sahm_rule",
    stage: "main",
    domain: "macro",
    titleId: "Sahm Rule Recession Trigger (< 0.50 pp)",
    titleEn: "Sahm Rule Recession Trigger (< 0.50 pp)",
    plainId: "Indikator resesi real-time berbasis tingkat pengangguran AS (U-3) yang menyala ketika rata-rata bergerak 3-bulan pengangguran naik minimal 0.50 poin persentase di atas titik terendah 12 bulan sebelumnya.",
    plainEn: "Real-time US recession onset gauge triggered when the 3-month moving average of the U-3 unemployment rate rises at least 0.50 percentage points above its lowest 3-month average in the prior 12 months.",
    formula: "SAHM_t = MA3(UNRATE)_t − min_{k=1..12}(MA3(UNRATE)_{t−k}) · Trigger ≥ 0.50 pp",
    foundationId: "Dikembangkan Claudia Sahm (2019, Federal Reserve / Brookings Hamilton Project) untuk mengatasi keterlambatan penanggalan resesi NBER yang baru diumumkan 6–18 bulan setelah resesi mulai. Secara historis sejak 1959, dinamika kenaikan pengangguran bersifat non-linear (umpan balik PHK → penurunan belanja → PHK lanjutan): begitu melewati 0.50 pp, ekonomi AS hampir selalu sudah memasuki resesi. Karena itu Pilar D memasukkannya dengan bobot 20% dan status peringatan resesi (Recession Warning).",
    foundationEn: "Created by Claudia Sahm (2019, Brookings Hamilton Project) to solve NBER's 6–18 month recession-dating lag. Because labor-market deteriorations become self-reinforcing once unemployment rises 0.50 pp above its 12-month trough, Pillar D assigns it a 20% weight plus an explicit Recession Warning state override.",
    references: [
      "Claudia Sahm (2019, Brookings Hamilton Project: Direct Stimulus Payments to Individuals)",
      "FRED Real-Time Sahm Rule Recession Indicator (SAHMREALTIME)"
    ],
    marketImpactId: "Sahm < 0.30 menandakan pasar kerja sehat; mendekati 0.40–0.50 memicu rotasi defensif dari komoditas siklikal & saham beta tinggi ke Treasury durasi panjang dan lindung nilai.",
    marketImpactEn: "Readings below 0.30 confirm labor resilience; approaches toward 0.40–0.50 trigger defensive rotations out of cyclicals/high-beta into sovereign duration and hedges."
  },
  net_liquidity: {
    key: "net_liquidity",
    stage: "main",
    domain: "macro",
    titleId: "Fed Net Liquidity (WALCL − TGA − ON RRP)",
    titleEn: "Fed Net Liquidity (WALCL − TGA − ON RRP)",
    plainId: "Jumlah likuiditas dolar bersih (dalam miliar USD) yang efektif beredar di sistem perbankan & pasar modal setelah mengeluarkan saldo kas Departemen Keuangan (TGA) dan dana parkir fasilitas Reverse Repo (ON RRP) dari total aset neraca The Fed (WALCL).",
    plainEn: "Effective dollar liquidity ($B) circulating in financial markets after subtracting the Treasury General Account (TGA) and Overnight Reverse Repo (ON RRP) balances from Federal Reserve total assets (WALCL).",
    formula: "NetLiq($B) = WALCL($M)/1000 − TGA($M)/1000 − RRP($B) · Pillar E: Δ13w z-score (260w)",
    foundationId: "Identitas akuntansi neraca The Fed (H.4.1) menyatakan Cadangan Bank ≈ Aset The Fed (WALCL) − Uang Kartal − TGA − ON RRP. Jika Departemen Keuangan menerbitkan obligasi dan menumpuk kas di TGA (atau money-market fund memarkir dana di ON RRP), uang tunai langsung terserap dari sistem perbankan meski WALCL tidak berubah. Riset Federal Reserve Board (Lopez-Salido & Vissing-Jorgensen, 2023/2025) menunjukkan cadangan bank & variasi TGA menggerakkan tekanan funding pasar uang dan selera risiko lintas aset.",
    foundationEn: "From the Federal Reserve H.4.1 balance-sheet identity, Bank Reserves ≈ WALCL − Currency − TGA − ON RRP. TGA rebuilds or RRP inflows drain market reserves dollar-for-dollar even when WALCL is static. Fed research (Lopez-Salido & Vissing-Jorgensen, 2023/2025) links reserve supply and TGA swings directly to funding spreads and risk-asset liquidity.",
    references: [
      "Federal Reserve Statistical Release H.4.1 (Factors Affecting Reserve Balances)",
      "Lopez-Salido & Vissing-Jorgensen (2023/2025, Federal Reserve Board / NBER)"
    ],
    marketImpactId: "Ekspansi 13-mingguan Net Liquidity menjadi pendorong kuat BTCUSD, ETHUSD, dan indeks Nasdaq; kontraksi tajam (QT + rebuild TGA besar) mempersempit likuiditas dan memicu koreksi aset beta tinggi.",
    marketImpactEn: "Positive 13-week Net Liquidity impulses strongly lift BTC, ETH, and Nasdaq; sharp drains (QT plus heavy TGA rebuilds) tighten liquidity and raise high-beta drawdown risk."
  },
  us10y_nominal: {
    key: "us10y_nominal",
    stage: "raw",
    domain: "macro",
    titleId: "US 10Y Nominal Treasury Yield (FRED:DGS10)",
    titleEn: "US 10Y Nominal Treasury Yield (FRED:DGS10)",
    plainId: "Imbal hasil nominal obligasi pemerintah AS jatuh tempo konstan 10 tahun (Constant Maturity Treasury / H.15) yang dipublikasikan US Treasury dan didistribusikan harian via FRED.",
    plainEn: "Daily 10-year US Constant Maturity Treasury nominal yield published by the US Treasury / Federal Reserve H.15 and ingested via FRED:DGS10.",
    formula: "DGS10 = Expected_Short_Rate_10Y + ACMTP10 ≈ DFII10 + T10YIE",
    foundationId: "Tenor 10Y menjadi patokan global karena merupakan jangkar penetapan harga KPR 30-tahun AS, obligasi korporasi investment-grade, serta tingkat diskonto arus kas (DCF) indeks S&P 500 dan Nasdaq. Namun 10Y tidak pernah dipakai sendirian di sistem ini: Pilar A memakai 2Y (DGS2) dan spread 10Y−3M (T10Y3M), Pilar B memakai 10Y Real Yield (DFII10) dan ACM 10Y Term Premium, sementara spektrum lengkap 1.5M, 3M, 2Y, 7Y, 10Y, 20Y, dan 30Y ditampilkan penuh agar bentuk kurva utuh selalu terbaca.",
    foundationEn: "The 10Y Treasury anchors US 30-year mortgages, corporate bond pricing, and global DCF equity discount rates. Importantly, this terminal never relies solely on 10Y: Pillar A tracks 2Y repricing and 10Y−3M slope, Pillar B decomposes 10Y into TIPS real yield and ACM term premium, and the full 1.5M–30Y curve is exposed across panels.",
    references: [
      "Federal Reserve Statistical Release H.15: Selected Interest Rates",
      "US Department of the Treasury Daily Par Yield Curve Methodology"
    ],
    marketImpactId: "Lonjakan cepat DGS10 (> +30 bp dalam beberapa pekan) menekan valuasi ekuitas growth dan mengangkat Dolar AS; penurunan teratur saat pertumbuhan stabil mendukung ekuitas dan emas.",
    marketImpactEn: "Rapid DGS10 spikes (> +30 bp over weeks) compress equity multiples and lift USD; orderly declines amid stable growth support equities and gold."
  },
  us10y_real: {
    key: "us10y_real",
    stage: "raw",
    domain: "macro",
    titleId: "US 10Y Real Yield: TIPS (FRED:DFII10)",
    titleEn: "US 10Y Real Yield: TIPS (FRED:DFII10)",
    plainId: "Imbal hasil riil obligasi pemerintah AS yang dilindungi inflasi (Treasury Inflation-Protected Securities / TIPS) tenor 10 tahun, mengukur imbal hasil bebas risiko bersih di atas inflasi CPI.",
    plainEn: "10-year US Treasury Inflation-Protected Security (TIPS) real yield measuring risk-free purchasing-power return above CPI inflation.",
    formula: "DFII10 ≈ DGS10 − T10YIE · Pillar B: 40% −z(Δ60d DFII10) + 30% −z(DFII10) + 30% −z(Δ60d ACMTP10)",
    foundationId: "Berbeda dari yield nominal, DFII10 mengukur biaya peluang riil memegang aset tanpa arus kas seperti Emas (XAUUSD), Perak (XAGUSD), dan Bitcoin, sekaligus tingkat diskonto riil untuk saham durasi panjang (Nasdaq). Riset Erb & Harvey (2013) dan Ilmanen et al. (2014, AQR) menunjukkan perubahan real yield adalah faktor makro tunggal dengan daya jelas tertinggi terhadap pergerakan emas dan durasi. Tenor 5Y TIPS (DFII5) dan model real rate Cleveland Fed (1Y/10Y) juga tersedia penuh di panel Kurva.",
    foundationEn: "Unlike nominal yields, DFII10 measures the true opportunity cost of holding non-yielding stores of value (Gold, Silver, BTC) and the real discount rate for long-duration equities. Erb & Harvey (2013) and AQR (Ilmanen et al., 2014) document real-yield shocks as the dominant macro factor for gold and duration.",
    references: [
      "Erb & Harvey (2013, Financial Analysts Journal: The Golden Dilemma)",
      "Ilmanen, Maloney & Ross (2014, AQR / JPM 40(3))"
    ],
    marketImpactId: "Arah terbalik (sign −1): lonjakan DFII10 adalah tekanan terbesar bagi XAUUSD, XAGUSD, NQ1, dan BTC; penurunan DFII10 menjadi katalis reli terkuat logam mulia dan aset growth.",
    marketImpactEn: "Inverse transmission (sign −1): rising DFII10 is the primary headwind for XAUUSD, XAGUSD, NQ1, and BTC; falling DFII10 is the strongest catalyst for precious metals and growth assets."
  },
  hy_credit_oas: {
    key: "hy_credit_oas",
    stage: "raw",
    domain: "macro",
    titleId: "High-Yield Credit OAS (FRED:BAMLH0A0HYM2)",
    titleEn: "High-Yield Credit OAS (FRED:BAMLH0A0HYM2)",
    plainId: "Selisih imbal hasil (Option-Adjusted Spread, dalam %) obligasi korporasi AS berperingkat non-investment grade (junk / BB ke bawah) di atas US Treasury bertenor sepadan.",
    plainEn: "ICE BofA US High-Yield Option-Adjusted Spread (%) measuring the extra yield investors demand over duration-matched US Treasuries to hold sub-investment-grade corporate debt.",
    formula: "HY_OAS = Yield_HY_Index − Treasury_Spot_Curve − Call_Option_Value",
    foundationId: "HY OAS adalah barometer paling sensitif atas risiko gagal bayar korporasi dan kesehatan pasar kredit swasta. Namun lisensi ICE BofA di FRED memotong riwayat publik ke ~3 tahun terakhir tanpa mencakup krisis GFC 2008 atau COVID 2020 (tercatat pada kebijakan D-032). Karena itu HY OAS ditampilkan transparan sebagai monitor harian di Kompas Utama & Bab Kredit, sementara skor Z Pilar F v2 mengandalkan jendela 10-tahun Chicago Fed ANFCI (105 variabel) + NY Fed CMDI (sejak 2005) + VIX/VIX3M agar kalibrasi stres mencakup krisis nyata.",
    foundationEn: "HY OAS is a high-sensitivity gauge of corporate default risk and private credit conditions. Because ICE BofA's FRED license truncates public history to ~3 years without a true credit crisis (policy D-032), HY OAS is displayed transparently for daily monitoring while Pillar F v2 scores systemic stress on 10-year Chicago Fed ANFCI + NY Fed CMDI (since 2005) + VIX/VIX3M.",
    references: [
      "ICE BofA US High Yield Index OAS Methodology (FRED:BAMLH0A0HYM2)",
      "Gilchrist & Zakrajšek (2012, American Economic Review: Credit Spreads and Business Cycle Fluctuations)"
    ],
    marketImpactId: "Spread sempit (< 3.5%) mencerminkan selera risiko korporasi sehat; pelebaran cepat (+50–100 bp) mendahului drawdown ekuitas/kripto dan menuntut pengurangan leverage.",
    marketImpactEn: "Tight spreads (< 3.5%) reflect healthy credit appetite; rapid widening (+50–100 bp) frequently leads equity/crypto drawdowns and calls for lower leverage."
  },
  acm_term_premium: {
    key: "acm_term_premium",
    stage: "local",
    domain: "macro",
    titleId: "NY Fed ACM Term Premium (1Y · 2Y · 5Y · 10Y)",
    titleEn: "NY Fed ACM Term Premium (1Y · 2Y · 5Y · 10Y)",
    plainId: "Kompensasi risiko ekstra (dalam %) yang diminta investor obligasi untuk mengunci dana pada tenor lebih panjang dibanding menggulirkan suku bunga jangka pendek berturut-turut, dihitung dari model 5-faktor Adrian–Crump–Moench NY Fed.",
    plainEn: "Extra risk compensation (%) demanded by bond investors to lock capital into longer maturities rather than rolling short-term rates, estimated by the NY Fed 5-factor Adrian–Crump–Moench affine term-structure model.",
    formula: "Yield(n) = Risk_Neutral_Expected_Path(n) + ACMTP(n) · n ∈ {1Y, 2Y, 5Y, 10Y}",
    foundationId: "Model Adrian, Crump & Moench (2013, NY Fed) memisahkan kenaikan yield Treasury menjadi dua sumber yang berdampak sangat berbeda bagi trader: (1) ekspektasi kenaikan suku bunga FOMC (risk-neutral path) vs (2) kenaikan Term Premium akibat defisit fiskal, pasokan lelang Treasury, atau ketidakpastian inflasi jangka panjang. Pilar B memberi bobot 30% pada shock Δ60d ACMTP10 agar tekanan durasi fiskal tertangkap secara eksplisit.",
    foundationEn: "Adrian, Crump & Moench (2013, NY Fed) separate Treasury yield moves into expected FOMC policy rates versus fiscal/duration risk compensation (term premium). Pillar B weights 60-day ACMTP10 shocks at 30% to capture fiscal supply and duration stress explicitly.",
    references: [
      "Adrian, Crump & Moench (2013, Journal of Financial Economics 110(1))",
      "Kim & Wright (2005, Federal Reserve Board: THREEFYTP10 cross-check)"
    ],
    marketImpactId: "Lonjakan ACM Term Premium (bear steepening fiskal) menekan valuasi ekuitas durasi panjang dan memicu volatilitas obligasi meski The Fed tidak menaikkan suku bunga.",
    marketImpactEn: "Surging ACM Term Premia (fiscal bear steepening) compress long-duration equity valuations and raise bond volatility even when the Fed holds policy rates steady."
  },
  r_star: {
    key: "r_star",
    stage: "local",
    domain: "macro",
    titleId: "Neutral Real Rate (r* · NY Fed LW & HLW)",
    titleEn: "Neutral Real Rate (r* · NY Fed LW & HLW)",
    plainId: "Estimasi suku bunga riil jangka pendek natural (r*) yang menjaga ekonomi AS pada kapasitas penuh dengan inflasi stabil di 2%: tanpa mendorong maupun mengerem pertumbuhan.",
    plainEn: "Estimated natural real short-term interest rate (r*) consistent with the US economy operating at full potential and stable 2% inflation, neither stimulating nor restraining activity.",
    formula: "Real Policy Gap = (DFF − CLEVE:EXPINF_1Y) − NYFED:HLW_RSTAR",
    foundationId: "Model Laubach–Williams (LW) dan Holston–Laubach–Williams (HLW, adaptasi pasca-COVID 2023) dari NY Fed menggunakan Kalman Filter atas GDP, inflasi inti, dan suku bunga riil. Suku bunga nominal DFF 4% bisa terasa longgar saat inflasi 5%, tetapi sangat restriktif saat inflasi 2%. Membandingkan suku bunga riil (DFF − EXPINF_1Y) terhadap HLW r* memberi ukuran objektivitas ketatnya rem moneter The Fed (bobot 45% pada Pilar A).",
    foundationEn: "The NY Fed Laubach–Williams (LW) and COVID-adapted Holston–Laubach–Williams (HLW, 2023) Kalman-filter models estimate the unobservable neutral real rate. Comparing real short rates (DFF − EXPINF_1Y) against HLW r* measures objective monetary restrictiveness (45% weight in Pillar A).",
    references: [
      "Holston, Laubach & Williams (2017, JIE; 2023, NY Fed Staff Report No. 1063)",
      "Laubach & Williams (2003, Review of Economics and Statistics)"
    ],
    marketImpactId: "Gap (r − r*) > +0.5% menandakan kebijakan restriktif yang perlahan mendinginkan pertumbuhan/inflasi dan menopang USD; gap < −0.5% menandakan kebijakan akomodatif yang mendukung aset risiko.",
    marketImpactEn: "Policy gap (r − r*) > +0.5% signals restrictive policy cooling growth and supporting USD; gaps below −0.5% signal accommodative policy supporting risk assets."
  },
  cmdi_distress: {
    key: "cmdi_distress",
    stage: "local",
    domain: "macro",
    titleId: "NY Fed Corporate Market Distress Index (CMDI)",
    titleEn: "NY Fed Corporate Market Distress Index (CMDI)",
    plainId: "Indeks stres menyeluruh pasar obligasi korporasi AS (skala 0 s.d. 1) yang menggabungkan kondisi pasar primer (penerbitan baru) dan pasar sekunder (spread, likuiditas, dislokasi harga) untuk segmen Market, Investment Grade (IG), dan High Yield (HY).",
    plainEn: "Comprehensive US corporate bond market functioning index (0 to 1 scale) integrating primary-market issuance and secondary-market spreads, liquidity, and pricing dislocations across headline Market, Investment Grade (IG), and High Yield (HY).",
    formula: "CMDI ∈ [0, 1] · Pillar F: 35% × −z(EODHD:CMDI, 520w / 10y)",
    foundationId: "Berbeda dari HY OAS di FRED yang riwayatnya terpotong 3 tahun, CMDI (Boyarchenko, Crump, Kovner & Shachar, NY Fed Staff Report 957, rev. 2024) tersedia sejak 2005 mencakup krisis GFC 2008 dan COVID 2020. CMDI menangkap kemacetan pasar obligasi primer (perusahaan gagal menerbitkan refinancing) bahkan sebelum spread sekunder meledak, sehingga dijadikan jangkar 35% pada Pilar F.",
    foundationEn: "Unlike license-truncated 3-year FRED HY OAS, NY Fed CMDI (Boyarchenko et al., Staff Report 957, rev. 2024) spans back to 2005 including GFC and COVID. It captures primary-market issuance freezes before secondary spreads blow out, anchoring 35% of Pillar F on a 10-year z-score window.",
    references: [
      "Boyarchenko, Crump, Kovner & Shachar (2021; rev. Sept 2024, NY Fed Staff Report No. 957)"
    ],
    marketImpactId: "CMDI rendah (< 0.25) menunjukkan pipa pembiayaan korporasi lancar; lonjakan menembus 0.40–0.50 menandakan dislokasi kredit sistemik yang memicu fase Risk-Off lintas aset.",
    marketImpactEn: "Low CMDI (< 0.25) confirms healthy corporate funding pipelines; surges above 0.40–0.50 signal systemic credit dislocation and cross-asset Risk-Off deleveraging."
  },
  curve_factors: {
    key: "curve_factors",
    stage: "local",
    domain: "macro",
    titleId: "Faktor Kurva Fixed-Income (2s5s10s Curvature, Front-End 1Y−3M & Kink)",
    titleEn: "Fixed-Income Curve Factors (2s5s10s Curvature, Front-End 1Y−3M & Kinks)",
    plainId: "Empat sinyal institusional dari kurva par US Treasury penuh (1M–30Y): Curvature Belly Butterfly 2s5s10s, Jalur Kebijakan Front-End (1Y−3M & 6M−3M), T-Bill Kink (3M−1M), dan Dislokasi Likuiditas 20Y.",
    plainEn: "Four institutional fixed-income signals extracted from the full US Treasury Par Curve (1M–30Y): 2s5s10s Belly Butterfly Curvature, Front-End Policy Path (1Y−3M & 6M−3M), T-Bill Kink (3M−1M), and 20Y Long-End Liquidity Kink.",
    formula: "2s5s10s = 2×5Y − (2Y + 10Y) · FrontEnd = 1Y − 3M & 6M − 3M · BillKink = 3M − 1M · Kink20Y = 20Y − 0.5×(10Y + 30Y)",
    foundationId: "Litterman & Scheinkman (1991, Journal of Fixed Income) membuktikan >98% variasi kurva obligasi dijelaskan 3 faktor PCA: Level, Slope, dan Curvature (2s5s10s Butterfly). Belly 5Y yang murah (+bp tinggi) secara historis menandai puncak hawkish FOMC menjelang pivot kebijakan. Sementara spread 1Y−3M & 6M−3M mengikuti Engstrom & Sharpe (2019, FAJ) sebagai ukuran langsung harga pasar atas pemangkasan/kenaikan bunga FOMC 2–4 rapat ke depan, dan 20Y Kink memantau stres likuiditas pasar obligasi jangka panjang.",
    foundationEn: "Litterman & Scheinkman (1991, JFI) show >98% of Treasury curve variance is driven by Level, Slope, and Curvature (2s5s10s Butterfly), where belly cheapening often flags peak hawkishness ahead of Fed pivots. Front-end 1Y−3M & 6M−3M follow Engstrom & Sharpe (2019, FAJ) to price upcoming FOMC cuts/hikes directly, while the 20Y kink tracks long-end off-the-run dealer liquidity stress.",
    references: [
      "Litterman & Scheinkman (1991, Journal of Fixed Income: Common Factors Affecting Bond Returns)",
      "Engstrom & Sharpe (2019, FAJ 75(4): Near-Term Forward Yield Spread)"
    ],
    marketImpactId: "1Y−3M negatif dalam (≤ −25bp) menandakan pasar sudah memprice-in pemangkasan bunga The Fed (tailwind emas & obligasi); 2s5s10s melonjak positif menandakan puncak tekanan hawkish; 20Y Kink ≥ +20bp menandakan stres suplai/likuiditas obligasi jangka panjang.",
    marketImpactEn: "Deeply negative 1Y−3M (≤ −25bp) signals market-priced Fed cuts (gold/duration tailwind); positive 2s5s10s surges flag peak hawkish pressure; 20Y kink ≥ +20bp signals long-end Treasury liquidity dislocation."
  },
  fedwatch: {
    key: "fedwatch",
    stage: "local",
    domain: "macro",
    titleId: "CME FedWatch: Probabilitas Suku Bunga FOMC",
    titleEn: "CME FedWatch: FOMC Rate Probabilities",
    plainId: "Probabilitas tersirat pasar (dalam %) apakah FOMC akan memangkas (Ease), menahan (Hold), atau menaikkan (Hike) suku bunga acuan pada rapat mendatang.",
    plainEn: "Market-implied probabilities (%) of FOMC cuts (Ease), holds (Hold), or hikes (Hike) at upcoming policy meetings.",
    formula: "Implied EFFR = 100 − Price(30-Day Fed Funds Futures) · Binomial meeting tree",
    foundationId: "Dihitung langsung dari harga kontrak CME 30-Day Fed Funds Futures yang diperdagangkan institusi dengan modal riil, sehingga jauh lebih responsif dan objektif dibanding survei opini ekonom.",
    foundationEn: "Derived directly from CME 30-Day Fed Funds Futures prices backed by institutional balance sheets, updating instantaneously on every macro release.",
    references: ["CME Group FedWatch Tool Methodology"],
    marketImpactId: "Repricing cepat ke arah Ease (pemangkasan) cenderung mendorong emas, kripto, dan indeks growth; repricing ke Hold/Hike menguatkan USD dan menekan durasi.",
    marketImpactEn: "Rapid repricing toward Ease supports gold, crypto, and growth equities; repricing toward Hold/Hike strengthens USD and pressures duration."
  },
  global_sovereign_yields: {
    key: "global_sovereign_yields",
    stage: "local",
    domain: "macro",
    titleId: "Kurva Yield Sovereign G10, Carry Spread & Harga Properti Riil BIS",
    titleEn: "G10 Sovereign Yield Curves, Carry Spreads & BIS Real Property Prices",
    plainId: "Memantau imbal hasil obligasi pemerintah tenor 2Y dan 10Y lintas ekonomi G10 (AS, Jerman, Jepang, Inggris, Australia, Kanada, Swiss, Italia, Prancis), selisih carry 2Y/10Y (termasuk US−AU dan US−CA), serta pertumbuhan tahunan harga properti riil BIS.",
    plainEn: "Tracks 2Y and 10Y sovereign government bond yields across G10 economies (US, Germany, Japan, UK, Australia, Canada, Switzerland, Italy, France), 2Y/10Y carry differentials (including US−AU and US−CA), and BIS real residential property price YoY growth.",
    formula: "Spread_bp = (Yield_A − Yield_B) × 100 · z_60d = (Spread_t − μ_60d) / σ_60d",
    foundationId: "Perbedaan imbal hasil antar-obligasi negara G10 menggerakkan arus modal carry FX, transmisi kebijakan moneter lintas negara, dan biaya pendanaan global. Menggabungkan spread 2Y (US−AU untuk AUDUSD, US−CA untuk USDCAD) bersama spread 10Y (US−DE, US−JP, US−UK, BTP−Bund, OAT−Bund) serta harga properti riil BIS mengukur kanal suku bunga hingga sektor perumahan lintas siklus.",
    foundationEn: "Cross-country G10 sovereign yield differentials govern FX carry flows, international monetary transmission, and global funding costs. Pairing 2Y carry spreads (US−AU for AUDUSD, US−CA for USDCAD) with 10Y sovereign spreads (US−DE, US−JP, US−UK, BTP−Bund, OAT−Bund) and BIS real property prices captures rate transmission through housing cycles.",
    references: [
      "Clarida & Waldman (2008, NBER: Is Bad News About Inflation Good News for the Exchange Rate?)",
      "Bank for International Settlements (BIS) Selected Residential Property Prices Statistics"
    ],
    marketImpactId: "Pelebaran spread yield 2Y AS terhadap Australia atau Kanada mendorong pelemahan AUDUSD dan penguatan USDCAD; kontraksi harga properti riil BIS menandakan tekanan transmisi suku bunga ketat pada neraca rumah tangga.",
    marketImpactEn: "Widening US 2Y spreads over Australia or Canada weigh on AUDUSD and lift USDCAD; contracting BIS real property prices signal tighter rate transmission onto household balance sheets."
  },
  btp_bund_spread: {
    key: "btp_bund_spread",
    stage: "local",
    domain: "macro",
    titleId: "Spread Sovereign Eropa (BTP−Bund & OAT−Bund 10Y)",
    titleEn: "Eurozone Sovereign Risk Spreads (BTP−Bund & OAT−Bund 10Y)",
    plainId: "Selisih imbal hasil obligasi pemerintah 10 tahun Italia (BTP) dan Prancis (OAT) di atas obligasi pemerintah Jerman (Bund) dalam basis poin sebagai barometer utama risiko fragmentasi fiskal Zona Euro.",
    plainEn: "Ten-year yield differential of Italian BTP and French OAT sovereign bonds over German Bunds in basis points, serving as the primary barometer of Eurozone fiscal fragmentation risk.",
    formula: "BTP_Bund_10Y (bp) = (IT_10Y − DE_10Y) × 100 · OAT_Bund_10Y (bp) = (FR_10Y − DE_10Y) × 100",
    foundationId: "Karena negara-negara Zona Euro berbagi mata uang tunggal tanpa penerbitan utang fiskal bersama yang penuh, risiko defisit dan keberlanjutan utang tercermin langsung pada pelebaran spread BTP−Bund dan OAT−Bund. Dalam kerangka kebijakan moneter ECB (Transmission Protection Instrument), pelebaran cepat di atas z-score 60 hari (+1.5σ hingga +2σ) menandakan ketegangan pasar obligasi Eropa sebelum merembet ke perbankan dan EURUSD.",
    foundationEn: "Because Eurozone sovereigns share a common currency without unified fiscal debt issuance, fiscal stress prices directly into BTP−Bund and OAT−Bund spreads. Under ECB fragmentation monitoring (Transmission Protection Instrument), rapid 60-day z-score widening above +1.5σ to +2σ flags European sovereign stress ahead of bank-equity and EURUSD spillovers.",
    references: [
      "European Central Bank (ECB) Transmission Protection Instrument (TPI) Framework",
      "De Santis (2012, ECB Working Paper No. 1419: The Euro Area Sovereign Debt Crisis)"
    ],
    marketImpactId: "Pelebaran tajam BTP−Bund atau OAT−Bund menekan EURUSD, saham perbankan Eropa, dan selera risiko global sambil mendorong arus safe-haven ke USD, CHF, dan emas.",
    marketImpactEn: "Sharp BTP−Bund or OAT−Bund widening pressures EURUSD, European financials, and global risk appetite while bidding safe-haven USD, CHF, and gold."
  },
  hqm_credit_curve: {
    key: "hqm_credit_curve",
    stage: "local",
    domain: "macro",
    titleId: "Kurva Obligasi Korporasi HQM US Treasury (1984–Kini)",
    titleEn: "US Treasury High Quality Market (HQM) Corporate Bond Curve (1984–Present)",
    plainId: "Kurva imbal hasil obligasi korporasi AS berperingkat tinggi (AAA, AA, A) tenor 2Y hingga 30Y yang diterbitkan resmi oleh Departemen Keuangan AS sejak 1984, beserta spread 10Y terhadap US Treasury (DGS10).",
    plainEn: "Official US Treasury High Quality Market (HQM) corporate bond par yield curve (AAA, AA, A rated) across 2Y to 30Y maturities since 1984, paired with its 10Y spread over US Treasuries (DGS10).",
    formula: "HQM_10Y_Spread (bp) = (HQM_PAR_10Y − DGS10) × 100 · z_60d = zscore(HQM_10Y_Spread)",
    foundationId: "Kurva HQM dirancang US Treasury untuk penetapan suku bunga diskonto aktuaria dana pensiun berdasarkan data obligasi korporasi investment-grade berperingkat tertinggi sejak 1984. Dengan riwayat 40+ tahun melampaui keterbatasan lisensi indeks kredit jangka pendek, spread HQM 10Y terhadap DGS10 menangkap siklus pengetatan biaya pendanaan korporasi kelas atas secara lintas dekade.",
    foundationEn: "Published by the US Department of the Treasury for pension liability discounting using top-tier AAA/AA/A corporate bond pricing since 1984, the HQM curve provides a 40+ year uninterrupted corporate credit benchmark free from short-window license truncation.",
    references: [
      "US Department of the Treasury High Quality Market (HQM) Corporate Bond Yield Curve Methodology",
      "Girola (2005, US Treasury Office of Economic Policy: The Treasury Corporate Bond Yield Curve)"
    ],
    marketImpactId: "Pelebaran spread HQM 10Y−DGS10 menandakan kenaikan biaya modal korporasi investment-grade dan pengetatan kondisi finansial; penyempitan menopang valuasi ekuitas dan penerbitan obligasi korporasi.",
    marketImpactEn: "Widening HQM 10Y−DGS10 spreads signal rising investment-grade funding costs and tighter financial conditions; compression supports equity multiples and corporate issuance."
  },
  cftc_cds_aggregates: {
    key: "cftc_cds_aggregates",
    stage: "local",
    domain: "macro",
    titleId: "Agregat Notional CDS Korporasi CFTC (High Yield & Investment Grade)",
    titleEn: "CFTC Corporate Credit Default Swap (CDS) Notional Aggregates (HY & IG)",
    plainId: "Total nilai notional bruto dan bersih (dalam miliar USD) kontrak derivatif proteksi gagal bayar kredit (CDS) indeks High Yield (CDX HY) dan Investment Grade (CDX IG) beserta entitas terbesar dari laporan mingguan CFTC Swaps.",
    plainEn: "Weekly gross and net notional exposure ($B) across High Yield (CDX HY) and Investment Grade (CDX IG) corporate Credit Default Swaps plus top referenced entities from the official CFTC Swaps Report.",
    formula: "Total_Gross_CDS ($B) = HY_Gross_Notional + IG_Gross_Notional · Net_Risk_Ratio = Total_Net / Total_Gross",
    foundationId: "Berbeda dari pasar obligasi tunai yang likuiditas sekundernya dapat membeku saat stres, pasar indeks CDS (CDX IG & HY) adalah instrumen utama hedge fund dan bank untuk melindungi portofolio kredit secara cepat. Pemantauan notional bruto/bersih CFTC mengukur skala permintaan asuransi gagal bayar korporasi serta konsentrasi risiko kredit pada sektor tertentu.",
    foundationEn: "Unlike cash corporate bonds whose secondary liquidity can freeze during stress, CDX IG and HY index swaps serve as the primary institutional vehicle for rapid credit hedging. Tracking CFTC gross and net CDS notional quantifies aggregate default-protection demand and sector-level credit concentration.",
    references: [
      "CFTC Weekly Swaps Report Credit Default Swaps Methodology",
      "Oehmke & Zawadowski (2017, Review of Financial Studies: The Anatomy of the CDS Market)"
    ],
    marketImpactId: "Lonjakan tajam notional bruto/bersih HY CDS menandakan meningkatnya permintaan hedging gagal bayar institusional yang menjadi peringatan risiko bagi ekuitas siklikal dan kredit non-IG.",
    marketImpactEn: "Surging HY CDS gross and net notional signals elevated institutional default hedging, warning of downside pressure across cyclical equities and high-yield credit."
  },
  etf_total_return_ratios: {
    key: "etf_total_return_ratios",
    stage: "local",
    domain: "macro",
    titleId: "Rasio Total-Return Lintas Aset (7 Pasangan ETF Institusional)",
    titleEn: "Cross-Asset Total-Return Ratios (7 Institutional ETF Pairs)",
    plainId: "Tujuh rasio kekuatan relatif berbasis harga adjusted total-return (mencakup dividen dan distribusi kupon) untuk mengukur selera risiko kredit, rotasi siklikal, partisipasi breadth, kepemimpinan semikonduktor, kesehatan bank regional, dan leverage penambang emas.",
    plainEn: "Seven relative-strength ratios computed on dividend- and coupon-adjusted total-return ETF prices to gauge credit risk appetite, cyclical rotation, equity breadth, semiconductor leadership, regional bank stress, and gold-miner operating leverage.",
    formula: "R_t = AdjClose(Num)_t / AdjClose(Den)_t · z_252d = (R_t − μ_252d) / σ_252d · Pct_252d = rank(R_t, 252d)",
    foundationId: "Menggunakan harga penutupan biasa pada ETF obligasi (HYG, IEF, LQD, TLT) menimbulkan bias turun semu akibat pembayaran kupon bulanan; memakai adjusted total return menghilangkan distorsi distribusi tersebut. Ketujuh pasangan (HYG/IEF kredit HY vs Treasury, LQD/TLT kredit IG vs durasi panjang, XLY/XLP konsumsi siklikal vs defensif, RSP/SPY breadth equal-weight vs cap-weight, SMH/SPY siklikal semikonduktor, KRE/XLF stres bank regional, dan GDX/GLD leverage operasional penambang emas) distandarkan dengan z-score 60H/252H dan persentil 252H untuk mengklasifikasikan rezim Risk-On, Netral, atau Risk-Off.",
    foundationEn: "Computing ratios on unadjusted ETF prices introduces downward drift in fixed-income pairs (HYG, IEF, LQD, TLT) due to monthly coupon distributions; adjusted total-return series remove distribution distortion. The seven cross-asset pairs (HYG/IEF high-yield credit, LQD/TLT investment-grade credit vs long duration, XLY/XLP cyclical vs defensive consumption, RSP/SPY equal-weight breadth, SMH/SPY semiconductor leadership, KRE/XLF regional bank stress, and GDX/GLD gold-miner leverage) are standardized via 60D/252D z-scores and 252D percentiles to classify Risk-On, Neutral, or Risk-Off regimes.",
    references: [
      "Ilmanen (2011, Expected Returns: Cross-Asset Risk Premia & Relative Value)",
      "Fama & French (1993, Journal of Financial Economics: Common Risk Factors in Stock and Bond Returns)"
    ],
    marketImpactId: "Penguatan serentak rasio kredit (HYG/IEF, LQD/TLT), siklikal (XLY/XLP, SMH/SPY), dan breadth (RSP/SPY, KRE/XLF) mengonfirmasi ekspansi Risk-On lintas aset; pelemahan serentak menandai rotasi defensif Risk-Off dan pengetatan kondisi kredit.",
    marketImpactEn: "Broad strength across credit (HYG/IEF, LQD/TLT), cyclical leadership (XLY/XLP, SMH/SPY), and breadth (RSP/SPY, KRE/XLF) confirms cross-asset Risk-On momentum; synchronized breakdowns flag defensive Risk-Off rotation and tightening credit appetite."
  },
  contango: {
    key: "contango",
    stage: "local",
    domain: "macro",
    titleId: "Contango (Struktur Kurva Volatilitas & Berjangka Normal)",
    titleEn: "Contango (Upward-Sloping Volatility & Futures Term Structure)",
    plainId: "Kondisi kurva berjangka atau volatilitas yang menanjak ke tenor lebih panjang: kontrak atau indeks jangka pendek lebih rendah dibanding tenor lebih jauh (misalnya VIX9D/VIX < 1.00, VIX/VIX3M < 1.00, atau futures bulan depan lebih murah dibanding bulan belakang).",
    plainEn: "An upward-sloping volatility or futures term structure where near-term pricing sits below longer-dated tenors (for example VIX9D/VIX < 1.00, VIX/VIX3M < 1.00, or front-month futures trading below deferred contracts).",
    formula: "Vol_Contango = (VIX9D / VIX < 1.00) ∧ (VIX / VIX3M < 1.00) · Futures_Roll = (F_front − F_next) / F_next < 0",
    foundationId: "Pada pasar volatilitas ekuitas, kurva contango mencerminkan premi ketidakpastian waktu normal karena risiko jangka panjang lebih besar dari hari ini (Mixon, 2007; Rhoads, 2011). Pada pasar komoditas, teori penyimpanan (Working, 1949) menjelaskan bahwa contango muncul saat persediaan fisik memadai sehingga harga tenor jauh mencerminkan biaya simpan dan bunga (cost of carry).",
    foundationEn: "In equity volatility markets, contango reflects a normal upward-sloping time risk premium where longer-horizon uncertainty exceeds spot calm (Mixon, 2007; Rhoads, 2011). In commodity futures, the theory of storage (Working, 1949) links contango to ample physical inventories where deferred contracts incorporate storage and financing costs.",
    references: [
      "Working (1949), The Theory of Price of Storage, American Economic Review 39(6)",
      "Mixon (2007), The Implied Volatility Term Structure of Stock Index Options, Journal of Empirical Finance"
    ],
    marketImpactId: "Contango moderat pada VIX9D/VIX dan VIX/VIX3M menandakan rezim hedging tenang yang kondusif bagi tren ekuitas dan aset risiko; contango terlalu dalam (< 0.85) dapat menandai rasa puas berlebih (complacency) menjelang lonjakan volatilitas.",
    marketImpactEn: "Moderate contango in VIX9D/VIX and VIX/VIX3M signals calm hedging conditions supportive of equities and risk assets; unusually steep contango (< 0.85) can flag hedging complacency ahead of volatility spikes."
  },
  backwardation: {
    key: "backwardation",
    stage: "local",
    domain: "macro",
    titleId: "Backwardation (Inversi Kurva Volatilitas & Ketatnya Pasokan Spot)",
    titleEn: "Backwardation (Inverted Volatility Curve & Spot Tightness)",
    plainId: "Kondisi kurva berjangka atau volatilitas yang terbalik (menurun ke tenor lebih panjang): harga atau volatilitas jangka pendek melampaui tenor lebih jauh (misalnya VIX9D/VIX ≥ 1.00, VIX/VIX3M ≥ 1.00, atau futures bulan depan lebih mahal dari bulan belakang).",
    plainEn: "An inverted volatility or futures term structure where near-term pricing exceeds longer-dated tenors (for example VIX9D/VIX ≥ 1.00, VIX/VIX3M ≥ 1.00, or front-month futures trading above deferred contracts).",
    formula: "Vol_Backwardation = (VIX9D / VIX ≥ 1.00) ∨ (VIX / VIX3M ≥ 1.00) · Futures_Roll = (F_front − F_next) / F_next > 0",
    foundationId: "Pada indeks volatilitas CBOE, backwardation muncul saat pelaku pasar berebut membeli proteksi opsi jangka pendek di tengah guncangan makro atau peristiwa besar, mendorong volatilitas spot melampaui ekspektasi 3 bulan. Pada komoditas fisik, backwardation mencerminkan convenience yield tinggi akibat ketatnya stok siap serah (Gorton, Hayashi & Rouwenhorst, 2013).",
    foundationEn: "In CBOE volatility indices, backwardation arises when investors bid aggressively for immediate downside option protection during stress or major catalysts, pushing near-term implied volatility above 3-month expectations. In physical commodities, backwardation reflects an elevated convenience yield caused by tight deliverable inventories (Gorton, Hayashi & Rouwenhorst, 2013).",
    references: [
      "Gorton, Hayashi & Rouwenhorst (2013), The Fundamentals of Commodity Futures Returns, Review of Finance 17(1)",
      "Whaley (2009), Understanding the VIX, Journal of Portfolio Management 35(3)"
    ],
    marketImpactId: "Backwardation pada kurva VIX adalah sinyal stres jangka pendek dan risiko gap lebar pada ekuitas serta kripto; pada komoditas energi dan logam, backwardation menandai ketatnya pasokan fisik yang memberi imbal hasil roll positif bagi posisi long.",
    marketImpactEn: "VIX curve backwardation flags acute near-term stress and wider gap risk across equities and crypto; in energy and metals futures, backwardation signals physical scarcity and positive roll yield for long holders."
  }
}
