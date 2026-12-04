import type { WatchGlossaryEntry } from "../../../../packages/shared/src/watchGlossary.ts"

export const GLOSSARY_I095_LINKS: Readonly<
  Record<string, { slug: string; labelEn: string; labelId: string; watchPage: string }>
> = {
  vvix_cor_vol: {
    slug: "/quant/cross-asset-systemic/",
    labelEn: "Cross-Asset Correlation & Systemic Risk",
    labelId: "Korelasi Lintas Aset & Risiko Sistemik",
    watchPage: "risk_vol",
  },
  ofr_stfm_fsi: {
    slug: "/models/daily-pulse-shapley/",
    labelEn: "Layers 1B & 2B: Daily Pulse & Shapley R²",
    labelId: "Lapis 1B & 2B: Daily Pulse & Shapley R²",
    watchPage: "liq_plumbing",
  },
  primary_dealer_capacity: {
    slug: "/models/daily-pulse-shapley/",
    labelEn: "Layers 1B & 2B: Daily Pulse & Shapley R²",
    labelId: "Lapis 1B & 2B: Daily Pulse & Shapley R²",
    watchPage: "liq_fiscal",
  },
  fiscal_mts_allotments: {
    slug: "/models/master-compass/",
    labelEn: "Master Compass v2 & Dalio Quadrant",
    labelId: "Kompas Utama v2 & Kuadran Dalio",
    watchPage: "liq_fiscal",
  },
  mof_jp_weekly_flows: {
    slug: "/quant/diagnostics-2025/",
    labelEn: "Structural Diagnostics (BSADF & BIS-105)",
    labelId: "Diagnostik Struktural (BSADF & BIS-105)",
    watchPage: "liq_global",
  },
  tic_capital_flows: {
    slug: "/quant/diagnostics-2025/",
    labelEn: "Structural Diagnostics (BSADF & BIS-105)",
    labelId: "Diagnostik Struktural (BSADF & BIS-105)",
    watchPage: "liq_global",
  },
  imf_cofer_irfcl: {
    slug: "/quant/seasonality-gli-divergence/",
    labelEn: "Seasonality, GLI Cycle & Divergence",
    labelId: "Musiman, Siklus GLI & Divergensi",
    watchPage: "liq_global",
  },
  deribit_dvol_skew: {
    slug: "/models/impact-matrix/",
    labelEn: "14-Asset IMPACT Matrix & Calibration",
    labelId: "Matriks 14 Aset IMPACT & Kalibrasi",
    watchPage: "flow_crypto",
  },
  cme_rnsk_basis_momentum: {
    slug: "/models/impact-matrix/",
    labelEn: "14-Asset IMPACT Matrix & Calibration",
    labelId: "Matriks 14 Aset IMPACT & Kalibrasi",
    watchPage: "flow_cme",
  },
  comex_registered_eligible: {
    slug: "/models/impact-matrix/",
    labelEn: "14-Asset IMPACT Matrix & Calibration",
    labelId: "Matriks 14 Aset IMPACT & Kalibrasi",
    watchPage: "flow_etf",
  },
}

