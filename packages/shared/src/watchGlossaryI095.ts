import type { WatchGlossaryEntry } from "./watchGlossaryMacro"

export const WATCH_GLOSSARY_I095: Readonly<Record<string, WatchGlossaryEntry>> = {
  vvix_cor_vol: {
    key: "vvix_cor_vol",
    stage: "local",
    domain: "macro",
    titleId: "CBOE VVIX Vol-of-Vol & Korelasi Tersirat (COR1M / COR3M)",
    titleEn: "CBOE VVIX Vol-of-Vol & Implied Correlation (COR1M / COR3M)",
    plainId:
      "Mengukur seberapa mahal proteksi lonjakan volatilitas (CBOE VVIX) sekaligus seberapa serentak saham-saham S&P 500 bergerak bersama (korelasi tersirat COR1M dan COR3M). Nilai tinggi menandakan institusi sedang bersiap menghadapi gejolak makro sistemik, sedangkan nilai rendah menandakan pasar ekuitas tenang dengan ruang rotasi antar-sektor yang sehat.",
    plainEn:
      "Measures both the cost of hedging volatility spikes (CBOE VVIX) and how tightly S&P 500 stocks are priced to move together (COR1M and COR3M implied correlation). High readings flag institutional preparation for systemic macro stress, while low readings reflect calm markets with healthy stock-level dispersion.",
    formula:
      "VVIX / VIX · COR_{1M} = (σ_{SPX}^2 − Σ w_{i}^2 σ_{i}^2) / (Σ_{i≠j} w_{i} w_{j} σ_{i} σ_{j}) · ΔCOR = COR_{1M} − COR_{3M}",
    foundationId:
      "Harga opsi VIX (VVIX) menangkap premi risiko atas perubahan volatilitas itu sendiri (Park, 2015), sehingga lonjakan VVIX sebelum spot VIX mencerminkan akumulasi lindung nilai ekor oleh institusi. Sementara itu, perbandingan volatilitas indeks S&P 500 terhadap rata-rata tertimbang volatilitas saham konstituennya (Driessen, Maenhout & Vilkov, 2009) memisahkan rezim dispersi selektif dari rezim risiko makro sistemik ketika COR1M menembus di atas COR3M.",
    foundationEn:
      "VIX option pricing (VVIX) captures the risk premium on volatility-of-volatility (Park, 2015), causing VVIX spikes ahead of spot VIX to flag institutional tail-hedge accumulation. Comparing S&P 500 index variance against constituent weighted variances (Driessen, Maenhout & Vilkov, 2009) separates idiosyncratic dispersion regimes from systemic macro selloffs when COR1M inverts above COR3M.",
    references: [
      "CBOE Global Markets (2023), VVIX & S&P 500 Implied Correlation Index Methodologies",
      "Driessen, Maenhout & Vilkov (2009), The Price of Correlation Risk: Evidence from Equity Options, Journal of Finance 64(3)",
      "Park (2015), Volatility-of-Volatility Risk, Review of Financial Studies 28(11)"
    ],
    marketImpactId:
      "VVIX di atas 110 bersamaan dengan kenaikan COR1M dan inversi COR1M > COR3M menandakan de-risking makro sistemik lintas ekuitas dan kredit ketika manfaat diversifikasi saham menyusut; sebaliknya, COR1M rendah dengan VVIX terkendali menopang rotasi siklikal selektif.",
    marketImpactEn:
      "VVIX above 110 alongside rising COR1M and COR1M > COR3M inversion signals systemic macro de-risking across equities and credit where single-stock diversification compresses; depressed COR1M with contained VVIX favors selective cyclical rotation."
  },
  ofr_stfm_fsi: {
    key: "ofr_stfm_fsi",
    stage: "main",
    domain: "macro",
    titleId: "OFR Short-Term Funding Monitor (Trio Repo, MMF & FSI 5 Kategori)",
    titleEn: "OFR Short-Term Funding Monitor (Repo Trio, MMF & 5-Category FSI)",
    plainId:
      "Memantau biaya pinjaman uang jangka sangat pendek AS (repo DVP, GCF, dan Tri-Party), posisi dana pasar uang (MMF), serta indeks stres keuangan harian 5 kategori dari OFR Departemen Keuangan AS. Spread repo yang melebar dan FSI di atas nol menandakan tekanan likuiditas sistem keuangan, sedangkan angka rendah menandakan pendanaan pasar uang berjalan lancar.",
    plainEn:
      "Monitors US short-term wholesale funding costs (DVP, GCF, and Tri-Party repo), Money Market Fund allocations, and the 5-category daily OFR Financial Stress Index. Widening repo spreads and positive FSI readings signal tightening systemic liquidity, whereas low readings indicate smooth money-market funding.",
    formula:
      "Spread_{GCF−Tri} = r_{GCF} − r_{TriParty} · Spread_{DVP−SOFR} = r_{DVP} − SOFR · FSI_{Total} = Σ_{k=1}^{5} FSI_{k}",
    foundationId:
      "Spread GCF minus Tri-Party mengukur premi intermediasi neraca antar-dealer ketika kapasitas kolateral mengetat (Copeland, Duffie & Yang, 2021). Pelacakan alokasi MMF ke repo tersponsor FICC mengukur elastisitas penyerapan pasokan Treasury non-bank saat penyangga ON RRP menyusut, sedangkan OFR FSI (Monin, 2019) menstandarkan 33 variabel pasar keuangan harian ke dalam 5 kategori aditif berpusat nol (disertai agregat regional AS, negara maju lainnya, dan pasar berkembang).",
    foundationEn:
      "The GCF minus Tri-Party spread measures interdealer balance-sheet intermediation premia under collateral congestion (Copeland, Duffie & Yang, 2021). Tracking MMF allocations to FICC sponsored repo quantifies non-bank Treasury absorption elasticity as ON RRP buffers shrink, while the OFR FSI (Monin, 2019) aggregates 33 daily financial variables into 5 zero-centered additive categories alongside US, other advanced, and emerging-market regional sub-indices.",
    references: [
      "Office of Financial Research (OFR), Short-Term Funding Monitor & US Money Market Fund Monitor",
      "Monin (2019), The OFR Financial Stress Index, Risks 7(1)",
      "Copeland, Duffie & Yang (2021), Reserves Were Not So Ample After All, NBER Working Paper 29090"
    ],
    marketImpactId:
      "Pelebaran spread GCF − Tri-Party atau DVP − SOFR bersamaan dengan FSI positif (> 0) dan penipisan penyangga likuiditas MMF kerap mendahului deleveraging kolateral paksa pada US Treasury, ekuitas, dan kripto.",
    marketImpactEn:
      "Widening GCF − Tri-Party or DVP − SOFR spreads alongside positive FSI (> 0) and shrinking MMF liquidity buffers precede forced collateral deleveraging across Treasuries, equities, and high-beta crypto assets."
  },
  primary_dealer_capacity: {
    key: "primary_dealer_capacity",
    stage: "local",
    domain: "macro",
    titleId: "Kapasitas Neraca UST Primary Dealer NY Fed & Settlement Fails",
    titleEn: "NY Fed Primary Dealer UST Capacity & Settlement Fails",
    plainId:
      "Melacak stok obligasi US Treasury yang menumpuk di neraca Primary Dealer (bank perantara utama The Fed) beserta insiden gagal serah pengiriman obligasi (settlement fails) setiap pekan. Inventori dealer yang terlalu penuh atau gagal serah yang melonjak menandakan kemacetan pasar obligasi, sedangkan level rendah menandakan intermediasi pasar Treasury berjalan normal.",
    plainEn:
      "Tracks weekly US Treasury inventory held on Primary Dealer balance sheets alongside Treasury delivery settlement fails reported by the NY Fed. Saturated dealer inventories or surging settlement fails signal Treasury market bottlenecks, while contained readings confirm healthy dealer intermediation.",
    formula:
      "z_{Dealer} = (NetUST_{t} − μ_{156w}) / σ_{156w} · FailsRatio = Fails_{UST} / (Financing_{UST} + \\varepsilon)",
    foundationId:
      "Di bawah ketentuan rasio modal dan leverage pasca-2008 (Duffie, 2020; He, Nagel & Song, 2022), primary dealer menampung lonjakan penerbitan Treasury di atas neraca yang terbatas sebelum mendistribusikan durasi ke investor akhir. Inventori kupon bersih yang tinggi disertai lonjakan settlement fails menandakan kelangkaan kolateral khusus atau kejenuhan ruang neraca yang mengganggu likuiditas pasar Treasury.",
    foundationEn:
      "Under post-2008 leverage constraints (Duffie, 2020; He, Nagel & Song, 2022), primary dealers warehouse Treasury issuance surges on constrained balance sheets before distributing duration to end-investors. Elevated net coupon inventories paired with rising settlement fails signal collateral scarcity or balance-sheet congestion impairing Treasury market depth.",
    references: [
      "Federal Reserve Bank of New York, FR 2004 Primary Dealer Statistics",
      "Duffie (2020), Still the World's Safe Haven? Redesigning the US Treasury Market After the COVID-19 Crisis, Brookings Hutchins Center",
      "He, Nagel & Song (2022), Treasury Inconvenience Yields During the COVID-19 Crisis, Journal of Financial Economics 143(1)"
    ],
    marketImpactId:
      "Kejenuhan inventori dealer (z > +1,5σ) bersamaan dengan lonjakan settlement fails memperbesar risiko tail pada lelang Treasury, melebarkan spread swap, menaikkan volatilitas obligasi MOVE, dan memperketat kondisi keuangan lintas aset risiko.",
    marketImpactEn:
      "Simultaneous dealer inventory saturation (z > +1.5σ) and surging Treasury settlement fails increase auction tail risk, widen swap spreads, lift MOVE bond volatility, and tighten financial conditions across risk assets."
  },
  fiscal_mts_allotments: {
    key: "fiscal_mts_allotments",
    stage: "local",
    domain: "macro",
    titleId: "Monthly Treasury Statement (MTS) & Alokasi Investor Lelang Treasury",
    titleEn: "Monthly Treasury Statement (MTS) & Auction Investor Allotments",
    plainId:
      "Memantau pemasukan, belanja, dan defisit anggaran bulanan AS (MTS) sekaligus siapa pembeli utama pada lelang US Treasury (investor asing Indirect, domestik Direct, atau Primary Dealer). Defisit lebar yang dibarengi porsi dealer tinggi menandakan permintaan investor akhir lemah, sedangkan serapan Indirect dan Direct yang kuat menjaga stabilitas yield.",
    plainEn:
      "Tracks US federal receipts, outlays, and budget deficits (MTS) alongside who absorbs benchmark Treasury auctions (foreign Indirects, domestic Directs, or Primary Dealers). Wide deficits paired with heavy dealer takedown signal weak end-user demand, while strong Indirect and Direct participation stabilizes yields.",
    formula:
      "Deficit_{12M} = Σ_{m=t−11}^{t} (Receipts_{m} − Outlays_{m}) · Share_{Indirect} + Share_{Direct} + Share_{Dealer} = 100%",
    foundationId:
      "Defisit fiskal menentukan laju struktural pasokan bersih surat utang pemerintah AS, sementara alokasi kelas investor lelang menunjukkan daya serap permintaan marjinal investor akhir pada tingkat imbal hasil berlaku (Fleming, 2007). Kenaikan porsi serapan Primary Dealer yang dibarengi penurunan partisipasi Indirect mengindikasikan kejenuhan permintaan sehingga pasar menuntut term premium lebih tinggi.",
    foundationEn:
      "Federal budget deficits govern the structural pace of net marketable Treasury supply, while auction investor allotments reveal marginal end-user demand absorption at prevailing yields (Fleming, 2007). Rising Primary Dealer takedown shares alongside declining Indirect participation signal demand fatigue requiring higher term premia to clear duration supply.",
    references: [
      "US Department of the Treasury FiscalData, Monthly Treasury Statement (MTS) & Auction Investor Class Allotments",
      "Fleming (2007), Who Buys Treasury Securities at Auction?, Federal Reserve Bank of New York Current Issues 13(1)"
    ],
    marketImpactId:
      "Pelebaran defisit fiskal 12 bulan yang disertai lemahnya alokasi Indirect dan tingginya porsi Dealer mendorong penajaman kurva yield 2s10s/10s30s melalui kenaikan term premium ACM, menekan ekuitas berdurasi panjang dan menopang permintaan emas sebagai lindung nilai fiskal.",
    marketImpactEn:
      "Expanding 12-month fiscal deficits paired with weak Indirect allotments and elevated Dealer takedown steepen the 2s10s/10s30s yield curve via higher ACM term premia, creating headwinds for long-duration equities and supporting fiscal-hedging demand for gold."
  },
  mof_jp_weekly_flows: {
    key: "mof_jp_weekly_flows",
    stage: "local",
    domain: "macro",
    titleId: "Arus Lintas Batas Mingguan MoF Jepang & Basis Moneter BoJ",
    titleEn: "Japan MoF Weekly Cross-Border Flows & BoJ Monetary Base",
    plainId:
      "Melacak pembelian atau penjualan bersih obligasi dan saham luar negeri oleh institusi Jepang setiap pekan (laporan MoF) bersama laju basis moneter dan suku bunga call Bank of Japan. Penjualan bersih obligasi asing yang berlanjut menandakan repatriasi modal kembali ke Yen, sedangkan pembelian bersih asing menopang aliran carry keluar Jepang.",
    plainEn:
      "Tracks weekly net foreign bond and equity purchases by Japanese institutions (MoF report) alongside Bank of Japan overnight call rates and Monetary Base growth. Sustained net sales of foreign bonds signal capital repatriation into JPY, whereas steady outward buying supports global carry flows.",
    formula:
      "NetOutflow_{4w} = Σ_{w=t−3}^{t} (Bonds_{Out,w} + Equities_{Out,w}) · ΔMB_{YoY} = (MB_{t} / MB_{t−12}) − 1",
    foundationId:
      "Perusahaan asuransi jiwa, dana pensiun, dan bank perwalian Jepang merupakan basis investor kreditor bersih global terbesar di pasar US Treasury dan obligasi pemerintah Eropa. Ketika imbal hasil obligasi asing setelah biaya lindung nilai FX menjadi kurang menarik dibanding JGB domestik akibat normalisasi kebijakan BoJ atau pelebaran biaya hedging cross-currency, penjualan bersih obligasi asing mingguan MoF (outward negatif) menandai repatriasi modal struktural ke JPY.",
    foundationEn:
      "Japanese life insurers, pension funds, and trust banks form the largest global net creditor investor base in US Treasuries and European sovereign debt. When FX-hedged foreign bond yields lose attractiveness relative to domestic JGB yields due to BoJ policy normalization or higher cross-currency hedging costs, sustained MoF weekly foreign bond sales (negative outward flow) signal structural capital repatriation into JPY.",
    references: [
      "Ministry of Finance Japan (MoF), Weekly Reports on International Transactions in Securities",
      "Bank of Japan (BoJ), Monetary Base & Uncollateralized Overnight Call Rate Statistics",
      "Bank for International Settlements (BIS) Quarterly Review (2024), Yen Carry Trades and Cross-Border Institutional Rebalancing"
    ],
    marketImpactId:
      "Likuidasi bersih obligasi asing multi-pekan oleh institusi Jepang (outward negatif = repatriasi) bersama perlambatan pertumbuhan Basis Moneter BoJ memberi tekanan naik pada yield US Treasury tenor panjang dan memperkuat JPY, sehingga menciptakan headwind bagi posisi carry trade berdaya ungkit dan aset risiko global.",
    marketImpactEn:
      "Multi-week net foreign bond liquidation by Japanese institutions (negative outward = repatriation) alongside decelerating BoJ Monetary Base growth exerts upward pressure on long-end US Treasury yields and strengthens JPY, creating headwinds for leveraged carry trades and global risk assets."
  },
  tic_capital_flows: {
    key: "tic_capital_flows",
    stage: "local",
    domain: "macro",
    titleId: "Arus Modal Asing Resmi vs Swasta US Treasury TIC",
    titleEn: "US Treasury TIC Foreign Official vs Private Capital Flows",
    plainId:
      "Melacak total kepemilikan asing atas US Treasury setiap bulan (data TIC) dan memisahkan pembelian bersih oleh bank sentral asing (resmi) dari investor swasta global. Arus masuk bersih menopang Dolar AS dan menahan kenaikan yield obligasi, sedangkan penjualan bersih serentak oleh investor resmi dan swasta meningkatkan tekanan pada Treasury jangka panjang.",
    plainEn:
      "Tracks monthly foreign holdings of US Treasuries (TIC data) and splits net cross-border flows into foreign official institutions versus private global investors. Net inflows support the US dollar and anchor yields, whereas simultaneous official and private outflows lift long-end term premia.",
    formula:
      "NetUST_{Foreign} = NetUST_{Official} + NetUST_{Private} · Ratio_{Priv/Off} = NetUST_{Private,12M} / |NetUST_{Official,12M}|",
    foundationId:
      "Pemisahan arus pengelolaan cadangan devisa resmi dari modal swasta yang sensitif terhadap harga sangat penting untuk mengevaluasi pembiayaan defisit eksternal AS (Warnock & Warnock, 2009; Bertaut & Judson, 2022). Penjualan resmi untuk intervensi valuta asing atau diversifikasi cadangan dapat dikompensasi arus masuk swasta pada masa tenang, namun arus keluar resmi dan swasta yang terjadi serentak mengekspos Dolar AS dan kurva Treasury jangka panjang pada repricing tajam.",
    foundationEn:
      "Distinguishing official reserve-management flows from price-sensitive private capital is essential for evaluating US external deficit financing (Warnock & Warnock, 2009; Bertaut & Judson, 2022). Official selling for FX intervention or reserve diversification can be absorbed by private carry inflows during calm periods, whereas simultaneous official and private outflows expose the US dollar and long-end Treasury curve to abrupt repricing.",
    references: [
      "US Department of the Treasury, Treasury International Capital (TIC) System & Major Foreign Holders",
      "Bertaut & Judson (2022), Estimating US Cross-Border Securities Flows: Ten Years of the TIC SLT, Federal Reserve FEDS Notes",
      "Warnock & Warnock (2009), International Capital Flows and US Interest Rates, Journal of International Money and Finance 28(6)"
    ],
    marketImpactId:
      "Pengurangan berkelanjutan kepemilikan Treasury oleh institusi resmi asing yang dibarengi perlambatan arus masuk swasta melebarkan term premium AS, melemahkan topangan struktural DXY, dan memperkuat rotasi cadangan kedaulatan ke emas.",
    marketImpactEn:
      "Sustained foreign official Treasury redemptions alongside slowing private foreign inflows widen US term premia, weaken structural DXY support, and reinforce sovereign reserve rotation into gold."
  },
  imf_cofer_irfcl: {
    key: "imf_cofer_irfcl",
    stage: "local",
    domain: "macro",
    titleId: "Porsi Cadangan Devisa IMF COFER & Emas Bank Sentral IRFCL",
    titleEn: "IMF COFER FX Reserve Shares & IRFCL Central Bank Gold",
    plainId:
      "Mengukur porsi mata uang utama (USD, EUR, JPY, GBP, CNY) dalam cadangan devisa global (IMF COFER) serta total tonase emas fisik milik bank sentral dunia (IRFCL). Penurunan porsi USD disertai pembelian emas bank sentral yang konsisten mencerminkan diversifikasi cadangan struktural ke emas, sedangkan porsi USD yang stabil menandakan dominasi dolar tetap terjaga.",
    plainEn:
      "Measures global official FX reserve currency shares (IMF COFER) alongside physical central bank gold holdings in metric tonnes (IRFCL). Declining USD reserve shares paired with steady sovereign gold accumulation reflect structural diversification into gold, while stable USD shares indicate steady dollar reserve demand.",
    formula:
      "Share_{USD} = Reserves_{USD} / Reserves_{Allocated} · ΔGold_{12M} = Σ_{c} (Gold_{c,t} − Gold_{c,t−12})",
    foundationId:
      "Diversifikasi cadangan bank sentral berlangsung pada horizon struktural multi-tahun yang dipengaruhi risiko sanksi, lindung nilai neraca pembayaran, dan optimalisasi portofolio kedaulatan (Arslanalp, Eichengreen & Simpson-Bell, 2022). Pelacakan porsi mata uang COFER bersama tonase emas fisik IRFCL lintas Tiongkok, India, Polandia, dan bank sentral pasar berkembang lainnya mengukur akumulasi cadangan non-USD secara langsung dari laporan statistik resmi dengan memperhatikan basis valuasi emas per negara (MTM vs historical cost).",
    foundationEn:
      "Central bank reserve diversification unfolds over multi-year structural horizons shaped by sanctions risk, balance-of-payments hedging, and sovereign portfolio optimization (Arslanalp, Eichengreen & Simpson-Bell, 2022). Monitoring COFER currency shares alongside IRFCL physical gold tonnage across China, India, Poland, and emerging-market central banks quantifies secular non-USD reserve accumulation directly from official statistical filings while tracking country gold valuation bases (mark-to-market vs historical cost).",
    references: [
      "International Monetary Fund (IMF), Currency Composition of Official Foreign Exchange Reserves (COFER)",
      "International Monetary Fund (IMF), International Reserves and Foreign Currency Liquidity (IRFCL) SDMX 3.0",
      "Arslanalp, Eichengreen & Simpson-Bell (2022), The Stealth Erosion of Dollar Dominance and the Rise of Nontraditional Reserve Currencies, IMF Working Paper 22/58"
    ],
    marketImpactId:
      "Penurunan bertahap porsi USD pada COFER bersamaan dengan akumulasi emas kedaulatan IRFCL lintas kuartal membentuk permintaan fisik struktural bagi XAUUSD yang mampu melepaskan harga emas dari korelasi tradisional terhadap yield riil AS.",
    marketImpactEn:
      "Gradual erosion of COFER USD reserve share paired with persistent multi-quarter IRFCL sovereign gold accumulation establishes a structural physical bid under XAUUSD that can decouple gold from traditional US real-yield correlations."
  },
  deribit_dvol_skew: {
    key: "deribit_dvol_skew",
    stage: "local",
    domain: "crypto_deriv",
    titleId: "Deribit DVOL, Skew 25-Delta & Premi Risiko Volatilitas Kripto (VRP)",
    titleEn: "Deribit DVOL, 25-Delta Skew & Crypto Volatility Risk Premium (VRP)",
    plainId:
      "Mengukur ekspektasi volatilitas 30 hari opsi kripto BTC dan ETH (Deribit DVOL), arah skew call-vs-put 25-delta, struktur tenor volatilitas, dan premi risiko volatilitas (VRP). Skew negatif dalam dan struktur tenor terbalik menandakan kepanikan lindung nilai penurunan, sedangkan VRP positif moderat dengan struktur normal menandakan pasar derivatif yang stabil.",
    plainEn:
      "Measures 30-day forward implied volatility for BTC and ETH options (Deribit DVOL), 25-delta call-versus-put skew, volatility term slopes, and the volatility risk premium (VRP). Deeply negative skew and inverted term slopes signal acute downside hedging stress, whereas moderate positive VRP with upward-sloping term structure indicates calm carry conditions.",
    formula:
      "RR_{25Δ}(T) = IV_{25C}(T) − IV_{25P}(T) · VRP_{30d} = DVOL − RV_{30d} · TermSlope_{30−7} = IV_{30d} − IV_{7d} · TermSlope_{90−30} = IV_{90d} − IV_{30d}",
    foundationId:
      "Karena Deribit mengonsentrasikan mayoritas likuiditas opsi kripto institusional global, risk-reversal 25-delta mencerminkan permintaan konveksitas arah secara presisi: skew negatif dalam mematok premi proteksi penurunan (put lebih mahal dari call), sedangkan skew positif ekstrem menandakan pengejaran gamma call (Alexander & Imeraj, 2023). Selisih linier DVOL dikurangi RV 30H (dalam poin persentase volatilitas tahunan, dengan fallback ke ATM IV 30H bila DVOL belum tersedia) mengukur kompensasi risiko penjual opsi dan membedakan kepanikan hedging dari rezim carry tenang.",
    foundationEn:
      "Because Deribit concentrates the majority of global institutional crypto options liquidity, its 25-delta risk reversal cleanly reflects directional convexity demand: deeply negative skew prices crash protection (puts bid over calls), whereas extreme positive skew signals upside call-gamma chasing (Alexander & Imeraj, 2023). The linear spread of DVOL minus 30-day calendar-365 realized volatility (in annualized volatility percentage points, falling back to 30D ATM IV if DVOL is unavailable) quantifies option-seller risk compensation and separates hedging panics from calm carry regimes.",
    references: [
      "Deribit Volatility Index (DVOL) & Public Options Surface Methodology",
      "Alexander & Imeraj (2023), The Bitcoin VIX and Its Variance Risk Premium, Journal of Alternative Investments 26(1)",
      "Carr & Wu (2009), Variance Risk Premia, Review of Financial Studies 22(3)"
    ],
    marketImpactId:
      "Skew 25-delta 7H/30H yang sangat negatif bersamaan dengan inversi struktur tenor volatilitas (IV 7H > IV 30H sehingga TermSlope 30−7 negatif) menandai stres lindung nilai akut dan risiko likuidasi tinggi; skew call positif ekstrem dengan VRP terkompresi memperingatkan kepadatan spekulasi yang rentan terhadap pembalikan.",
    marketImpactEn:
      "Steeply negative 7D/30D 25-delta skew paired with inverted front-end term structure (IV 7D > IV 30D, negative 30D − 7D slope) marks acute downside hedging stress and elevated liquidation risk; extreme positive call skew with compressed VRP signals overcrowded speculative call buying vulnerable to mean reversion."
  },
  cme_rnsk_basis_momentum: {
    key: "cme_rnsk_basis_momentum",
    stage: "local",
    domain: "futures_flow",
    titleId: "Risk-Neutral Skewness Opsi Komoditas (RNSK) & Basis-Momentum (20H / 60H)",
    titleEn: "Commodity Options Risk-Neutral Skewness (RNSK) & Basis-Momentum (20D / 60D)",
    plainId:
      "Menggabungkan kemiringan distribusi opsi komoditas bebas-model (RNSK CME) dengan Basis-Momentum 20H/60H yang membandingkan kinerja kontrak futures dekat dan kontrak berikutnya pada logam utama. Basis-Momentum positif menandakan kelangkaan pasokan fisik yang mendukung harga, sedangkan RNSK negatif dalam mencerminkan permintaan proteksi penurunan ekstrem.",
    plainEn:
      "Combines model-free commodity options skewness (CME RNSK) with 20D/60D Basis-Momentum comparing liquid front-month versus next-contract futures returns across major metals. Positive Basis-Momentum signals physical tightness supporting prices, while deeply negative RNSK reflects heavy downside crash hedging.",
    formula:
      "RNSK = (e^{rT} W − 3 μ e^{rT} V + 2 μ^3) / (e^{rT} V − μ^2)^{3/2} · F_{pcp} = K + e^{rT}(C − P) · BM_{w} = (Π_{s=t−w+1}^{t} (1 + R_{1,s}) − Π_{s=t−w+1}^{t} (1 + R_{2,s})) × 100 (w = 20, 60)",
    foundationId:
      "Bakshi, Kapadia & Madan (2003) serta Fernandez-Perez et al. (2018) membuktikan bahwa distribusi komoditas dengan skewness risk-neutral negatif menuntut imbal hasil ekspektasi positif; jangkar forward ATM Put-Call Parity (F_pcp) dan jadwal jatuh tempo opsi spesifik produk CME menjaga akurasi opsi serial komoditas. Boons & Prado (2019) menunjukkan bahwa Basis-Momentum 20H/60H pada kontrak likuid (OI ≥ 500) menangkap ketidakseimbangan kemiringan kurva futures dan kapasitas kliring spekulatif lintas tenor tanpa distorsi kontrak delivery yang tidak likuid.",
    foundationEn:
      "Bakshi, Kapadia & Madan (2003) and Fernandez-Perez et al. (2018) show that negatively skewed risk-neutral commodity distributions command positive expected excess returns; anchoring to the ATM Put-Call Parity forward (F_pcp) and product-specific CME option expiry schedules keeps serial commodity options accurate. Boons & Prado (2019) demonstrate that 20D/60D liquid-contract Basis-Momentum (OI ≥ 500) captures futures curve slope imbalances and speculative clearing capacity across maturities without post-FND illiquid delivery distortion.",
    references: [
      "Bakshi, Kapadia & Madan (2003), Stock Return Characteristics, Skew Laws, and the Differential Pricing of Individual Equity Options, Review of Financial Studies 16(1)",
      "Fernandez-Perez, Frijns, Fuertes & Miffre (2018), The Skewness of Commodity Futures Returns, Journal of Banking & Finance 86",
      "Boons & Prado (2019), Basis-Momentum, Journal of Finance 74(1)"
    ],
    marketImpactId:
      "Basis-Momentum 20H/60H positif disertai pengetatan spread kurva depan menandakan kelangkaan fisik dan arus permintaan kliring yang mendukung logam; RNSK negatif ekstrem mencerminkan lindung nilai kejatuhan asimetris yang secara historis mendahului stabilisasi imbal hasil ke depan.",
    marketImpactEn:
      "Positive 20D/60D Basis-Momentum paired with tightening front-curve spreads signals physical scarcity and clearing-demand tailwinds for metals, while extreme negative RNSK reflects asymmetric crash hedging that historically precedes contrarian forward-return stabilization."
  },
  comex_registered_eligible: {
    key: "comex_registered_eligible",
    stage: "raw",
    domain: "futures_flow",
    titleId: "Stok Gudang COMEX Registered vs Eligible & Inventori Energi Mingguan EIA",
    titleEn: "COMEX Registered vs Eligible Stocks & EIA Weekly Energy Inventories",
    plainId:
      "Memantau persediaan fisik logam siap serah di gudang COMEX (Registered vs Eligible untuk Emas, Perak, Tembaga) serta stok mingguan minyak dan gas alam AS dari EIA. Penurunan stok Registered atau penarikan persediaan minyak EIA menandakan ketatnya pasokan fisik yang mendukung harga, sedangkan penumpukan stok menekan harga spot.",
    plainEn:
      "Tracks deliverable physical metal inventories in COMEX warehouses (Registered versus Eligible for Gold, Silver, and Copper) alongside weekly US EIA oil and natural gas storage. Falling Registered metal stocks or EIA oil draws signal physical tightness supporting prices, whereas inventory builds weigh on spot markets.",
    formula:
      "RegShare = Registered / (Registered + Eligible) · Total = Registered + Eligible · ΔInv_{WoW} = Inv_{t} − Inv_{t−1} (1 MBBL = 1000 bbl)",
    foundationId:
      "Berdasarkan teori penyimpanan komoditas (Kaldor, 1939; Working, 1949; Gorton, Hayashi & Rouwenhorst, 2013), tingkat inventori fisik menentukan convenience yield dan kemiringan backwardation kurva berjangka. Penurunan porsi COMEX Registered menandai ketatnya pasokan serah fisik meski total stok Eligible tampak memadai, sedangkan perubahan mingguan (WoW) stok minyak mentah komersial, Cushing, bensin, distilat, Cadangan Minyak Strategis (SPR, WCSSTUS1), dan gas alam EIA langsung memengaruhi struktur tenor energi.",
    foundationEn:
      "Under the theory of storage (Kaldor, 1939; Working, 1949; Gorton, Hayashi & Rouwenhorst, 2013), physical inventory levels govern convenience yields and futures curve backwardation. A falling COMEX Registered share flags physical delivery tightness even when total Eligible bullion appears ample, while weekly EIA week-over-week draws and builds across commercial crude, Cushing, gasoline, distillates, Strategic Petroleum Reserve (SPR, WCSSTUS1), and natural gas directly reprice energy term structures.",
    references: [
      "CME Group COMEX Daily Metal Depository Stocks Reports (Gold, Silver, Copper)",
      "US Energy Information Administration (EIA API v2), Weekly Petroleum Status Report & Natural Gas Storage Report",
      "Gorton, Hayashi & Rouwenhorst (2013), The Fundamentals of Commodity Futures Returns, Review of Finance 17(1)"
    ],
    marketImpactId:
      "Penurunan persisten stok COMEX Registered memperketat basis logam dan memperkuat konveksitas naik pada XAUUSD, XAGUSD, serta HG1; penarikan stok minyak mentah komersial dan Cushing EIA (WoW negatif = bullish minyak) menopang backwardation WTI (CL1) dan Brent (BZ1).",
    marketImpactEn:
      "Persistent declines in COMEX Registered stocks tighten metals basis and reinforce upside convexity in XAUUSD, XAGUSD, and HG1; weekly EIA commercial crude and Cushing draws (negative WoW = oil-bullish) support WTI (CL1) and Brent (BZ1) backwardation."
  },
  fx_xccy_cip_basis: {
    key: "fx_xccy_cip_basis",
    stage: "local",
    domain: "macro",
    titleId: "Basis Cross-Currency FX & Paritas Suku Bunga Terlindung (CIP)",
    titleEn: "FX Cross-Currency Basis & Covered Interest Parity (CIP)",
    plainId:
      "Mengukur selisih biaya pinjaman dolar sintetis lewat pasar forward FX (GBPUSD, USDJPY, EURUSD, AUDUSD) dibandingkan suku bunga dolar tunai (SOFR) dalam basis poin. Basis negatif dalam menandakan kelangkaan pendanaan dolar di luar AS, sedangkan basis mendekati nol menandakan likuiditas dolar global berjalan normal.",
    plainEn:
      "Measures the basis-point gap between synthetic USD funding implied by FX forwards (GBPUSD, USDJPY, EURUSD, AUDUSD) and cash USD rates (SOFR). Deeply negative readings flag offshore dollar funding scarcity, while readings near zero indicate normal global dollar liquidity.",
    formula:
      "Basis_{CIP} = r_{USD,cash} − [ (1 + r_{f}) · (F / S) − 1 ] · (360 / d) · r_{UK,fwd} = (e^{z_2 t_2 − z_1 t_1} − 1) / τ_{FX}",
    foundationId:
      "Pasca regulasi leverage bank Basel III, arbitrase CIP tidak lagi bebas batas karena keterbatasan neraca dealer lintas mata uang (Du, Tepper & Verdelhan, 2018). Pemakaian kurva bebas-risiko jangka pendek akurat (OIS SONIA kontinu dan JSDA GC Repo) menghilangkan bias kupon/tenor obligasi pemerintah sehingga basis XCCY negatif dalam secara murni mendeteksi kelangkaan pendanaan USD lepas pantai.",
    foundationEn:
      "Under post-Basel III dealer leverage constraints, CIP arbitrage is balance-sheet constrained rather than frictionless (Du, Tepper & Verdelhan, 2018). Anchoring short-end foreign rates to continuous-compounding BoE SONIA OIS and JSDA Tokyo GC Repo eliminates sovereign coupon distortion so deeply negative XCCY bases cleanly isolate offshore USD funding scarcity.",
    references: [
      "Du, Tepper & Verdelhan (2018), Deviations from Covered Interest Rate Parity, Journal of Finance 73(3)",
      "Bank of England, Yield Curves: SONIA Overnight Index Swap (OIS) Spot Curve",
      "Japan Securities Dealers Association (JSDA), Tokyo Repo Rate (TRR) Statistics"
    ],
    marketImpactId:
      "Basis XCCY yang makin negatif melampaui ambang terkalibrasi pasangan (EURUSD/GBPUSD <= −25 bp, USDJPY <= −45 bp) menandakan stres likuiditas dolar global yang mendorong penguatan DXY, tekanan jual ekuitas/kripto, dan repricing tajam biaya lindung nilai institusi Eropa serta Jepang.",
    marketImpactEn:
      "XCCY basis widening deeper than pair-calibrated thresholds (EURUSD/GBPUSD <= −25 bp, USDJPY <= −45 bp) flags offshore dollar funding stress that strengthens DXY, pressures global risk assets and crypto, and reprices European and Japanese FX-hedged bond demand."
  },
  stablecoin_onchain_mvrv: {
    key: "stablecoin_onchain_mvrv",
    stage: "local",
    domain: "crypto_deriv",
    titleId: "Likuiditas Stablecoin (Fiat Dry Powder vs USDe Sintetis) & MVRV On-Chain",
    titleEn: "Stablecoin Liquidity (Fiat Dry Powder vs Synthetic USDe) & On-Chain MVRV",
    plainId:
      "Memantau pasokan stablecoin fiat murni (USDT dan USDC) terpisah dari stablecoin sintetis (USDe), serta rasio valuasi MVRV dan arus bersih bursa on-chain untuk BTC dan ETH. Ekspansi pasokan fiat dengan MVRV moderat menopang tren naik kripto, sedangkan deviasi peg atau MVRV Z ekstrem memperingatkan risiko koreksi tajam.",
    plainEn:
      "Monitors fiat-backed stablecoin supply (USDT and USDC) separately from synthetic yield stablecoins (USDe), paired with on-chain MVRV valuation and exchange netflows for BTC and ETH. Growing fiat supply with moderate MVRV supports crypto uptrends, while peg deviations or extreme MVRV Z-scores warn of sharp deleveraging.",
    formula:
      "FiatDryPowder = Supply_{USDT} + Supply_{USDC} · USDeShare = Supply_{USDe} / Supply_{Total} · MVRV_{Z365} = (MVRV_t − μ_{365}) / σ_{365}",
    foundationId:
      "Pertumbuhan suplai USDT + USDC mencerminkan injeksi likuiditas fiat bersih ke ekosistem kripto, sedangkan ekspansi USDe didorong oleh basis perpetual futures positif sehingga rentan terhadap kontraksi siklikal saat funding berbalik negatif. Rasio MVRV mengukur laba-rugi belum terealisasi kolektif pemegang koin terhadap harga realisasi historis (cost basis on-chain), sedangkan arus masuk bersih ke bursa menandakan suplai siap jual jangka pendek.",
    foundationEn:
      "USDT + USDC supply growth reflects net fiat liquidity inflows into crypto markets, whereas USDe supply expands mechanically with positive perpetual funding basis and contracts reflexively when funding turns negative. MVRV compares spot market cap against aggregate on-chain cost basis (realized cap), while positive exchange netflows flag near-term sell-side inventory transfer.",
    references: [
      "DefiLlama Stablecoins API, Circulating Supply & Peg Telemetry",
      "CoinMetrics Community Network Data, MVRV Ratio & Exchange Flow Methodology",
      "BIS Working Papers (2023), Stablecoins, Crypto Leverage and Funding Fragility"
    ],
    marketImpactId:
      "Ekspansi USDT + USDC dengan MVRV Z-score moderat menopang tren naik BTC/ETH yang sehat; deviasi peg > 50 bp pada stablecoin fiat (atau > 100 bp pada USDe) maupun lonjakan MVRV Z365 > +2,5 bersamaan arus masuk bursa tinggi memperingatkan risiko deleveraging tajam.",
    marketImpactEn:
      "Expanding USDT + USDC supply with moderate MVRV Z-scores supports durable BTC/ETH uptrends; fiat stablecoin peg breaks (> 50 bp, or > 100 bp for USDe) or MVRV Z365 spikes above +2.5 alongside exchange inflows warn of acute deleveraging risk."
  },
  treasury_basis_trade_squeeze: {
    key: "treasury_basis_trade_squeeze",
    stage: "local",
    domain: "macro",
    titleId: "Tekanan Treasury Cash-Futures Basis Trade Squeeze",
    titleEn: "US Treasury Cash-Futures Basis Trade Squeeze",
    plainId:
      "Mengukur risiko pelepasan paksa posisi arbitrage Treasury cash-futures oleh hedge fund dengan memantau kepadatan short futures CFTC, biaya repo DVP, volatilitas MOVE, dan kapasitas dealer. Risiko squeeze yang tinggi menandakan potensi lonjakan mendadak yield obligasi jangka panjang, sedangkan pembacaan rendah menandakan pasar Treasury berfungsi normal.",
    plainEn:
      "Measures forced-unwind risk in leveraged hedge-fund Treasury cash-futures basis trades by tracking CFTC short crowding, DVP repo spreads, MOVE volatility, and dealer balance-sheet load. Elevated squeeze risk warns of disorderly long-end yield spikes, while low readings indicate orderly Treasury market functioning.",
    formula:
      "SqueezeRisk = f( z_{COT,LevShort}(ZT..UB), DVP − SOFR, MOVE, NetUST_{Dealer} ) · Flag_{QE} ∈ {0, 1}",
    foundationId:
      "Hedge fund relatif-nilai menyerap permintaan durasi futures dari manajer aset dengan menjual kontrak futures Treasury dan membeli obligasi kas berdaya ungkit tinggi melalui repo bilateral tersentralisasi (Barth, Kahn & Mann, 2023). Ketika biaya repo DVP melonjak di luar pola window-dressing akhir kuartal atau volatilitas MOVE memicu kenaikan margin CME, pelepasan paksa posisi basis memicu lonjakan yield tenor panjang secara tiba-tiba.",
    foundationEn:
      "Relative-value hedge funds intermediate asset-manager futures demand by shorting Treasury futures against highly leveraged cash Treasuries funded in cleared bilateral repo (Barth, Kahn & Mann, 2023). When DVP − SOFR repo spreads spike outside quarter-end window-dressing dates or MOVE volatility lifts CME margin calls, forced basis-trade liquidation triggers disorderly long-end yield jumps.",
    references: [
      "Barth, Kahn & Mann (2023), Recent Developments in Hedge Funds' Treasury Futures and Repo Positions, Federal Reserve FEDS Notes",
      "Office of Financial Research (OFR), Cleared Bilateral DVP Repo & Sponsored Repo Telemetry",
      "CFTC Traders in Financial Futures (TFF), Leveraged Funds Treasury Contracts"
    ],
    marketImpactId:
      "Aktivasi sinyal basis trade squeeze bertepatan dengan lonjakan yield 10Y/30Y yang merusak fungsi lindung nilai obligasi (TLT turun bersama ekuitas ES1), melebarkan spread kredit, dan meningkatkan volatilitas lintas kelas aset termasuk emas dan kripto.",
    marketImpactEn:
      "Basis-trade squeeze activation coincides with disorderly 10Y/30Y yield spikes that break bond hedging efficacy (TLT selling off alongside ES1 equities), widen credit spreads, and elevate cross-asset liquidation volatility across gold and crypto."
  }
}
