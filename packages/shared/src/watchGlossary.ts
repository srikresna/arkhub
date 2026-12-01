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

export const WATCH_GLOSSARY: Readonly<Record<string, WatchGlossaryEntry>> = {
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
    titleId: "Pilar A — Monetary Policy & Curve Stance (20%)",
    titleEn: "Pillar A — Monetary Policy & Curve Stance (20%)",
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
    marketImpactEn: "Restrictive (r − r*) gaps and spiking 2Y yields pressure duration equities, gold, and crypto while supporting USD; dovish 2Y repricing unlocks risk-asset tailwinds."
  },
  pillar_b: {
    key: "pillar_b",
    stage: "local",
    domain: "macro",
    titleId: "Pilar B — Real Yield & Term Premium (20%)",
    titleEn: "Pillar B — Real Yield & Term Premium (20%)",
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
    titleId: "Pilar C — Underlying Inflation Persistence (15%)",
    titleEn: "Pillar C — Underlying Inflation Persistence (15%)",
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
    titleId: "Pilar D — Broad Economic Growth & Labor (15%)",
    titleEn: "Pillar D — Broad Economic Growth & Labor (15%)",
    plainId: "Komposit aktivitas ekonomi riil AS yang memadukan 85 indikator bulanan Chicago Fed CFNAI (MA3), indikator resesi real-time Sahm Rule, dan klaim pengangguran mingguan (ICSA & CCSA).",
    plainEn: "Broad US real-economy composite combining the 85-indicator Chicago Fed CFNAI (3M avg), the real-time Sahm Rule recession indicator, and weekly jobless claims (ICSA/CCSA).",
    formula: "0.45·z(CFNAIMA3, 60m) + 0.20·−z(SAHMREALTIME, 60m) + 0.20·−z(ICSA, 260w) + 0.15·−z(CCSA, 260w)",
    foundationId: "Mengandalkan klaim pengangguran saja terlalu sempit dan rentan perubahan struktural pasar kerja. Chicago Fed CFNAI (berbasis Dynamic Factor Model Stock & Watson, 45%) merangkum 85 seri produksi, tenaga kerja, konsumsi/perumahan, dan pesanan/inventori (0 = tren historis; −0.70 = ambang resesi). Sahm Rule (Claudia Sahm, 2019, 20%) mendeteksi awal resesi real-time tanpa menunggu konfirmasi NBER yang telat 6–18 bulan, sementara ICSA/CCSA (35%) memberi pulsa mingguan.",
    foundationEn: "Jobless claims alone miss industrial and consumption turns. Chicago Fed CFNAI-MA3 (Stock & Watson dynamic factor model, 45%) aggregates 85 indicators across production, employment, consumption/housing, and orders/inventories. The Sahm Rule (Sahm, 2019, 20%) catches recession onset in real time ahead of lagged NBER dating, while weekly ICSA/CCSA (35%) provide high-frequency updates.",
    references: [
      "Stock & Watson (1999) / Chicago Fed National Activity Index (CFNAI, 85 indicators)",
      "Claudia Sahm (2019, Brookings Hamilton Project — Sahm Rule)"
    ],
    marketImpactId: "CFNAI positif & Sahm jauh di bawah 0.50 menopang laba korporasi, indeks saham, tembaga (HG1), dan energi (CL1/BZ1); Sahm ≥ 0.50 atau CFNAI < −0.70 adalah alarm kontraksi siklikal.",
    marketImpactEn: "Positive CFNAI and dormant Sahm readings support earnings, equities, copper, and crude oil; Sahm ≥ 0.50 or CFNAI < −0.70 signals cyclical contraction."
  },
  pillar_e: {
    key: "pillar_e",
    stage: "local",
    domain: "macro",
    titleId: "Pilar E — Net Liquidity & Reserve Impulse (15%)",
    titleEn: "Pillar E — Net Liquidity & Reserve Impulse (15%)",
    plainId: "Mengukur aliran likuiditas dolar riil 13-mingguan dari Fed Net Liquidity (WALCL − TGA − ON RRP) bersama perubahan cadangan bank di The Fed (WRESBAL).",
    plainEn: "Tracks 13-week dollar liquidity impulse via Fed Net Liquidity (WALCL − TGA − ON RRP) alongside actual commercial bank reserve balances (WRESBAL).",
    formula: "0.60·z(Δ13w(WALCL − TGA − RRP×1000), 260w) + 0.40·z(Δ13w(WRESBAL), 260w)",
    foundationId: "Neraca bruto The Fed (WALCL) saja menyesatkan karena kenaikan saldo kas pemerintah (TGA) dan fasilitas ON RRP menyedot likuiditas pasar 1-banding-1 meski neraca The Fed diam. Riset Federal Reserve Board oleh Lopez-Salido & Vissing-Jorgensen (2023/2025) membuktikan cadangan bank (WRESBAL) dan fluktuasi TGA menentukan kelangkaan likuiditas serta lonjakan spread pasar uang (seperti Sept 2019). Horizon aliran 13 minggu (1 kuartal) menyaring noise tanggal pajak jangka pendek.",
    foundationEn: "Gross Fed assets (WALCL) miss dollar-for-dollar liquidity drains from Treasury General Account (TGA) rebuilds and ON RRP take-up. Federal Reserve research by Lopez-Salido & Vissing-Jorgensen (2023/2025) demonstrates that bank reserve supply (WRESBAL) and TGA swings govern reserve scarcity and funding-rate spikes. A 13-week (1-quarter) flow horizon smooths tax-date noise.",
    references: [
      "Lopez-Salido & Vissing-Jorgensen (2023/2025, Federal Reserve Board / NBER, SSRN 4371999)",
      "Vissing-Jorgensen (2025, FRBSF — Fluctuations in the Treasury General Account)"
    ],
    marketImpactId: "Impuls positif Net Liquidity & Reserves adalah bahan bakar utama BTCUSD, ETHUSD, dan saham beta tinggi; penyusutan berkelanjutan (QT + TGA rebuild) mempersempit ruang reli risiko.",
    marketImpactEn: "Positive Net Liquidity and Reserve impulses fuel BTC, ETH, and high-beta equities; sustained drains (QT + TGA rebuilds) cap risk-asset upside."
  },
  pillar_f: {
    key: "pillar_f",
    stage: "local",
    domain: "macro",
    titleId: "Pilar F — Credit Distress, FCI & Vol Stress (15%)",
    titleEn: "Pillar F — Credit Distress, FCI & Vol Stress (15%)",
    plainId: "Mengukur tekanan sistemik pasar keuangan lintas siklus 10 tahun menggunakan Chicago Fed ANFCI (105 variabel), NY Fed Corporate Market Distress Index (CMDI), dan struktur tenor volatilitas VIX/VIX3M.",
    plainEn: "Measures cross-cycle systemic financial stress over a 10-year window using Chicago Fed ANFCI (105 variables), NY Fed Corporate Market Distress Index (CMDI), and VIX/VIX3M volatility term structure.",
    formula: "0.45·−z(ANFCI, 520w) + 0.35·−z(NYFED:CMDI, 520w) + 0.20·−z(VIX/VIX3M, 1260d)",
    foundationId: "FRED HY OAS (BAMLH0A0HYM2) terpotong lisensi ke 3 tahun saja (tanpa episode krisis kredit) sehingga gagal mengkalibrasi stres sungguhan. Pilar F v2 menggantinya dengan ANFCI (Brave & Butters, 2011, 45%) yang merangkum 105 indikator finansial dan sudah diortogonalisasi terhadap siklus ekonomi agar tidak double-counting dengan Pilar D; NY Fed CMDI (Boyarchenko et al., rev. 2024, 35%) yang menggabungkan pasar obligasi korporasi primer+sekunder sejak 2005 (mencakup GFC & COVID); serta rasio VIX/VIX3M (20%) untuk mendeteksi backwardation hedging akut. Jendela 10 tahun (520 minggu) memastikan krisis nyata selalu masuk baseline.",
    foundationEn: "FRED HY OAS is license-truncated to 3 years without a credit crisis, distorting stress calibration. Pillar F v2 replaces it with Chicago Fed ANFCI (Brave & Butters, 2011, 45%, 105 financial variables orthogonalized to macro growth to avoid double-counting Pillar D), NY Fed CMDI (Boyarchenko et al., 2024, 35%, primary+secondary bond market functioning since 2005 including GFC & COVID), and VIX/VIX3M term structure (20%) for acute hedging backwardation.",
    references: [
      "Brave & Butters (2011, Chicago Fed Economic Perspectives; 2024 Chicago Fed Insights — ANFCI)",
      "Boyarchenko, Crump, Kovner & Shachar (2021; rev. Sept 2024, NY Fed Staff Report No. 957 — CMDI)"
    ],
    marketImpactId: "Lonjakan ANFCI/CMDI atau VIX/VIX3M > 1.0 (backwardation) adalah alarm RISK-OFF keras: kurangi leverage, hindari catch falling knife pada ekuitas/kripto, dan waspadai gap lebar.",
    marketImpactEn: "Spiking ANFCI/CMDI or VIX/VIX3M > 1.0 (backwardation) is a hard RISK-OFF alarm: cut leverage, avoid catching falling knives, and expect wider gap risk."
  },
  cot_asset_manager: {
    key: "cot_asset_manager",
    stage: "raw",
    domain: "cot",
    titleId: "COT — Asset Manager / Institutional (TFF)",
    titleEn: "COT — Asset Manager / Institutional (TFF)",
    plainId: "Dana pensiun, reksa dana, dan manajer aset jangka panjang pada kontrak futures finansial (FX, indeks, kripto) dari laporan mingguan CFTC Traders in Financial Futures (TFF).",
    plainEn: "Pension funds, mutual funds, and institutional allocators in financial futures (FX, indices, crypto) from the weekly CFTC TFF report.",
    formula: "Net % OI = (Long − Short) / OpenInterest · z_3y = zscore(Net % OI, 156w)",
    foundationId: "CFTC memisahkan pelaku finansial berdasarkan mandat ekonomi. Asset Manager beroperasi dengan mandat alokasi jangka panjang dan rebalancing rendah, sehingga normalisasi terhadap Open Interest (jendela 3 tahun / 156 minggu) menangkap pergeseran tren struktural yang bersih dari pertumbuhan volume pasar.",
    foundationEn: "CFTC segregates financial participants by economic mandate. Asset Managers operate on multi-quarter allocation mandates, so normalizing net exposure by Open Interest over a 156-week (3-year) rolling window isolates durable structural trend shifts.",
    references: ["CFTC Traders in Financial Futures (TFF) Explanatory Notes"],
    marketImpactId: "Perubahan konsisten pada Asset Manager menjadi konfirmasi tren swing jangka menengah yang lebih stabil dibanding noise harian.",
    marketImpactEn: "Sustained Asset Manager positioning shifts confirm medium-term swing trends with lower noise."
  },
  cot_leveraged_funds: {
    key: "cot_leveraged_funds",
    stage: "raw",
    domain: "cot",
    titleId: "COT — Leveraged Funds (Hedge Funds)",
    titleEn: "COT — Leveraged Funds (Hedge Funds)",
    plainId: "Hedge fund, CTA, dan pengelola dana aktif ber-leverage pada kontrak finansial CFTC TFF.",
    plainEn: "Hedge funds, CTAs, and active leveraged speculators in CFTC TFF financial futures.",
    formula: "Crowding Flag: |z_156w(Net % OI)| > 2.0",
    foundationId: "Berbeda dari Asset Manager, Leveraged Funds memakai leverage dan stop-loss ketat. Ketika z-score 3-tahunan melewati ±2σ, kapasitas beli/jual marjinal menipis sehingga risiko pembalikan paksa (crowded unwind / squeeze) meningkat tajam.",
    foundationEn: "Unlike Asset Managers, Leveraged Funds run tighter leverage and stop-loss constraints. When 3-year net % OI exceeds ±2σ, marginal flow capacity thins and forced squeeze risk rises sharply.",
    references: ["CFTC TFF Classification", "Brunnermeier & Pedersen (2009) Funding Liquidity"],
    marketImpactId: "Saat Leveraged Funds terlalu ekstrem (|z| > 2) sementara Asset Manager berlawanan, waspadai pembalikan tajam (short/long squeeze).",
    marketImpactEn: "Extreme Leveraged Fund crowding (|z| > 2) diverging from Asset Managers flags sharp squeeze risk."
  },
  cot_managed_money: {
    key: "cot_managed_money",
    stage: "raw",
    domain: "cot",
    titleId: "COT — Managed Money (Spekulan Komoditas)",
    titleEn: "COT — Managed Money (Commodity Speculators)",
    plainId: "Pengelola dana spekulatif & CTA pada kontrak komoditas CFTC Disaggregated COT (emas, perak, minyak, tembaga).",
    plainEn: "Speculative funds and CTAs in CFTC Disaggregated Commodity COT (gold, silver, crude, copper).",
    formula: "Net % OI = (MM_Long − MM_Short) / OI · Crowded at |z_156w| > 2.0",
    foundationId: "Dalam laporan Disaggregated COT, kategori Managed Money merepresentasikan modal trend-following spekulatif. Z-score terhadap riwayat 3 tahun mengukur apakah spekulan masih memiliki ruang akumulasi atau sudah jenuh (crowded).",
    foundationEn: "In CFTC Disaggregated COT, Managed Money tracks speculative trend-following capital. A 3-year rolling z-score quantifies whether trend flows have room to run or are saturated.",
    references: ["CFTC Disaggregated Commitments of Traders Explanatory Notes", "Kang, Rouwenhorst & Tang (2020, Journal of Finance)"],
    marketImpactId: "Net long ekstrem di Managed Money memperingatkan potensi pullback tajam meski fundamental makro masih bullish.",
    marketImpactEn: "Extreme Managed Money net longs warn of sharp air-pocket pullbacks even inside bull trends."
  },
  cot_producer_commercial: {
    key: "cot_producer_commercial",
    stage: "raw",
    domain: "cot",
    titleId: "COT — Producer / Merchant (Commercial Hedgers)",
    titleEn: "COT — Producer / Merchant (Commercial Hedgers)",
    plainId: "Perusahaan tambang, kilang minyak, dan pelaku fisik komoditas yang melakukan lindung nilai inventori pada laporan CFTC Disaggregated.",
    plainEn: "Miners, refiners, and physical commodity merchants hedging inventory in CFTC Disaggregated reports.",
    formula: "Commercial Net % OI = (Prod_Long − Prod_Short) / OI",
    foundationId: "Sesuai teori hedging pressure Keynes–Hicks dan temuan empiris Kang, Rouwenhorst & Tang (2020, Journal of Finance), pelaku fisik mengunci harga saat valuasi menyimpang jauh dari biaya produksi atau keseimbangan fisik, sehingga posisi ekstrem mereka bersifat contrarian.",
    foundationEn: "Grounded in Keynes–Hicks hedging pressure theory and Kang, Rouwenhorst & Tang (2020, JF), physical producers lock in prices when futures diverge from production economics, creating contrarian value zones.",
    references: ["Kang, Rouwenhorst & Tang (2020, Journal of Finance) — A Tale of Two Premiums"],
    marketImpactId: "Posisi Commercial ekstrem (mendekati rekor net long/short 3 tahun) sering muncul di dekat titik balik jangka menengah.",
    marketImpactEn: "Extreme commercial positioning frequently marks durable medium-term turning zones."
  },
  cot_swap_dealer: {
    key: "cot_swap_dealer",
    stage: "raw",
    domain: "cot",
    titleId: "COT — Swap Dealer / Bank Intermediary",
    titleEn: "COT — Swap Dealer / Bank Intermediary",
    plainId: "Bank investasi & dealer OTC yang menjadi lawan transaksi klien/ETF lalu menyeimbangkan risikonya di bursa futures.",
    plainEn: "Investment banks and OTC dealers hedging client swap and ETF exposure in listed futures.",
    formula: "Swap Dealer Net % OI = (Swap_Long − Swap_Short) / OI",
    foundationId: "Swap Dealer bertindak sebagai perantara buku bank terhadap aliran dana pasif indeks komoditas, struktur derivatif OTC, dan penciptaan unit ETF; perubahan tajam posisi mereka mencerminkan arus institusi di luar buku CTA biasa.",
    foundationEn: "Swap Dealers intermediate OTC client swaps, commodity index funds, and ETF creation hedges; abrupt shifts reveal off-exchange institutional capital entering before CTA trend signals trigger.",
    references: ["CFTC Disaggregated COT Methodology"],
    marketImpactId: "Pergeseran tajam Swap Dealer saat Managed Money masih netral sering mendahului pergerakan tren besar.",
    marketImpactEn: "Sharp Swap Dealer shifts while funds are flat often precede large directional moves."
  },
  futures_flow: {
    key: "futures_flow",
    stage: "local",
    domain: "futures_flow",
    titleId: "CME Futures Flow (ΔHarga × ΔOpen Interest)",
    titleEn: "CME Futures Flow (ΔPrice × ΔOpen Interest)",
    plainId: "Matriks 4 kuadran arus modal harian dari CME Final Volume & Open Interest (VOI) yang menyilangkan perubahan harga settlement dengan perubahan Open Interest.",
    plainEn: "Four-quadrant daily capital-flow matrix from CME Final VOI crossing settlement price change against Open Interest change.",
    formula: "ΔP>0 & ΔOI>0 = New Longs · ΔP>0 & ΔOI<0 = Short Covering · ΔP<0 & ΔOI>0 = New Shorts · ΔP<0 & ΔOI<0 = Long Liq",
    foundationId: "Data Final VOI (bukan Preliminary) dipakai setelah kliring CME mencocokkan posisi bersih lintas kontrak aktif kronologis. Penambahan OI membuktikan masuknya kontrak/modal baru (convictional build), sedangkan penurunan OI membuktikan penutupan posisi lama (de-risking/covering).",
    foundationEn: "CME Final VOI (post-clearing) across chronological active maturities separates fresh capital creation (rising OI) from position liquidation/covering (falling OI).",
    references: ["CME Group Daily Volume & Open Interest (VOI) Clearing Standard"],
    marketImpactId: "Tren paling sehat terjadi saat harga dan Final OI naik bersamaan; reli dengan OI turun (Short Covering) rawan cepat kehabisan tenaga.",
    marketImpactEn: "Trends backed by rising Final OI are durable; rallies on falling OI (short covering) fade faster."
  },
  finra_short: {
    key: "finra_short",
    stage: "local",
    domain: "finra",
    titleId: "FINRA Off-Exchange Short Volume",
    titleEn: "FINRA Off-Exchange Short Volume",
    plainId: "Rasio volume transaksi short harian di luar bursa utama (ATS / dark pool) yang diagregasi lintas seluruh venue FINRA (CNMS, FNSQ, FNYX, FORF), distandardisasi via z-score 20 hari.",
    plainEn: "Daily off-exchange short volume ratio aggregated across all FINRA venues, standardized via 20-day rolling z-score.",
    formula: "ShortRatio = Σ(ShortVol) / Σ(TotalVol) · z_20d = zscore(ShortRatio, 20d)",
    foundationId: "Transaksi market-maker off-exchange secara natural menghasilkan baseline short ratio ~35–45% karena mekanisme pemenuhan likuiditas. Karena itu level absolut tidak bermakna tanpa z-score 20 hari terhadap kebiasaan ticker itu sendiri (SPY/QQQ/DIA).",
    foundationEn: "Market-making mechanics create a structural ~35–45% baseline off-exchange short ratio; standardizing via a 20-day ticker-specific z-score isolates abnormal institutional hedging or distribution.",
    references: ["FINRA Reg SHO Daily Short Sale Volume Files Specification"],
    marketImpactId: "Z-score tinggi beruntun menandakan distribusi atau hedging institusi yang agresif; z-score rendah saat harga naik menandakan akumulasi bersih.",
    marketImpactEn: "Persistent elevated z-scores flag aggressive hedging/distribution; depressed z-scores on strength signal clean accumulation."
  },
  yield_curve: {
    key: "yield_curve",
    stage: "local",
    domain: "macro",
    titleId: "Kurva Yield Treasury AS (Nominal, Breakeven & Riil)",
    titleEn: "US Treasury Yield Curve (Nominal, Breakeven & Real)",
    plainId: "Dekomposisi imbal hasil obligasi pemerintah AS (3M–30Y) mengikuti identitas Fisher: Yield Nominal = Real Yield (TIPS) + Ekspektasi Inflasi (Breakeven).",
    plainEn: "US Treasury yield decomposition (3M–30Y) via the Fisher identity: Nominal Yield = Real Yield (TIPS) + Breakeven Inflation.",
    formula: "Nominal (DGS10) ≈ Real (DFII10) + Breakeven (T10YIE) · Expected Path + ACM Term Premium",
    foundationId: "Identitas Fisher dan dekomposisi Adrian–Crump–Moench (2013) memungkinkan trader membedakan apakah kenaikan yield 10Y dipicu ekspektasi inflasi (Breakeven↑ → positif komoditas/emas) atau lonjakan bunga riil/term premium (DFII10↑ / ACM↑ → menekan emas & saham durasi).",
    foundationEn: "The Fisher identity and Adrian–Crump–Moench (2013) decomposition distinguish inflation-driven yield rises (Breakeven↑, commodity-friendly) from real-rate/term-premium spikes (DFII10↑/ACM↑, headwind for gold and duration).",
    references: [
      "Fisher (1930) Nominal-Real Decomposition",
      "Adrian, Crump & Moench (2013, JFE — NY Fed ACM Term Premia)"
    ],
    marketImpactId: "Kurva terbalik (2Y/3M > 10Y) menandakan rem moneter ketat; un-inversion cepat (bull-steepening) sering mendahului fase transisi resesi dan volatilitas tinggi.",
    marketImpactEn: "Inversion signals restrictive policy; rapid bull-steepening un-inversion frequently precedes recession transitions and higher volatility."
  },
  fedwatch: {
    key: "fedwatch",
    stage: "local",
    domain: "macro",
    titleId: "CME FedWatch — Probabilitas Suku Bunga FOMC",
    titleEn: "CME FedWatch — FOMC Rate Probabilities",
    plainId: "Probabilitas tersirat pasar (dalam %) apakah FOMC akan memangkas (Ease), menahan (Hold), atau menaikkan (Hike) suku bunga acuan pada rapat mendatang.",
    plainEn: "Market-implied probabilities (%) of FOMC cuts (Ease), holds (Hold), or hikes (Hike) at upcoming policy meetings.",
    formula: "Implied EFFR = 100 − Price(30-Day Fed Funds Futures) · Binomial meeting tree",
    foundationId: "Dihitung langsung dari harga kontrak CME 30-Day Fed Funds Futures yang diperdagangkan institusi dengan modal riil, sehingga jauh lebih responsif dan objektif dibanding survei opini ekonom.",
    foundationEn: "Derived directly from CME 30-Day Fed Funds Futures prices backed by institutional balance sheets, updating instantaneously on every macro release.",
    references: ["CME Group FedWatch Tool Methodology"],
    marketImpactId: "Repricing cepat ke arah Ease (pemangkasan) cenderung mendorong emas, kripto, dan indeks growth; repricing ke Hold/Hike menguatkan USD dan menekan durasi.",
    marketImpactEn: "Rapid repricing toward Ease supports gold, crypto, and growth equities; repricing toward Hold/Hike strengthens USD and pressures duration."
  },
  etf_flows: {
    key: "etf_flows",
    stage: "local",
    domain: "etf_flows",
    titleId: "Arus Dana ETF (Spot BTC, ETH, GLD, SLV)",
    titleEn: "ETF Net Flows (Spot BTC, ETH, GLD, SLV)",
    plainId: "Arus kas bersih harian (creation/redemption unit) pada ETF spot institusional seperti IBIT, FBTC, GLD, dan SLV.",
    plainEn: "Daily net institutional creation/redemption cash flows across spot ETFs (IBIT, FBTC, GLD, SLV).",
    formula: "Flow_5d = Σ_{t=0..4} NetFlow_USD(t)",
    foundationId: "Produk ETF spot wajib membeli atau melepas aset fisik/spot secara langsung saat Authorized Participant menerbitkan atau menebus unit. Akumulasi 5-hari menyaring noise harian sekaligus menangkap permintaan struktural dari wealth manager dan dana pensiun.",
    foundationEn: "Spot ETFs require direct physical/spot creation or redemption by Authorized Participants. Rolling 5-day sums filter single-day noise and capture structural wealth-management demand.",
    references: ["Authorized Participant Primary-Market Creation/Redemption Mechanics"],
    marketImpactId: "Arus masuk 5-hari positif konsisten menopang tren naik jangka menengah; arus keluar beruntun memperbesar risiko koreksi dalam.",
    marketImpactEn: "Persistent 5-day inflows anchor medium-term uptrends; consecutive outflows deepen drawdowns."
  },
  crypto_deriv: {
    key: "crypto_deriv",
    stage: "local",
    domain: "crypto_deriv",
    titleId: "Derivatif Kripto (Funding, Basis, OI, Likuidasi, CVD)",
    titleEn: "Crypto Derivatives (Funding, Basis, OI, Liquidations, CVD)",
    plainId: "Telemetry leverage pasar perpetual futures kripto: Funding Rate tahunan, Perp-Spot Basis, Open Interest USD, Likuidasi paksa, dan Cumulative Volume Delta (CVD).",
    plainEn: "Perpetual futures leverage telemetry: annualized Funding Rate, Perp-Spot Basis, Open Interest USD, forced Liquidations, and Cumulative Volume Delta (CVD).",
    formula: "Funding_Ann = Funding_8h × 3 × 365 · Basis = (Perp − Spot) / Spot",
    foundationId: "Kontrak perpetual tidak memiliki tanggal jatuh tempo dan menyeimbangkan harga ke spot lewat pembayaran Funding berkala. Funding > 30% tahunan bersamaan dengan lonjakan OI menandakan ketidakseimbangan leverage tinggi yang rentan terhadap kaskade likuidasi paksa.",
    foundationEn: "Perpetual swaps anchor to spot via periodic funding transfers. Annualized funding above 30% alongside surging OI signals crowded leverage vulnerable to forced liquidation cascades.",
    references: ["Ackerer, Hugonnier & Jermann (2024) — Perpetual Futures Pricing"],
    marketImpactId: "Funding tinggi + lonjakan OI meningkatkan risiko long flush; lonjakan likuidasi long diikuti CVD berbalik positif sering membentuk titik balik lokal.",
    marketImpactEn: "Elevated funding + rising OI raises flush risk; forced long liquidations paired with turning CVD often mark local exhaustion."
  },
  sec_insider: {
    key: "sec_insider",
    stage: "raw",
    domain: "insider",
    titleId: "SEC Form 4 — Transaksi Orang Dalam (Insider)",
    titleEn: "SEC Form 4 — Corporate Insider Transactions",
    plainId: "Pelaporan wajib ke SEC dalam 2 hari kerja setiap kali eksekutif (CEO, CFO, direksi) membeli (kode P) atau menjual (kode S) saham perusahaannya di pasar terbuka.",
    plainEn: "Mandatory SEC filings within 2 business days whenever officers or directors buy (code P) or sell (code S) company shares on the open market.",
    formula: "Open-Market Buy/Sell Ratio (Code P vs Code S, excluding option grants/10b5-1)",
    foundationId: "Literatur keuangan empiris (Lakonishok & Lee, 2001, Review of Financial Studies; Cohen, Malloy & Pomorski, 2012, Journal of Finance) menunjukkan penjualan insider sering dipicu kebutuhan likuiditas/pajak, sedangkan pembelian pasar terbuka (terutama cluster buying lintas eksekutif) membawa sinyal informasi valuasi positif.",
    foundationEn: "Empirical finance literature (Lakonishok & Lee, 2001, RFS; Cohen, Malloy & Pomorski, 2012, JF) shows insider sales are frequently routine/tax-driven, whereas open-market purchases—especially multi-executive cluster buys—carry informative valuation signals.",
    references: [
      "Lakonishok & Lee (2001, Review of Financial Studies)",
      "Cohen, Malloy & Pomorski (2012, Journal of Finance — Decoding Inside Information)"
    ],
    marketImpactId: "Cluster buying lintas eksekutif memperkuat keyakinan fundamental; rasio beli/jual agregat membantu mengukur selera risiko korporasi AS.",
    marketImpactEn: "Multi-executive cluster buying reinforces fundamental conviction; aggregate buy/sell ratios gauge corporate risk appetite."
  },
  lineage_l1: {
    key: "lineage_l1",
    stage: "main",
    domain: "audit",
    titleId: "Level L1 — Sinyal & Skor Jadi",
    titleEn: "Level L1 — Computed Signal & State",
    plainId: "Skor Z akhir dan status diskrit (mis. RESTRICTIVE, FALLING, CALM, ACCELERATING) yang dihitung mesin quant dari komposit komponen di level L2.",
    plainEn: "Final computed composite Z-score and discrete regime state synthesized from L2 inputs.",
    formula: "L1 = Σ(w_i · s_i · clip(z_i, ±3)) / Σw_i",
    foundationId: "Pemisahan arsitektur L1→L4 (Glass-Box Provenance) memastikan setiap skor agregat dapat direkonstruksi ulang 100% dari input komponennya tanpa black-box.",
    foundationEn: "Glass-Box L1→L4 separation guarantees every top-level composite score can be bit-for-bit reconstructed from its underlying inputs.",
    marketImpactId: "Positif berarti mendukung aset risiko (RISK-ON), negatif berarti menjadi beban/peringatan (RISK-OFF).",
    marketImpactEn: "Positive scores support risk assets (RISK-ON); negative scores act as headwinds (RISK-OFF)."
  },
  lineage_l2: {
    key: "lineage_l2",
    stage: "local",
    domain: "audit",
    titleId: "Level L2 — Resep Seri Data, Bobot & Tanda",
    titleEn: "Level L2 — Component Recipe, Weights & Signs",
    plainId: "Daftar seri data resmi pembentuk sinyal L1 lengkap dengan perannya (z = masuk rumus, state = penentu label, display = konteks), bobot, tanda (+1 / −1), dan jendela observasi.",
    plainEn: "Official series feeding L1 with role (z, state, display), exact weight, directional sign (+1 / −1), and rolling lookback window.",
    formula: "Contribution_i = (w_i / denominator_w) · sign_i · z_i",
    foundationId: "Pencatatan eksplisit role, weight, sign, dan denominator_w mencegah kesalahan interpretasi (mis. seri display tidak ikut dihitung) serta menjaga integritas saat terjadi fallback data.",
    foundationEn: "Explicitly recording role, weight, sign, and denominator_w prevents silent weighting drift and keeps attribution exact during data fallbacks.",
    marketImpactId: "Memungkinkan kamu melihat secara persis indikator mana yang menjadi penggerak utama perubahan skor pilar hari ini.",
    marketImpactEn: "Shows which exact macro series drove today's pillar score shift."
  },
  lineage_l3: {
    key: "lineage_l3",
    stage: "raw",
    domain: "audit",
    titleId: "Level L3 — Angka Observasi Mentah & Vintage",
    titleEn: "Level L3 — Raw Official Observations & Vintage",
    plainId: "Nilai observasi mentah langsung dari bank sentral/lembaga resmi (FRED, NY Fed, Chicago Fed, Treasury, BLS) lengkap dengan timestamp rilis dan vintage.",
    plainEn: "Exact raw numeric observations from official agencies (FRED, NY Fed, Chicago Fed, Treasury, BLS) with release timestamp and revision vintage.",
    formula: "As-Of Point-in-Time Filter: release_ts ≤ as_of_date",
    foundationId: "Data ekonomi AS sering direvisi berbulan-bulan kemudian. Penyimpanan vintage first-print mencegah look-ahead bias pada backtest historis (audit I-051) sehingga pengujian strategi mencerminkan informasi yang benar-benar tersedia saat hari trading.",
    foundationEn: "US macro releases undergo revisions months later. Storing first-print vintages prevents look-ahead bias in historical backtests (audit I-051) so tests mirror real-time trading knowledge.",
    references: ["Croushore & Stark (2001, Journal of Econometrics — Real-Time Data Set for Macroeconomists)"],
    marketImpactId: "Memastikan perubahan skor disebabkan rilis data baru yang riil, bukan revisi retroaktif tersembunyi.",
    marketImpactEn: "Verifies whether score shifts stem from fresh data surprises or retroactive revisions."
  },
  lineage_l4: {
    key: "lineage_l4",
    stage: "raw",
    domain: "audit",
    titleId: "Level L4 — Jejak Audit Pengambilan Data (Fetch Log)",
    titleEn: "Level L4 — Direct Provider Fetch Audit Log",
    plainId: "Bukti operasional kapan terakhir server mengambil data dari provider resmi, jumlah baris yang masuk, latensi (ms), dan status HTTP.",
    plainEn: "Operational audit trail recording exact server fetch timestamp, rows ingested, latency (ms), and HTTP status.",
    formula: "Freshness Check: now_utc − last_ok_fetch_ts ≤ cadence_sla",
    foundationId: "Di sistem quant produksi, data basi (silent staleness) lebih berbahaya daripada data kosong karena menghasilkan skor yang tampak valid padahal ketinggalan zaman. L4 mengunci validitas operasional pipeline sebelum angka dipakai mengambil risiko.",
    foundationEn: "In production quant systems, silent staleness is more dangerous than missing data because stale figures appear valid. L4 verifies pipeline operational health before capital decisions.",
    marketImpactId: "Jika L4 menunjukkan error atau keterlambatan, verifikasi ulang pilar terkait sebelum mengeksekusi posisi.",
    marketImpactEn: "If L4 flags errors or staleness, verify the parent pillar before sizing risk."
  }
}

export function getWatchGlossaryList(): readonly WatchGlossaryEntry[] {
  return Object.values(WATCH_GLOSSARY)
}