export const GLOSSARY_I095: Readonly<Record<string, WatchGlossaryEntry>> = {
  vvix_cor_vol: {
    key: "vvix_cor_vol",
    stage: "local",
    domain: "macro",
    titleId: "CBOE VVIX Vol-of-Vol & Korelasi Tersirat (COR1M / COR3M)",
    titleEn: "CBOE VVIX Vol-of-Vol & Implied Correlation (COR1M / COR3M)",
    plainId:
      "Diagnostik permukaan volatilitas ekuitas institusional yang menggabungkan indeks CBOE VVIX (volatilitas tersirat 30 hari pada opsi VIX untuk mengukur permintaan konveksitas proteksi risiko ekor) dengan indeks Korelasi Tersirat CBOE 1 bulan dan 3 bulan (COR1M, COR3M) yang mengekstrak korelasi berpasangan rata-rata antar konstituen S&P 500 bersama RVX dan VIX1D.",
    plainEn:
      "Institutional equity volatility-surface diagnostics combining the CBOE VVIX index (30-day implied volatility of VIX options measuring tail-hedge convexity demand) with CBOE 1-month and 3-month Implied Correlation indices (COR1M, COR3M) extracting option-implied pairwise correlation across S&P 500 constituents alongside RVX and VIX1D.",
    formula:
      "VVIX / VIX · COR_{1M} = (σ_{SPX}^2 − Σ w_{i}^2 σ_{i}^2) / (Σ_{i≠j} w_{i} w_{j} σ_{i} σ_{j}) · ΔCOR = COR_{1M} − COR_{3M}",
    foundationId:
      "Harga opsi VIX (VVIX) menangkap premi risiko atas perubahan volatilitas itu sendiri (Park, 2015), sehingga lonjakan VVIX sebelum spot VIX mencerminkan akumulasi lindung nilai ekor oleh institusi. Sementara itu, perbandingan volatilitas indeks S&P 500 terhadap rata-rata tertimbang volatilitas saham konstituennya (Driessen, Maenhout & Vilkov, 2009) memisahkan rezim dispersi selektif dari rezim risiko makro sistemik ketika COR1M menembus di atas COR3M.",
    foundationEn:
      "VIX option pricing (VVIX) captures the risk premium on volatility-of-volatility (Park, 2015), causing VVIX spikes ahead of spot VIX to flag institutional tail-hedge accumulation. Comparing S&P 500 index variance against constituent weighted variances (Driessen, Maenhout & Vilkov, 2009) separates idiosyncratic dispersion regimes from systemic macro selloffs when COR1M inverts above COR3M.",
    references: [
      "CBOE Global Markets (2023), VVIX & S&P 500 Implied Correlation Index Methodologies",
      "Driessen, Maenhout & Vilkov (2009), The Price of Correlation Risk: Evidence from Equity Options, Journal of Finance 64(3)",
      "Park (2015), Volatility-of-Volatility Risk, Review of Financial Studies 28(11)",
    ],
    marketImpactId:
      "VVIX di atas 110 bersamaan dengan kenaikan COR1M dan inversi COR1M > COR3M menandakan de-risking makro sistemik lintas ekuitas dan kredit ketika manfaat diversifikasi saham menyusut; sebaliknya, COR1M rendah dengan VVIX terkendali menopang rotasi siklikal selektif.",
    marketImpactEn:
      "VVIX above 110 alongside rising COR1M and COR1M > COR3M inversion signals systemic macro de-risking across equities and credit where single-stock diversification compresses; depressed COR1M with contained VVIX favors selective cyclical rotation.",
  },
  ofr_stfm_fsi: {
    key: "ofr_stfm_fsi",
    stage: "main",
    domain: "macro",
    titleId: "OFR Short-Term Funding Monitor (Trio Repo, MMF & FSI)",
    titleEn: "OFR Short-Term Funding Monitor (Repo Trio, MMF & FSI)",
    plainId:
      "Rangkaian pemantauan pendanaan grosir dan stres sistemik dari Office of Financial Research (OFR) Departemen Keuangan AS yang mencakup tiga segmen repo tersentralisasi AS (Cleared Bilateral DVP, General Collateral Finance GCF, dan Tri-Party), alokasi aset Money Market Fund (MMF) AS beserta repo tersponsor FICC, dan indeks harian OFR Financial Stress Index (FSI) lintas kredit, valuasi ekuitas, aset aman, pendanaan, serta volatilitas.",
    plainEn:
      "US Treasury Office of Financial Research (OFR) wholesale funding and systemic stress suite spanning the three cleared US repo segments (Cleared Bilateral DVP, General Collateral Finance GCF, and Tri-Party rates and volumes), US Money Market Fund (MMF) asset allocations and FICC sponsored repo usage, and the daily OFR Financial Stress Index (FSI) decomposed across credit, equity valuation, safe assets, funding, and volatility.",
    formula:
      "Spread_{GCF−Tri} = r_{GCF} − r_{TriParty} · Spread_{DVP−SOFR} = r_{DVP} − SOFR · FSI_{Total} = Σ_{k=1}^{5} FSI_{k}",
    foundationId:
      "Spread GCF minus Tri-Party mengukur premi intermediasi neraca antar-dealer ketika kapasitas kolateral mengetat (Copeland, Duffie & Yang, 2021). Pelacakan alokasi MMF ke repo tersponsor FICC mengukur elastisitas penyerapan pasokan Treasury non-bank saat penyangga ON RRP menyusut, sedangkan OFR FSI (Monin, 2019) menstandarkan 33 variabel pasar keuangan harian ke skala berpusat nol lintas AS, negara maju, dan pasar berkembang.",
    foundationEn:
      "The GCF minus Tri-Party spread measures interdealer balance-sheet intermediation premia under collateral congestion (Copeland, Duffie & Yang, 2021). Tracking MMF allocations to FICC sponsored repo quantifies non-bank Treasury absorption elasticity as ON RRP buffers shrink, while the OFR FSI (Monin, 2019) aggregates 33 daily financial variables into a zero-centered composite across US, other advanced, and emerging markets.",
    references: [
      "Office of Financial Research (OFR), Short-Term Funding Monitor & US Money Market Fund Monitor",
      "Monin (2019), The OFR Financial Stress Index, Risks 7(1)",
      "Copeland, Duffie & Yang (2021), Reserves Were Not So Ample After All, NBER Working Paper 29090",
    ],
    marketImpactId:
      "Pelebaran spread GCF − Tri-Party atau DVP − SOFR bersamaan dengan FSI positif (> 0) dan penipisan penyangga likuiditas MMF kerap mendahului deleveraging kolateral paksa pada US Treasury, ekuitas, dan kripto.",
    marketImpactEn:
      "Widening GCF − Tri-Party or DVP − SOFR spreads alongside positive FSI (> 0) and shrinking MMF liquidity buffers precede forced collateral deleveraging across Treasuries, equities, and high-beta crypto assets.",
  },
  primary_dealer_capacity: {
    key: "primary_dealer_capacity",
    stage: "local",
    domain: "macro",
    titleId: "Kapasitas Neraca UST Primary Dealer NY Fed & Settlement Fails",
    titleEn: "NY Fed Primary Dealer UST Capacity & Settlement Fails",
    plainId:
      "Telemetri mingguan FR 2004 Federal Reserve Bank of New York yang melacak posisi bersih outright US Treasury Primary Dealer (kupon, T-bill, dan TIPS), volume pembiayaan Treasury bruto, serta kegagalan penyelesaian pengiriman Treasury (settlement fails) untuk mendiagnosis kemacetan intermediasi broker-dealer di bawah batasan neraca Supplementary Leverage Ratio (SLR).",
    plainEn:
      "Weekly Federal Reserve Bank of New York FR 2004 telemetry tracking Primary Dealer net outright US Treasury positions (coupons, bills, and TIPS), gross Treasury financing volumes, and Treasury delivery settlement fails to diagnose broker-dealer intermediation bottlenecks under Supplementary Leverage Ratio (SLR) balance-sheet constraints.",
    formula:
      "z_{Dealer} = (NetUST_{t} − μ_{156w}) / σ_{156w} · FailsRatio = Fails_{UST} / (Financing_{UST} + ε)",
    foundationId:
      "Di bawah ketentuan rasio modal dan leverage pasca-2008 (Duffie, 2020; He, Nagel & Song, 2022), primary dealer menampung lonjakan penerbitan Treasury di atas neraca yang terbatas sebelum mendistribusikan durasi ke investor akhir. Inventori kupon bersih yang tinggi disertai lonjakan settlement fails menandakan kelangkaan kolateral khusus atau kejenuhan ruang neraca yang mengganggu likuiditas pasar Treasury.",
    foundationEn:
      "Under post-2008 leverage constraints (Duffie, 2020; He, Nagel & Song, 2022), primary dealers warehouse Treasury issuance surges on constrained balance sheets before distributing duration to end-investors. Elevated net coupon inventories paired with rising settlement fails signal collateral scarcity or balance-sheet congestion impairing Treasury market depth.",
    references: [
      "Federal Reserve Bank of New York, FR 2004 Primary Dealer Statistics",
      "Duffie (2020), Still the World's Safe Haven? Redesigning the US Treasury Market After the COVID-19 Crisis, Brookings Hutchins Center",
      "He, Nagel & Song (2022), Treasury Inconvenience Yields During the COVID-19 Crisis, Journal of Financial Economics 143(1)",
    ],
    marketImpactId:
      "Kejenuhan inventori dealer (z > +1,5σ) bersamaan dengan lonjakan settlement fails memperbesar risiko tail pada lelang Treasury, melebarkan spread swap, menaikkan volatilitas obligasi MOVE, dan memperketat kondisi keuangan lintas aset risiko.",
    marketImpactEn:
      "Simultaneous dealer inventory saturation (z > +1.5σ) and surging Treasury settlement fails increase auction tail risk, widen swap spreads, lift MOVE bond volatility, and tighten financial conditions across risk assets.",
  },
  fiscal_mts_allotments: {
    key: "fiscal_mts_allotments",
    stage: "local",
    domain: "macro",
    titleId: "Monthly Treasury Statement (MTS) & Alokasi Investor Lelang Treasury",
    titleEn: "Monthly Treasury Statement (MTS) & Auction Investor Allotments",
    plainId:
      "Pemantauan denyut fiskal US Treasury FiscalData yang menggabungkan penerimaan federal, belanja, defisit anggaran kumulatif, dan beban bunga bersih dari Monthly Treasury Statement (MTS) dengan Alokasi Kelas Investor Lelang Treasury yang memisahkan serapan Asing & Internasional (Indirect), Dana Investasi Domestik (Direct), dan Primary Dealer pada lelang acuan 10Y dan 30Y.",
    plainEn:
      "US Treasury FiscalData fiscal-pulse monitoring combining Monthly Treasury Statement (MTS) federal receipts, outlays, cumulative budget deficit, and net interest expense with Treasury Auction Investor Class Allotments separating Foreign & International (Indirect), Domestic Investment Funds (Direct), and Primary Dealer absorption across 10Y and 30Y benchmark auctions.",
    formula:
      "Deficit_{12M} = Σ_{m=t−11}^{t} (Receipts_{m} − Outlays_{m}) · Share_{Indirect} + Share_{Direct} + Share_{Dealer} = 100%",
    foundationId:
      "Defisit fiskal menentukan laju struktural pasokan bersih surat utang pemerintah AS, sementara alokasi kelas investor lelang menunjukkan daya serap permintaan marjinal investor akhir pada tingkat imbal hasil berlaku (Fleming, 2007). Kenaikan porsi serapan Primary Dealer yang dibarengi penurunan partisipasi Indirect mengindikasikan kejenuhan permintaan sehingga pasar menuntut term premium lebih tinggi.",
    foundationEn:
      "Federal budget deficits govern the structural pace of net marketable Treasury supply, while auction investor allotments reveal marginal end-user demand absorption at prevailing yields (Fleming, 2007). Rising Primary Dealer takedown shares alongside declining Indirect participation signal demand fatigue requiring higher term premia to clear duration supply.",
    references: [
      "US Department of the Treasury FiscalData, Monthly Treasury Statement (MTS) & Auction Investor Class Allotments",
      "Fleming (2007), Who Buys Treasury Securities at Auction?, Federal Reserve Bank of New York Current Issues 13(1)",
    ],
    marketImpactId:
      "Pelebaran defisit fiskal 12 bulan yang disertai lemahnya alokasi Indirect dan tingginya porsi Dealer mendorong penajaman kurva yield 2s10s/10s30s melalui kenaikan term premium ACM, menekan ekuitas berdurasi panjang dan menopang permintaan emas sebagai lindung nilai fiskal.",
    marketImpactEn:
      "Expanding 12-month fiscal deficits paired with weak Indirect allotments and elevated Dealer takedown steepen the 2s10s/10s30s yield curve via higher ACM term premia, creating headwinds for long-duration equities and supporting fiscal-hedging demand for gold.",
  },
  mof_jp_weekly_flows: {
    key: "mof_jp_weekly_flows",
    stage: "local",
    domain: "macro",
    titleId: "Arus Lintas Batas Mingguan MoF Jepang & Basis Moneter BoJ",
    titleEn: "Japan MoF Weekly Cross-Border Flows & BoJ Monetary Base",
    plainId:
      "Indikator neraca modal dan kebijakan moneter Jepang berfrekuensi tinggi dari laporan Weekly International Transactions in Securities Kementerian Keuangan Jepang (MoF) yang mencatat pembelian bersih atau repatriasi obligasi dan ekuitas luar negeri oleh institusi Jepang, dipadukan dengan suku bunga call overnight tanpa agunan serta pertumbuhan tahunan Basis Moneter Bank of Japan (BoJ).",
    plainEn:
      "High-frequency Japanese capital-account and monetary-policy indicators from the Ministry of Finance (MoF) Weekly International Transactions in Securities report (net Japanese institutional purchases or repatriation of foreign bonds and equities) paired with Bank of Japan (BoJ) uncollateralized overnight call rates and Monetary Base year-over-year growth.",
    formula:
      "NetOutflow_{4w} = Σ_{w=t−3}^{t} (Bonds_{Out,w} + Equities_{Out,w}) · ΔMB_{YoY} = (MB_{t} / MB_{t−12}) − 1",
    foundationId:
      "Perusahaan asuransi jiwa, dana pensiun, dan bank perwalian Jepang merupakan basis investor kreditor bersih global terbesar di pasar US Treasury dan obligasi pemerintah Eropa. Ketika imbal hasil obligasi asing setelah biaya lindung nilai FX menjadi kurang menarik dibanding JGB domestik akibat normalisasi kebijakan BoJ atau pelebaran biaya hedging cross-currency, penjualan bersih obligasi asing mingguan MoF menandai repatriasi modal struktural.",
    foundationEn:
      "Japanese life insurers, pension funds, and trust banks form the largest global net creditor investor base in US Treasuries and European sovereign debt. When FX-hedged foreign bond yields lose attractiveness relative to domestic JGB yields due to BoJ policy normalization or higher cross-currency hedging costs, sustained MoF weekly foreign bond sales signal structural capital repatriation.",
    references: [
      "Ministry of Finance Japan (MoF), Weekly Reports on International Transactions in Securities",
      "Bank of Japan (BoJ), Monetary Base & Uncollateralized Overnight Call Rate Statistics",
      "Bank for International Settlements (BIS) Quarterly Review (2024), Yen Carry Trades and Cross-Border Institutional Rebalancing",
    ],
    marketImpactId:
      "Likuidasi bersih obligasi asing multi-pekan oleh institusi Jepang bersama perlambatan pertumbuhan Basis Moneter BoJ memberi tekanan naik pada yield US Treasury tenor panjang dan memperkuat JPY, sehingga menciptakan headwind bagi posisi carry trade berdaya ungkit dan aset risiko global.",
    marketImpactEn:
      "Multi-week net foreign bond liquidation by Japanese institutions alongside decelerating BoJ Monetary Base growth exerts upward pressure on long-end US Treasury yields and strengthens JPY, creating headwinds for leveraged carry trades and global risk assets.",
  },
  tic_capital_flows: {
    key: "tic_capital_flows",
    stage: "local",
    domain: "macro",
    titleId: "Arus Modal Asing Resmi vs Swasta US Treasury TIC",
    titleEn: "US Treasury TIC Foreign Official vs Private Capital Flows",
    plainId:
      "Dataset bulanan US Treasury International Capital (TIC) yang melacak total kepemilikan asing atas surat utang US Treasury (termasuk pemegang utama seperti Jepang dan Tiongkok) serta memisahkan pembelian bersih sekuritas AS lintas batas antara Institusi Resmi Asing (bank sentral dan dana kekayaan negara) melawan Investor Swasta Asing (manajer aset, bank, dan hedge fund).",
    plainEn:
      "Monthly US Treasury International Capital (TIC) dataset tracking total foreign holdings of US Treasury securities (including major holders such as Japan and China) and decomposing net cross-border US securities purchases into Foreign Official Institutions (central banks and sovereign wealth funds) versus Foreign Private Investors (asset managers, banks, and hedge funds).",
    formula:
      "NetUST_{Foreign} = NetUST_{Official} + NetUST_{Private} · Ratio_{Priv/Off} = NetUST_{Private,12M} / |NetUST_{Official,12M}|",
    foundationId:
      "Pemisahan arus pengelolaan cadangan devisa resmi dari modal swasta yang sensitif terhadap harga sangat penting untuk mengevaluasi pembiayaan defisit eksternal AS (Warnock & Warnock, 2009; Bertaut & Judson, 2022). Penjualan resmi untuk intervensi valuta asing atau diversifikasi cadangan dapat dikompensasi arus masuk swasta pada masa tenang, namun arus keluar resmi dan swasta yang terjadi serentak mengekspos Dolar AS dan kurva Treasury jangka panjang pada repricing tajam.",
    foundationEn:
      "Distinguishing official reserve-management flows from price-sensitive private capital is essential for evaluating US external deficit financing (Warnock & Warnock, 2009; Bertaut & Judson, 2022). Official selling for FX intervention or reserve diversification can be absorbed by private carry inflows during calm periods, whereas simultaneous official and private outflows expose the US dollar and long-end Treasury curve to abrupt repricing.",
    references: [
      "US Department of the Treasury, Treasury International Capital (TIC) System & Major Foreign Holders",
      "Bertaut & Judson (2022), Estimating US Cross-Border Securities Flows: Ten Years of the TIC SLT, Federal Reserve FEDS Notes",
      "Warnock & Warnock (2009), International Capital Flows and US Interest Rates, Journal of International Money and Finance 28(6)",
    ],
    marketImpactId:
      "Pengurangan berkelanjutan kepemilikan Treasury oleh institusi resmi asing yang dibarengi perlambatan arus masuk swasta melebarkan term premium AS, melemahkan topangan struktural DXY, dan memperkuat rotasi cadangan kedaulatan ke emas.",
    marketImpactEn:
      "Sustained foreign official Treasury redemptions alongside slowing private foreign inflows widen US term premia, weaken structural DXY support, and reinforce sovereign reserve rotation into gold.",
  },
  imf_cofer_irfcl: {
    key: "imf_cofer_irfcl",
    stage: "local",
    domain: "macro",
    titleId: "Porsi Cadangan Devisa IMF COFER & Emas Bank Sentral IRFCL",
    titleEn: "IMF COFER FX Reserve Shares & IRFCL Central Bank Gold",
    plainId:
      "Dataset alokasi cadangan devisa kedaulatan International Monetary Fund (IMF) yang menggabungkan laporan kuartalan Currency Composition of Official Foreign Exchange Reserves (COFER, melacak porsi cadangan teralokasi USD, EUR, JPY, GBP, dan CNY) dengan data bulanan International Reserves and Foreign Currency Liquidity (IRFCL) atas kepemilikan emas fisik bank sentral dalam metrik ton di berbagai negara pembeli utama.",
    plainEn:
      "International Monetary Fund (IMF) sovereign reserve-allocation datasets combining quarterly Currency Composition of Official Foreign Exchange Reserves (COFER, tracking allocated USD, EUR, JPY, GBP, and CNY reserve shares) with monthly International Reserves and Foreign Currency Liquidity (IRFCL) physical central bank gold holdings in metric tonnes across major sovereign buyers.",
    formula:
      "Share_{USD} = Reserves_{USD} / Reserves_{Allocated} · ΔGold_{12M} = Σ_{c} (Gold_{c,t} − Gold_{c,t−12})",
    foundationId:
      "Diversifikasi cadangan bank sentral berlangsung pada horizon struktural multi-tahun yang dipengaruhi risiko sanksi, lindung nilai neraca pembayaran, dan optimalisasi portofolio kedaulatan (Arslanalp, Eichengreen & Simpson-Bell, 2022). Pelacakan porsi mata uang COFER bersama tonase emas fisik IRFCL lintas Tiongkok, India, Polandia, dan bank sentral pasar berkembang lainnya mengukur akumulasi cadangan non-USD secara langsung dari laporan statistik resmi.",
    foundationEn:
      "Central bank reserve diversification unfolds over multi-year structural horizons shaped by sanctions risk, balance-of-payments hedging, and sovereign portfolio optimization (Arslanalp, Eichengreen & Simpson-Bell, 2022). Monitoring COFER currency shares alongside IRFCL physical gold tonnage across China, India, Poland, and emerging-market central banks quantifies secular non-USD reserve accumulation directly from official statistical filings.",
    references: [
      "International Monetary Fund (IMF), Currency Composition of Official Foreign Exchange Reserves (COFER)",
      "International Monetary Fund (IMF), International Reserves and Foreign Currency Liquidity (IRFCL) SDMX 3.0",
      "Arslanalp, Eichengreen & Simpson-Bell (2022), The Stealth Erosion of Dollar Dominance and the Rise of Nontraditional Reserve Currencies, IMF Working Paper 22/58",
    ],
    marketImpactId:
      "Penurunan bertahap porsi USD pada COFER bersamaan dengan akumulasi emas kedaulatan IRFCL lintas kuartal membentuk permintaan fisik struktural bagi XAUUSD yang mampu melepaskan harga emas dari korelasi tradisional terhadap yield riil AS.",
    marketImpactEn:
      "Gradual erosion of COFER USD reserve share paired with persistent multi-quarter IRFCL sovereign gold accumulation establishes a structural physical bid under XAUUSD that can decouple gold from traditional US real-yield correlations.",
  },
  deribit_dvol_skew: {
    key: "deribit_dvol_skew",
    stage: "local",
    domain: "crypto_deriv",
    titleId: "Deribit DVOL, Skew 25-Delta & Premi Risiko Varians Kripto",
    titleEn: "Deribit DVOL, 25-Delta Skew & Crypto Variance Risk Premium",
    plainId:
      "Diagnostik permukaan opsi kripto institusional dari Deribit Public v2 untuk BTC dan ETH: indeks volatilitas tersirat 30 hari ke depan (DVOL), skew risk-reversal 25-delta pada tenor 7H, 30H, dan 90H, struktur tenor volatilitas (90H − 7H), titik max pain open interest opsi, serta Variance Risk Premium (VRP) yang membandingkan volatilitas tersirat terhadap volatilitas realisasi spot.",
    plainEn:
      "Institutional crypto options-surface diagnostics sourced from Deribit Public v2 for BTC and ETH: the 30-day forward-looking implied volatility index (DVOL), 25-delta risk-reversal skew across 7D, 30D, and 90D maturities, volatility term structure (90D − 7D), options open-interest max pain, and the Variance Risk Premium (VRP) comparing implied volatility against realized spot volatility.",
    formula:
      "RR_{25Δ}(T) = IV_{25C}(T) − IV_{25P}(T) · VRP = DVOL^2 − RV_{30d}^2 · TermSlope = IV_{90d} − IV_{7d}",
    foundationId:
      "Karena Deribit mengonsentrasikan mayoritas likuiditas opsi kripto institusional global, risk-reversal 25-delta mencerminkan permintaan konveksitas arah secara presisi: skew negatif dalam mematok premi proteksi penurunan (put lebih mahal dari call), sedangkan skew positif ekstrem menandakan pengejaran gamma call (Alexander & Imeraj, 2023). Perbandingan DVOL terhadap varians realisasi (VRP) mengukur kompensasi risiko penjual opsi dan membedakan kepanikan hedging dari rezim carry tenang.",
    foundationEn:
      "Because Deribit concentrates the majority of global institutional crypto options liquidity, its 25-delta risk reversal cleanly reflects directional convexity demand: deeply negative skew prices crash protection (puts bid over calls), whereas extreme positive skew signals upside call-gamma chasing (Alexander & Imeraj, 2023). Comparing DVOL to realized variance (VRP) quantifies option-seller risk compensation and separates hedging panics from calm carry regimes.",
    references: [
      "Deribit Volatility Index (DVOL) & Public Options Surface Methodology",
      "Alexander & Imeraj (2023), The Bitcoin VIX and Its Variance Risk Premium, Journal of Alternative Investments 26(1)",
      "Carr & Wu (2009), Variance Risk Premia, Review of Financial Studies 22(3)",
    ],
    marketImpactId:
      "Skew 25-delta 7H/30H yang sangat negatif bersamaan dengan inversi struktur tenor volatilitas (7H > 90H) menandai stres lindung nilai akut dan risiko likuidasi tinggi; skew call positif ekstrem dengan VRP terkompresi memperingatkan kepadatan spekulasi yang rentan terhadap pembalikan.",
    marketImpactEn:
      "Steeply negative 7D/30D 25-delta skew paired with inverted volatility term structure (7D > 90D) marks acute downside hedging stress and elevated liquidation risk; extreme positive call skew with compressed VRP signals overcrowded speculative call buying vulnerable to mean reversion.",
  },
  cme_rnsk_basis_momentum: {
    key: "cme_rnsk_basis_momentum",
    stage: "local",
    domain: "futures_flow",
    titleId: "Risk-Neutral Skewness Opsi Komoditas (RNSK) & Basis-Momentum",
    titleEn: "Commodity Options Risk-Neutral Skewness (RNSK) & Basis-Momentum",
    plainId:
      "Sinyal derivatif komoditas lintas-seksi dan deret waktu yang menggabungkan Risk-Neutral Skewness bebas-model (RNSK) yang diekstrak dari kurva opsi out-of-the-money CME (Bakshi, Kapadia & Madan, 2003) dengan Futures Basis-Momentum (Boons & Prado, 2019) yang mengukur selisih momentum historis antara kontrak berjangka bulan terdekat dan bulan berikutnya pada emas, perak, tembaga, dan platinum.",
    plainEn:
      "Cross-sectional and time-series commodity derivatives signals combining model-free Risk-Neutral Skewness (RNSK) extracted from out-of-the-money CME options curves (Bakshi, Kapadia & Madan, 2003) with Futures Basis-Momentum (Boons & Prado, 2019), measuring the difference in trailing momentum between front-month and second-nearby futures contracts across gold, silver, copper, and platinum.",
    formula:
      "RNSK = (e^{rT} W − 3 μ e^{rT} V + 2 μ^3) / (e^{rT} V − μ^2)^{3/2} · BM_{t} = Π_{s=t−11}^{t} (1 + R_{1,s}) − Π_{s=t−11}^{t} (1 + R_{2,s})",
    foundationId:
      "Bakshi, Kapadia & Madan (2003) serta Fernandez-Perez et al. (2018) membuktikan bahwa distribusi komoditas dengan skewness risk-neutral negatif menuntut imbal hasil ekspektasi positif akibat preferensi skewness investor dan permintaan lindung nilai asimetris. Boons & Prado (2019) menunjukkan bahwa Basis-Momentum menangkap ketidakseimbangan kemiringan kurva futures dan kapasitas kliring spekulatif lintas tenor secara independen dari roll yield statis.",
    foundationEn:
      "Bakshi, Kapadia & Madan (2003) and Fernandez-Perez et al. (2018) show that negatively skewed risk-neutral commodity distributions command positive expected excess returns due to investor skewness preference and asymmetric hedging demand. Boons & Prado (2019) demonstrate that Basis-Momentum captures futures curve slope imbalances and speculative clearing capacity across maturities independent of static roll yield.",
    references: [
      "Bakshi, Kapadia & Madan (2003), Stock Return Characteristics, Skew Laws, and the Differential Pricing of Individual Equity Options, Review of Financial Studies 16(1)",
      "Fernandez-Perez, Frijns, Fuertes & Miffre (2018), The Skewness of Commodity Futures Returns, Journal of Banking & Finance 86",
      "Boons & Prado (2019), Basis-Momentum, Journal of Finance 74(1)",
    ],
    marketImpactId:
      "Basis-Momentum positif disertai pengetatan spread kurva depan menandakan kelangkaan fisik dan arus permintaan kliring yang mendukung logam; RNSK negatif ekstrem mencerminkan lindung nilai kejatuhan asimetris yang secara historis mendahului stabilisasi imbal hasil ke depan.",
    marketImpactEn:
      "Positive Basis-Momentum paired with tightening front-curve spreads signals physical scarcity and clearing-demand tailwinds for metals, while extreme negative RNSK reflects asymmetric crash hedging that historically precedes contrarian forward-return stabilization.",
  },
  comex_registered_eligible: {
    key: "comex_registered_eligible",
    stage: "raw",
    domain: "etf_flows",
    titleId: "Stok Gudang COMEX Registered vs Eligible & Inventori Energi Mingguan EIA",
    titleEn: "COMEX Registered vs Eligible Stocks & EIA Weekly Energy Inventories",
    plainId:
      "Indikator ketatnya pasokan fisik komoditas yang memadukan laporan harian stok gudang logam COMEX CME Group (membedakan logam Registered yang memiliki waran siap serah untuk kontrak futures dari logam Eligible yang memenuhi spesifikasi bursa tanpa waran serah aktif pada Emas, Perak, dan Tembaga) dengan neraca persediaan mingguan minyak bumi dan gas alam dari US Energy Information Administration (EIA).",
    plainEn:
      "Physical commodity supply-tightness indicators pairing CME Group COMEX daily warehouse metal stocks (distinguishing Registered metal warranted for immediate futures delivery from Eligible metal meeting exchange specifications without active delivery warrants across Gold, Silver, and Copper) with US Energy Information Administration (EIA) weekly petroleum and natural gas storage balances.",
    formula:
      "RegShare = Registered / (Registered + Eligible) · Coverage = OI_{Front} / (Registered / ContractSize) · ΔInv_{5Y} = Inv_{t} − Median_{5Y}(w)",
    foundationId:
      "Berdasarkan teori penyimpanan komoditas (Kaldor, 1939; Working, 1949; Gorton, Hayashi & Rouwenhorst, 2013), tingkat inventori fisik menentukan convenience yield dan kemiringan backwardation kurva berjangka. Penurunan porsi COMEX Registered atau lonjakan rasio cakupan Open Interest terhadap Registered menandai ketatnya pasokan serah fisik meski total stok Eligible tampak memadai, sedangkan penarikan inventori mingguan EIA dibanding median musiman 5 tahun langsung memengaruhi struktur tenor minyak mentah dan produk olahan.",
    foundationEn:
      "Under the theory of storage (Kaldor, 1939; Working, 1949; Gorton, Hayashi & Rouwenhorst, 2013), physical inventory levels govern convenience yields and futures curve backwardation. A falling COMEX Registered share or rising Open Interest-to-Registered coverage ratio flags physical delivery tightness even when total Eligible bullion appears ample, while EIA weekly inventory draws relative to 5-year seasonal medians directly reprice crude and refined product term structures.",
    references: [
      "CME Group COMEX Daily Metal Depository Stocks Reports (Gold, Silver, Copper)",
      "US Energy Information Administration (EIA), Weekly Petroleum Status Report & Natural Gas Storage Report",
      "Gorton, Hayashi & Rouwenhorst (2013), The Fundamentals of Commodity Futures Returns, Review of Finance 17(1)",
    ],
    marketImpactId:
      "Penurunan persisten stok COMEX Registered bersamaan dengan naiknya pemberitahuan pengiriman bulan depan memperketat basis logam dan memperkuat konveksitas naik pada XAUUSD, XAGUSD, serta HG1; penarikan stok minyak mentah dan Cushing EIA melampaui norma musiman 5 tahun menopang backwardation WTI (CL1) dan Brent (BZ1).",
    marketImpactEn:
      "Persistent declines in COMEX Registered stocks alongside rising front-month delivery notices tighten metals basis and reinforce upside convexity in XAUUSD, XAGUSD, and HG1; unexpected EIA crude and Cushing draws relative to 5-year seasonal medians support WTI (CL1) and Brent (BZ1) backwardation.",
  },
}
