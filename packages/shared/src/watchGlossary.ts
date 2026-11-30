export type WatchGlossaryStage = "raw" | "local" | "main"

export interface WatchGlossaryEntry {
  readonly key: string
  readonly stage: WatchGlossaryStage
  readonly domain: string
  readonly titleId: string
  readonly titleEn: string
  readonly plainId: string
  readonly plainEn: string
  readonly analogyId: string
  readonly analogyEn: string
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
    plainId: "Kompas gabungan 6 pilar makro AS. Positif berarti angin mendukung aset berisiko (RISK-ON); negatif berarti kondisi makro mengetat/waspada (RISK-OFF).",
    plainEn: "Composite compass across 6 US macro pillars. Positive favors risk assets (RISK-ON); negative signals tightening or stress (RISK-OFF).",
    analogyId: "Seperti skor cuaca gabungan sebelum berlayar: tidak menjamin ombak menit ini, tapi memberi tahu apakah layar aman dibuka lebar atau perlu diperkecil.",
    analogyEn: "Like a maritime weather index before sailing: it sets your sail size rather than predicting the next wave.",
    marketImpactId: "Skor > +0.5 mendukung posisi beli aset risiko (BTC, emas saat real yield turun); skor < −0.5 menuntut ukuran posisi lebih kecil dan disiplin proteksi.",
    marketImpactEn: "Scores above +0.5 favor risk-on longs; scores below −0.5 call for tighter risk and smaller sizing."
  },
  dalio_quadrant: {
    key: "dalio_quadrant",
    stage: "main",
    domain: "macro",
    titleId: "Dalio Quadrant (Pertumbuhan × Inflasi)",
    titleEn: "Dalio Quadrant (Growth × Inflation)",
    plainId: "Peta 4 musim ekonomi berdasarkan arah pertumbuhan (Pilar D) disilangkan dengan arah inflasi (Pilar C).",
    plainEn: "Four-regime economic map crossing growth momentum (Pillar D) against inflation momentum (Pillar C).",
    analogyId: "Empat musim dalam setahun: baju yang cocok di musim panas (Disinflationary Growth) berbeda dengan badai salju (Stagflation).",
    analogyEn: "Four seasons: assets that thrive in Disinflationary Growth struggle in Stagflation.",
    marketImpactId: "Disinflationary Growth paling ramah bagi saham/kripto/emas; Stagflation paling beracun bagi saham & obligasi.",
    marketImpactEn: "Disinflationary Growth is the sweet spot for equities/crypto/gold; Stagflation hurts both stocks and bonds."
  },
  pillar_a: {
    key: "pillar_a",
    stage: "local",
    domain: "macro",
    titleId: "Pilar A — Kebijakan & Kurva Yield (20%)",
    titleEn: "Pillar A — Policy & Yield Curve (20%)",
    plainId: "Mengukur sikap suku bunga The Fed (DFF) dan kemiringan kurva obligasi 10Y minus 3M (T10Y3M).",
    plainEn: "Tracks Federal Reserve policy rate (DFF) and the 10Y−3M Treasury yield curve slope (T10Y3M).",
    analogyId: "Kurva normal berarti bank untung meminjamkan uang jangka panjang; kurva terbalik (inverted) berarti rem ekonomi sedang diinjak kuat.",
    analogyEn: "A steep curve rewards lending; an inverted curve signals tight monetary brakes.",
    marketImpactId: "Kurva normal mendukung pertumbuhan & risiko; kurva terbalik memberi peringatan dini perlambatan ekonomi.",
    marketImpactEn: "Steepening normal curves support risk; deep inversions warn of future slowdown."
  },
  pillar_b: {
    key: "pillar_b",
    stage: "local",
    domain: "macro",
    titleId: "Pilar B — Real Yield / Bunga Riil (20%)",
    titleEn: "Pillar B — Real Yield (20%)",
    plainId: "Imbal hasil obligasi AS 10 tahun setelah dikurangi ekspektasi inflasi (TIPS 10Y / DFII10). Dinegasikan karena bunga riil naik adalah beban pasar.",
    plainEn: "10-year US Treasury yield minus inflation expectations (DFII10). Negated because rising real yields tighten financial conditions.",
    analogyId: "Imbal hasil 'bebas risiko' yang benar-benar terasa daya belinya. Makin tinggi bunga aman ini, makin malas orang memegang aset tanpa bunga seperti emas.",
    analogyEn: "The true purchasing-power return on safe bonds: higher real returns pull capital away from non-yielding assets like gold.",
    marketImpactId: "Real yield naik = tekanan utama bagi XAUUSD, XAGUSD, BTC, dan saham pertumbuhan; real yield turun = angin pendorong terkuat emas.",
    marketImpactEn: "Rising real yields pressure gold, crypto, and growth stocks; falling real yields are gold's #1 tailwind."
  },
  pillar_c: {
    key: "pillar_c",
    stage: "local",
    domain: "macro",
    titleId: "Pilar C — Stabilitas Inflasi vs Target 2% (15%)",
    titleEn: "Pillar C — Inflation Stability vs 2% Target (15%)",
    plainId: "Mengukur seberapa jauh inflasi CPI YoY menyimpang dari mandat 2% The Fed (baik terlalu panas maupun terlalu dingin/deflasi), plus kecepatan 3m-annualized.",
    plainEn: "Measures CPI YoY deviation from the Fed's 2% mandate (penalizing both overheating and deflation), paired with 3m-annualized momentum.",
    analogyId: "Seperti suhu tubuh manusia: demam tinggi (>4%) dan hipotermia (<0%) sama-sama bahaya; sehat berada di sekitar 2%.",
    analogyEn: "Like body temperature: both fever (>4%) and hypothermia (<0%) are unhealthy; stability sits near 2%.",
    marketImpactId: "Inflasi re-akselerasi di atas 3% memaksa The Fed hawkish (negatif bagi risk asset); pendinginan menuju 2% membuka ruang pelonggaran.",
    marketImpactEn: "Re-accelerating inflation above 3% forces a hawkish Fed; cooling toward 2% opens room for easing."
  },
  pillar_d: {
    key: "pillar_d",
    stage: "local",
    domain: "macro",
    titleId: "Pilar D — Pertumbuhan & Tenaga Kerja (15%)",
    titleEn: "Pillar D — Growth & Labor (15%)",
    plainId: "Memantau klaim pengangguran mingguan (ICSA & CCSA, dinegasikan) bersama konteks GDPNow & pesanan manufaktur.",
    plainEn: "Tracks weekly initial & continuing jobless claims (ICSA/CCSA, negated) alongside GDPNow and new orders.",
    analogyId: "Denyut nadi ekonomi riil: selama orang masih bekerja dan belanja, laba perusahaan dan permintaan komoditas terjaga.",
    analogyEn: "The pulse of the real economy: steady employment sustains earnings and demand.",
    marketImpactId: "Klaim pengangguran rendah = ekonomi tangguh (mendukung komoditas industri & risiko); lonjakan klaim = sinyal resesi.",
    marketImpactEn: "Low claims signal resilient growth; spiking claims warn of recession."
  },
  pillar_e: {
    key: "pillar_e",
    stage: "local",
    domain: "macro",
    titleId: "Pilar E — Likuiditas Bank Sentral (15%)",
    titleEn: "Pillar E — Central Bank Liquidity (15%)",
    plainId: "Perubahan 4-mingguan neraca The Fed (WALCL) dilengkapi anatomi SOMA, RRP, TGA, dan likuiditas PBoC.",
    plainEn: "4-week flow in the Fed balance sheet (WALCL) supported by SOMA, RRP, TGA, and PBoC liquidity.",
    analogyId: "Tinggi air laut di pelabuhan: saat air pasang (likuiditas masuk), hampir semua kapal ikut terangkat.",
    analogyEn: "Tide height in the harbor: expanding liquidity lifts most risk assets together.",
    marketImpactId: "Ekspansi likuiditas sangat positif untuk BTC, ETH, dan aset beta tinggi; kontraksi mempersempit ruang reli.",
    marketImpactEn: "Expanding liquidity strongly tailwinds BTC, ETH, and high-beta assets; contraction caps rallies."
  },
  pillar_f: {
    key: "pillar_f",
    stage: "local",
    domain: "macro",
    titleId: "Pilar F — Stres Kredit & Volatilitas (15%)",
    titleEn: "Pillar F — Credit Stress & Volatility (15%)",
    plainId: "Spread obligasi korporasi berisiko tinggi (ICE BofA HY OAS, jendela 3 tahun). Dinegasikan karena spread melebar berarti pasar kredit panik.",
    plainEn: "US High-Yield corporate credit spread (HY OAS, 3-year window). Negated because widening spreads signal credit fear.",
    analogyId: "Biaya asuransi gagal bayar perusahaan: saat premi asuransi mendadak mahal (persentil tinggi), artinya investor besar mulai takut.",
    analogyEn: "Corporate default insurance premium: spiking spreads mean institutional lenders are demanding protection.",
    marketImpactId: "HY OAS di atas p70–p90 adalah alarm RISK-OFF kuat; kurangi leverage dan waspadai gap tajam.",
    marketImpactEn: "HY OAS above p70–p90 is a strong RISK-OFF warning; cut leverage and expect wider swings."
  },
  cot_asset_manager: {
    key: "cot_asset_manager",
    stage: "raw",
    domain: "cot",
    titleId: "COT — Asset Manager / Institutional (TFF)",
    titleEn: "COT — Asset Manager / Institutional (TFF)",
    plainId: "Dana pensiun, reksa dana, dan manajer aset jangka panjang pada kontrak finansial (FX, indeks, kripto). Posisi mereka lambat berubah dan mencerminkan tren struktural.",
    plainEn: "Pension funds, mutual funds, and endowments in financial futures (FX, indices, crypto). Slow-moving structural trend capital.",
    analogyId: "Kapal tanker raksasa: butuh waktu untuk berbelok, tapi sekali berubah arah biasanya bertahan berbulan-bulan.",
    analogyEn: "Giant cargo tankers: slow to turn, but once aligned they define multi-month trends.",
    marketImpactId: "Perubahan konsisten pada Asset Manager sering menjadi konfirmasi tren swing yang lebih bersih daripada noise harian.",
    marketImpactEn: "Sustained shifts in Asset Manager positioning confirm multi-week swing trends."
  },
  cot_leveraged_funds: {
    key: "cot_leveraged_funds",
    stage: "raw",
    domain: "cot",
    titleId: "COT — Leveraged Funds (Hedge Funds)",
    titleEn: "COT — Leveraged Funds (Hedge Funds)",
    plainId: "Hedge fund dan CTA aktif ber-leverage pada kontrak finansial. Cepat masuk-keluar mengikuti momentum, tetapi rawan terjebak saat terlalu sesak (crowded).",
    plainEn: "Active leveraged hedge funds and CTAs in financial futures. Fast momentum players prone to violent squeezes when crowded.",
    analogyId: "Speedboat yang lincah: cepat mengejar ombak, tapi mudah terbalik kalau semua berkumpul di satu sisi perahu.",
    analogyEn: "Agile speedboats: fast into momentum, vulnerable to capsizing when everyone crowds one side.",
    marketImpactId: "Saat Leveraged Funds terlalu ekstrem (z > +2 atau < −2) sementara Asset Manager berlawanan, waspadai pembalikan tajam (squeeze).",
    marketImpactEn: "Extreme Leveraged Fund crowding (|z| > 2) against Asset Managers flags sharp squeeze risk."
  },
  cot_managed_money: {
    key: "cot_managed_money",
    stage: "raw",
    domain: "cot",
    titleId: "COT — Managed Money (Spekulan Komoditas)",
    titleEn: "COT — Managed Money (Commodity Speculators)",
    plainId: "Pengelola dana spekulatif & CTA pada komoditas (emas, perak, minyak, tembaga). Penggerak utama tren harga sekaligus sumber crowding.",
    plainEn: "Speculative funds and CTAs in commodities (gold, silver, crude, copper). Primary trend drivers and crowding source.",
    analogyId: "Penumpang yang ikut mendorong kereta tren — makin penuh gerbongnya, makin sedikit pembeli baru yang tersisa.",
    analogyEn: "Trend riders: when the train is completely full, few marginal buyers remain.",
    marketImpactId: "Net long ekstrem di Managed Money memperingatkan potensi pullback sehat meski tren makro masih bullish.",
    marketImpactEn: "Extreme Managed Money net longs warn of air-pocket pullbacks even inside bull markets."
  },
  cot_producer_commercial: {
    key: "cot_producer_commercial",
    stage: "raw",
    domain: "cot",
    titleId: "COT — Producer / Merchant (Commercial Hedgers)",
    titleEn: "COT — Producer / Merchant (Commercial Hedgers)",
    plainId: "Perusahaan tambang, kilang minyak, dan pelaku fisik yang melakukan lindung nilai (hedging). Cenderung menjual saat harga tinggi dan membeli saat harga murah.",
    plainEn: "Miners, refiners, and physical merchants hedging inventory. Typically sell into rallies and buy into deep dips.",
    analogyId: "Petani atau penambang asli: mereka tahu persis kapan harga jual sudah kelewat mahal atau di bawah biaya produksi.",
    analogyEn: "Physical producers who know when prices are stretched far above or below production value.",
    marketImpactId: "Commercial net ekstrem sering muncul di dekat titik balik penting jangka menengah (contrarian).",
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
    analogyId: "Bandar penyedia likuiditas di belakang layar: lonjakan posisi mereka menandakan arus besar klien OTC atau ETF sedang masuk.",
    analogyEn: "Behind-the-scenes liquidity intermediaries whose shifts reveal large OTC or ETF client flows.",
    marketImpactId: "Pantau sebagai 'faktor X': pergeseran tajam Swap Dealer saat Managed Money tenang sering mendahului gerak harga besar.",
    marketImpactEn: "Watch as an 'X-factor': sharp Swap Dealer shifts while funds are flat often precede large moves."
  },
  futures_flow: {
    key: "futures_flow",
    stage: "local",
    domain: "futures_flow",
    titleId: "CME Futures Flow (ΔHarga × ΔOpen Interest)",
    titleEn: "CME Futures Flow (ΔPrice × ΔOpen Interest)",
    plainId: "Memisahkan apakah kenaikan harga didorong uang baru masuk (New Longs: harga↑ OI↑) atau sekadar penutupan short (Short Covering: harga↑ OI↓).",
    plainEn: "Distinguishes fresh capital entering (New Longs: price↑ OI↑) from fragile short-covering (price↑ OI↓).",
    analogyId: "Bedakan toko ramai karena pelanggan baru berdatangan vs ramai karena orang mengantre refund.",
    analogyEn: "Separates real new buyers arriving from trapped shorts merely exiting.",
    marketImpactId: "Tren paling sehat terjadi saat harga dan Open Interest naik bersamaan (Final VOI); reli dengan OI turun rawan cepat kehabisan napas.",
    marketImpactEn: "Trends backed by rising Final OI are durable; rallies on falling OI fade faster."
  },
  finra_short: {
    key: "finra_short",
    stage: "local",
    domain: "finra",
    titleId: "FINRA Off-Exchange Short Volume",
    titleEn: "FINRA Off-Exchange Short Volume",
    plainId: "Rasio volume transaksi short harian di luar bursa utama (dark pool / ATS) yang diagregasi lintas semua venue FINRA, lalu dibandingkan ke rata-rata 20 hari (z_20d).",
    plainEn: "Daily off-exchange short volume ratio aggregated across all FINRA venues, standardized via 20-day z-score.",
    analogyId: "Jejak kaki transaksi institusi di ruang privat; rasio normal ~35–45%, yang penting adalah lonjakan tidak biasa dibanding kebiasaan saham itu sendiri.",
    analogyEn: "Institutional off-exchange footprint: normal baseline sits near 35–45%, so z-score spikes matter more than raw level.",
    marketImpactId: "Z-score tinggi terus-menerus menandakan distribusi/hedging agresif; z-score rendah saat harga naik menandakan akumulasi bersih.",
    marketImpactEn: "Persistent high z-scores flag distribution or heavy hedging; low z-scores on strength signal clean accumulation."
  },
  amt_levels: {
    key: "amt_levels",
    stage: "local",
    domain: "desk",
    titleId: "Level AMT & Sesi (PDH/ONH/IB/VWAP/POC)",
    titleEn: "AMT & Session Levels (PDH/ONH/IB/VWAP/POC)",
    plainId: "Peta harga penting berdasarkan lelang pasar: harga tertinggi/terendah kemarin (PDH/PDL), sesi semalam (ONH/ONL), jam pertama (IB), rata-rata tertimbang volume (VWAP), dan harga paling ramai (POC/VAH/VAL).",
    plainEn: "Auction Market Theory reference map: Prior Day High/Low, Overnight High/Low, Initial Balance, VWAP, and Value Area (VAH/POC/VAL).",
    analogyId: "Seperti garis lapangan dan zona penalti: bukan ramalan arah, melainkan batas objektif tempat pembeli dan penjual besar biasanya bereaksi.",
    analogyEn: "Court lines on a playing field: objective zones where institutional buyers and sellers defend value.",
    marketImpactId: "Dipakai untuk menentukan titik entry, invalidasi (SL), dan target (TP) yang terukur secara objektif.",
    marketImpactEn: "Anchors objective entry triggers, stop invalidation, and logical profit targets."
  },
  yield_curve: {
    key: "yield_curve",
    stage: "local",
    domain: "macro",
    titleId: "Kurva Yield Treasury AS (Nominal vs Riil)",
    titleEn: "US Treasury Yield Curve (Nominal vs Real)",
    plainId: "Kurva nominal (3M–30Y) menunjukkan bunga utang pemerintah AS dari tenor pendek sampai panjang. Kurva riil (TIPS) mengurangi ekspektasi inflasi (Breakeven) sehingga hanya menyisakan imbal hasil bersih.",
    plainEn: "Nominal curve (3M–30Y) tracks US government bond yields across maturities. Real yields (TIPS) strip out inflation expectations (Breakeven).",
    analogyId: "Nominal itu harga sewa uang di papan pengumuman; Breakeven adalah perkiraan inflasi; Real Yield adalah untung bersih setelah inflasi.",
    analogyEn: "Nominal is the sticker rate; Breakeven is expected inflation; Real Yield is the true purchasing-power return.",
    marketImpactId: "Kurva terbalik (3M/2Y > 10Y) menandakan rem ketat; kurva kembali menanjak dari posisi terbalik (un-inversion) sering mendahului volatilitas besar.",
    marketImpactEn: "Inversion (short > long) signals tight policy; un-inversion often precedes major volatility transitions."
  },
  fedwatch: {
    key: "fedwatch",
    stage: "local",
    domain: "macro",
    titleId: "CME FedWatch — Probabilitas Suku Bunga FOMC",
    titleEn: "CME FedWatch — FOMC Rate Probabilities",
    plainId: "Peluang (dalam %) apakah The Fed akan memangkas (Ease), menahan (Hold), atau menaikkan (Hike) suku bunga pada rapat FOMC mendatang, dihitung langsung dari harga kontrak Fed Funds Futures.",
    plainEn: "Market-implied probabilities (%) of Fed cuts, holds, or hikes at upcoming FOMC meetings derived directly from Fed Funds Futures.",
    analogyId: "Bukan opini pengamat, melainkan taruhan uang asli pasar obligasi atas langkah bank sentral bulan depan.",
    analogyEn: "Not analyst opinions—actual bond market money pricing the central bank's next move.",
    marketImpactId: "Lonjakan probabilitas pemangkasan (Ease) cenderung mendorong emas, kripto, dan saham; pergeseran ke Hold/Hike menguatkan Dolar AS.",
    marketImpactEn: "Rising Ease odds support gold, crypto, and equities; repricing toward Hold/Hike strengthens USD."
  },
  etf_flows: {
    key: "etf_flows",
    stage: "local",
    domain: "etf_flows",
    titleId: "Arus Dana ETF (Spot BTC, ETH, GLD, SLV)",
    titleEn: "ETF Net Flows (Spot BTC, ETH, GLD, SLV)",
    plainId: "Mengukur dana bersih institusi/ritel yang masuk (Inflow, hijau) atau keluar (Outflow, merah) dari produk ETF spot seperti IBIT, FBTC, GLD, dan SLV setiap hari.",
    plainEn: "Measures net daily institutional and retail capital entering (inflow) or leaving (outflow) spot ETFs such as IBIT, FBTC, GLD, and SLV.",
    analogyId: "Seperti keran air uang pensiun & wealth manager: saat keran inflow terbuka berturut-turut, suplai di pasar spot terserap.",
    analogyEn: "A capital faucet from wealth managers: persistent inflows absorb spot supply directly.",
    marketImpactId: "Arus masuk kumulatif positif menopang tren naik jangka menengah; arus keluar beruntun memperbesar risiko koreksi dalam.",
    marketImpactEn: "Sustained cumulative inflows anchor medium-term uptrends; consecutive outflows deepen pullbacks."
  },
  crypto_deriv: {
    key: "crypto_deriv",
    stage: "local",
    domain: "crypto_deriv",
    titleId: "Derivatif Kripto (Funding, Basis, OI, Likuidasi, CVD)",
    titleEn: "Crypto Derivatives (Funding, Basis, OI, Liquidations, CVD)",
    plainId: "Mengukur panasnya leverage pasar perpetual futures: Funding Rate (biaya pegang long vs short), Basis (selisih harga futures vs spot), Open Interest (total posisi aktif), Likuidasi paksa, dan CVD (agresivitas buyer vs seller).",
    plainEn: "Tracks perpetual futures leverage: annualized Funding Rate, Perp-Spot Basis, Open Interest USD, forced Liquidations, and Cumulative Volume Delta (CVD).",
    analogyId: "Seperti tekanan uap di ketel: Funding & OI tinggi berarti banyak penumpang berutang (leverage) — guncangan kecil bisa memicu ledakan likuidasi berantai.",
    analogyEn: "Like boiler pressure: elevated funding and OI mean crowded leverage vulnerable to liquidation cascades.",
    marketImpactId: "Funding sangat tinggi (>30% ann) + lonjakan OI rawan flush long; lonjakan likuidasi long diikuti CVD berbalik naik sering menjadi zona pantulan.",
    marketImpactEn: "Very high funding (>30% ann) with surging OI flags flush risk; long liquidations paired with turning CVD often mark local bottoms."
  },
  sec_insider: {
    key: "sec_insider",
    stage: "local",
    domain: "insider",
    titleId: "SEC Form 4 — Transaksi Orang Dalam (Insider)",
    titleEn: "SEC Form 4 — Corporate Insider Transactions",
    plainId: "Laporan resmi ke regulator AS (SEC) setiap kali CEO, CFO, atau direksi membeli (P) atau menjual (S) saham perusahaannya sendiri di pasar terbuka.",
    plainEn: "Official SEC filings whenever CEOs, CFOs, or directors buy (P) or sell (S) shares of their own company on the open market.",
    analogyId: "Direksi bisa menjual saham karena banyak alasan (pajak, beli rumah), tapi mereka hanya membeli dengan uang pribadi karena satu alasan: mereka yakin sahamnya terlalu murah.",
    analogyEn: "Insiders sell for many reasons (taxes, diversification), but they buy with personal cash for one reason: conviction.",
    marketImpactId: "Cluster Buying (beberapa eksekutif membeli bersamaan) adalah sinyal keyakinan kuat; rasio beli/jual luas mengukur selera risiko korporasi AS.",
    marketImpactEn: "Cluster buying (multiple executives buying together) is a strong conviction signal; broad buy/sell ratio gauges corporate risk appetite."
  },
  lineage_l1: {
    key: "lineage_l1",
    stage: "main",
    domain: "audit",
    titleId: "Level L1 — Sinyal & Skor Jadi",
    titleEn: "Level L1 — Computed Signal & State",
    plainId: "Angka Z-score dan status akhir (mis. FALLING, CALM, REACCEL) yang dihitung oleh mesin quant dari gabungan data di level bawahnya.",
    plainEn: "Final computed Z-score and discrete regime state synthesized from underlying series.",
    analogyId: "Nilai rapor akhir per mata pelajaran sebelum digabung menjadi IPK (Regime Score).",
    analogyEn: "The final grade for a single subject before averaging into the overall GPA (Regime Score).",
    marketImpactId: "Positif berarti mendukung aset risiko (RISK-ON), negatif berarti menjadi beban/peringatan (RISK-OFF).",
    marketImpactEn: "Positive scores support risk assets (RISK-ON); negative scores act as headwinds (RISK-OFF)."
  },
  lineage_l2: {
    key: "lineage_l2",
    stage: "local",
    domain: "audit",
    titleId: "Level L2 — Resep Seri Data & Arah Tanda (Sign)",
    titleEn: "Level L2 — Series Recipe & Directional Sign",
    plainId: "Daftar indikator ekonomi resmi yang dipakai menghitung sinyal L1, lengkap dengan perannya (z = masuk hitungan, state = penentu label, display = konteks), arah tanda (+1 / −1), dan panjang jendela sejarah (window).",
    plainEn: "Official macro series feeding L1, including role (z = math input, state = label driver, display = context), directional sign (+1 / −1), and rolling lookback window.",
    analogyId: "Daftar bahan dan takaran resep: tanda −1 berarti bahan yang makin tinggi justru makin buruk bagi pasar (contoh: pengangguran atau bunga riil naik).",
    analogyEn: "The recipe ingredients: sign −1 means rising values hurt risk markets (e.g., jobless claims or real yields).",
    marketImpactId: "Memungkinkan kamu mengecek faktor X: indikator spesifik mana yang sebenarnya menggerakkan skor pilar hari ini.",
    marketImpactEn: "Lets you spot X-factors by seeing which specific indicator actually moved the pillar score."
  },
  lineage_l3: {
    key: "lineage_l3",
    stage: "raw",
    domain: "audit",
    titleId: "Level L3 — Angka Observasi Mentah & Vintage",
    titleEn: "Level L3 — Raw Official Observations & Vintage",
    plainId: "Angka mentah terbaru langsung dari sumber resmi (FRED, Treasury, BLS) lengkap dengan tanggal rilis dan label 'vintage' (cetakan awal vs revisi).",
    plainEn: "Exact raw numeric readings from official agencies with release date and revision vintage.",
    analogyId: "Struk asli dari kasir sebelum diolah ke laporan bulanan — menjamin tidak ada angka karangan atau kebocoran data masa depan.",
    analogyEn: "The original receipt before spreadsheet aggregation—guaranteeing zero look-ahead bias.",
    marketImpactId: "Berguna untuk mengecek apakah pergerakan skor disebabkan angka baru yang ekstrem atau revisi data lama.",
    marketImpactEn: "Helps verify whether a score shift comes from a fresh surprise or a historical revision."
  },
  lineage_l4: {
    key: "lineage_l4",
    stage: "raw",
    domain: "audit",
    titleId: "Level L4 — Jejak Audit Pengambilan Data (Fetch Log)",
    titleEn: "Level L4 — Direct Provider Fetch Audit Log",
    plainId: "Bukti teknis kapan terakhir kali server menarik data dari API resmi, berapa baris yang didapat, berapa milidetik durasinya, dan apakah statusnya OK.",
    plainEn: "Technical audit trail showing exact server fetch time, rows received, latency in milliseconds, and HTTP status.",
    analogyId: "Cap stempel kurir dan resi pengiriman — memastikan data yang kamu lihat benar-benar segar dan tidak macet.",
    analogyEn: "A delivery stamp verifying your numbers are genuinely fresh and not silently stale.",
    marketImpactId: "Jika status L4 gagal atau terlambat, anggap sinyal pilar terkait perlu diverifikasi ulang sebelum ambil keputusan.",
    marketImpactEn: "If L4 flags errors or staleness, treat the parent signal cautiously before acting."
  }
}

export function getWatchGlossaryList(): readonly WatchGlossaryEntry[] {
  return Object.values(WATCH_GLOSSARY)
}
